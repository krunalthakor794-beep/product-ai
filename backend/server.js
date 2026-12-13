import http from "node:http";

const PORT = process.env.PORT || 10000;
const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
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
    return send(req, res, 200, { ok: true, service: "PRODUCT AI Backend", geminiConfigured: Boolean(API_KEY) });
  }
  if (req.method !== "POST" || pathname !== "/api/analyze") {
    return send(req, res, 404, { error: "Not found" });
  }
  if (!API_KEY) return send(req, res, 503, { error: "Gemini API is not configured on the server." });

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
Product: ${name}
Selling price INR: ${price}
Unit cost INR: ${cost}
Target customer: ${audience}

Use the Google Search grounding tool supplied with this request. Research current publicly available information relevant to this exact product and the Indian market. Prioritize reputable Indian retailers/marketplaces and official brand pages, plus recent customer review pages or credible reports where available.
Write in simple Hindi and structure the report:
1. Financial calculation: gross difference and gross margin; clearly state this is before shipping, ads, taxes, payment fees, returns and overhead.
2. Product positioning and likely customer segments (label hypotheses).
3. Competitor snapshot: up to 3-5 relevant products/brands with observed listed price, seller/platform and rating/review count ONLY when visible in sources. If not found, say unavailable. Do not treat list price as actual selling price or infer sales.
4. Customer review signals: summarize recurring positive/negative themes ONLY if actual review pages/snippets were found; otherwise say review evidence insufficient.
5. Market opportunity and risks: separate sourced observations from hypotheses.
6. Low-cost validation plan and 5 customer interview questions.
7. Cautious launch recommendation. Do not recommend bulk inventory based only on web search; suggest customer interviews, a waitlist/pre-orders, and a tiny test batch only after demand evidence.
Rules: Never invent prices, ratings, review counts, demand, sales, survey results, market size, citations or customer opinions. Clearly state when reliable information could not be found. Include source titles/URLs in the answer where possible. End by saying this is desk research, not proof of local demand.`;

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        tools: [{ google_search: {} }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 2200 }
      })
    });
    const result = await response.json();
    if (!response.ok) {
      return send(req, res, 502, { error: "Gemini request failed.", details: result.error?.message || "Unknown provider error" });
    }
    const candidate = result.candidates?.[0];
    const analysis = candidate?.content?.parts?.map(p => p.text || "").join("").trim();
    if (!analysis) return send(req, res, 502, { error: "Gemini returned an empty response." });
    const grounding = candidate?.groundingMetadata || {};
    const sources = (grounding.groundingChunks || []).map(chunk => chunk.web).filter(web => web?.uri).map(web => ({ title: web.title || web.uri, url: web.uri })).filter((source, index, list) => list.findIndex(item => item.url === source.url) === index).slice(0, 10);
    const searchQueries = Array.isArray(grounding.webSearchQueries) ? grounding.webSearchQueries : [];
    const suggestionsHtml = grounding.searchEntryPoint?.renderedContent || "";
    const searchSuggestions = [...suggestionsHtml.matchAll(/<a\\b[^>]*href="([^"]+)"[^>]*>([\\s\\S]*?)<\\/a>/gi)]
      .map(match => ({ url: match[1], title: match[2].replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").trim() }))
      .filter(item => item.url && item.title).slice(0, 8);
    return send(req, res, 200, { analysis, source: "Gemini AI + Google Search", verifiedMarketData: false, researchMode: "web-grounded", sources, searchQueries, searchSuggestions });
  } catch (error) {
    return send(req, res, 400, { error: "Could not process the analysis request.", details: error.message });
  }
});

server.listen(PORT, () => console.log(`PRODUCT AI backend listening on ${PORT}`));
