import http from "node:http";

const PORT = process.env.PORT || 10000;
const API_KEY = process.env.GROQ_API_KEY;
const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-20b";
const ALLOWED_ORIGINS = new Set([
  "https://product-ai-1.onrender.com",
  "https://product-ai-8hw8.onrender.com",
  ...(process.env.ALLOWED_ORIGIN || "").split(",").map(value => value.trim()).filter(Boolean)
]);

const send = (req, res, status, data) => {
  const origin = req.headers.origin;
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
  if (!origin || ALLOWED_ORIGINS.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin || "https://product-ai-1.onrender.com";
  }
  res.writeHead(status, headers);
  res.end(JSON.stringify(data));
};

const server = http.createServer(async (req, res) => {
  const pathname = new URL(req.url || "/", "http://localhost").pathname.replace(/\/+$/, "") || "/";
  if (req.method === "OPTIONS") return send(req, res, 204, {});
  if (req.method === "GET" && (pathname === "/health" || pathname === "/")) {
    return send(req, res, 200, { ok: true, service: "PRODUCT AI Backend", groqConfigured: Boolean(API_KEY), model: MODEL });
  }
  if (req.method !== "POST" || pathname !== "/api/analyze") {
    return send(req, res, 404, { error: "Not found" });
  }
  if (!API_KEY) return send(req, res, 503, { error: "Groq API is not configured on the server. Add GROQ_API_KEY in Render Environment." });

  try {
    let raw = "";
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 12000) return send(req, res, 413, { error: "Request is too large." });
    }
    const input = JSON.parse(raw || "{}");
    const name = String(input.product || "").trim().slice(0, 120);
    const price = Number(input.price);
    const cost = Number(input.cost);
    const audience = String(input.audience || "Not specified").trim().slice(0, 300);
    if (!name || !Number.isFinite(price) || !Number.isFinite(cost) || price <= 0 || cost < 0) {
      return send(req, res, 400, { error: "Enter a product name, valid selling price and valid cost." });
    }

    const prompt = `You are PRODUCT AI, a careful product validation assistant for small businesses in India.

USER INPUTS (use these exact values; do not say any field is unknown if provided):
Product: ${name}
Selling price: ₹${price}
Unit purchase/manufacturing cost: ₹${cost}
Target customer: ${audience}

IMPORTANT EVIDENCE RULES:
- Never invent product specifications, screen size, sensors, materials, warranty, features, brands, competitor models, prices, ratings, review counts, review themes, demand, sales, market size, survey results, or citations.
- The user has NOT supplied the product's specifications. Do not assume that every product named "smart watch" has AMOLED, SpO2, Bluetooth calling, IP rating, sports modes, or any other feature. Say specifications were not provided and ask the user to add them if needed.
- Only state competitor details or customer-review findings when browser search actually returned a verifiable page supporting that exact claim. If no verifiable source details are available, write "सत्यापित स्रोत उपलब्ध नहीं" and omit the claim. Never invent citation markers or pretend a source was checked.
- Clearly distinguish sourced facts from hypotheses. Do not describe general assumptions as growing demand or market opportunity facts.
- Do not invent validation budgets, per-unit prototype costs, timelines, sample sizes, pre-order targets, conversion rates, or minimum margin thresholds. If the user has not supplied the inputs needed to calculate them, explain what information is needed instead.
- Do not recommend buying a batch of 100-200 units. A pilot quantity must be based on supplier MOQ, available test budget, and affordable downside; if unknown, do not prescribe a quantity.
- Ask for honest and unbiased feedback. Never encourage manipulating, buying, or selectively soliciting positive/star ratings.

Write the report in simple Hindi with these sections:
1. वित्तीय गणना: gross difference = selling price minus unit cost; gross margin = gross difference divided by selling price × 100. For these inputs calculate ₹${price - cost} and the exact rounded percentage. Explicitly say this is before shipping, ads, taxes, payment fees, returns, warranty, and overhead; do not call it net profit.
2. उत्पाद की स्थिति: give only cautious hypotheses based on the product name and the user's stated target customer. Do not invent product features.
3. प्रतियोगी तुलना: list up to 3-5 competitors only if exact verifiable source details were returned; include source name and URL for every row. Otherwise say evidence is insufficient.
4. ग्राहक समीक्षा: summarize only reviews actually found in verifiable sources; otherwise say review evidence is insufficient.
5. अवसर और जोखिम: separate sourced facts from hypotheses and clearly label both.
6. कम-लागत सत्यापन: practical steps without fabricated prices, timeframes, or sample quantities. Explain that quantities depend on the user's budget and supplier MOQ.
7. सतर्क लॉन्च सिफारिश: recommend customer interviews and a small reversible test only after evidence; do not suggest arbitrary thresholds.

End with: "यह वेब-आधारित डेस्क रिसर्च है, स्थानीय ग्राहक मांग का प्रमाण नहीं।" If no source URLs are available from the search tool, clearly state that the report contains no verifiable source links and must not be treated as verified market research.`

    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${API_KEY}`
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: "user", content: prompt }],
        temperature: 1,
        max_completion_tokens: 2200,
        reasoning_effort: "low",
        tool_choice: "required",
        tools: [{ type: "browser_search" }],
        stream: false
      })
    });
    const result = await response.json();
    if (!response.ok) {
      return send(req, res, 502, { error: "Groq request failed.", details: result.error?.message || "Unknown provider error" });
    }
    const analysis = result.choices?.[0]?.message?.content?.trim();
    if (!analysis) return send(req, res, 502, { error: "Groq returned an empty response." });

    return send(req, res, 200, {
      analysis,
      source: "Groq AI + Browser Search",
      verifiedMarketData: false,
      researchMode: "web-grounded",
      sources: [],
      searchQueries: [],
      searchSuggestions: []
    });
  } catch (error) {
    return send(req, res, 400, { error: "Could not process the analysis request.", details: error.message });
  }
});

server.listen(PORT, () => console.log(`PRODUCT AI backend listening on ${PORT}`));
