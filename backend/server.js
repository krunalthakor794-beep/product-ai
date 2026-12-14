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

    const prompt = `You are PRODUCT AI, a cautious product and market research assistant for an Indian small business.
Analyze this product using current public web information. Use browser search to research the exact product/category and Indian market. Prioritize reputable Indian retailers/marketplaces and official brand pages, plus recent customer review pages or credible reports where available.
Product: ${name}
Selling price INR: ${price}
Unit cost INR: ${cost}
Target customer: ${audience}

Write in simple Hindi and structure the report:
1. Financial calculation: gross difference and gross margin; clearly state this is before shipping, ads, taxes, payment fees, returns and overhead.
2. Product positioning and likely customer segments (label hypotheses).
3. Competitor snapshot: up to 3-5 relevant products/brands with observed listed price, seller/platform and rating/review count ONLY when visible in sources. If not found, say unavailable. Do not treat list price as actual selling price or infer sales.
4. Customer review signals: summarize recurring positive/negative themes ONLY if actual review pages/snippets were found; otherwise say review evidence insufficient.
5. Market opportunity and risks: separate sourced observations from hypotheses.
6. Low-cost validation plan and 5 customer interview questions.
7. Cautious launch recommendation. Do not recommend bulk inventory based only on web search; suggest customer interviews, a waitlist/pre-orders, and a tiny test batch only after demand evidence.
Rules: Never invent prices, ratings, review counts, demand, sales, survey results, market size, citations or customer opinions. Clearly state when reliable information could not be found. Include source URLs/titles or browser citation markers where available. End by saying this is desk research, not proof of local demand.`;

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
