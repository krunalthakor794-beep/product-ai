import http from "node:http";

const PORT = process.env.PORT || 10000;
const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "https://product-ai-1.onrender.com";

const send = (res, status, data) => {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  });
  res.end(JSON.stringify(data));
};

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, {});
  if (req.method === "GET" && req.url === "/health") {
    return send(res, 200, { ok: true, service: "PRODUCT AI Backend", geminiConfigured: Boolean(API_KEY) });
  }
  if (req.method !== "POST" || req.url !== "/api/analyze") {
    return send(res, 404, { error: "Not found" });
  }
  if (!API_KEY) return send(res, 503, { error: "Gemini API is not configured on the server." });

  try {
    let raw = "";
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 12000) return send(res, 413, { error: "Request is too large." });
    }
    const input = JSON.parse(raw || "{}");
    const name = String(input.product || "").trim().slice(0, 120);
    const price = Number(input.price);
    const cost = Number(input.cost);
    const audience = String(input.audience || "Not specified").trim().slice(0, 300);
    if (!name || !Number.isFinite(price) || !Number.isFinite(cost) || price <= 0 || cost < 0) {
      return send(res, 400, { error: "Enter a product name, valid selling price and valid cost." });
    }

    const prompt = `You are PRODUCT AI, a cautious product research assistant. Analyze this product for an Indian small business.
Product: ${name}
Selling price INR: ${price}
Unit cost INR: ${cost}
Target customer: ${audience}
Calculate gross difference and gross margin accurately. Give: (1) short product positioning, (2) likely customer segments, (3) potential advantages, (4) risks and unknowns, (5) a practical low-cost validation plan with 5 questions to ask real customers, (6) a cautious launch recommendation.
Important: Do not claim you searched live markets, competitors, sales, trends, or customer opinions. Clearly label market observations as general hypotheses that require validation. Never invent survey results, demand scores, competitor prices, citations, or facts. State that this is AI-generated preliminary analysis, not verified market research. Use simple Hindi. Keep it concise and structured.`;

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 1200 }
      })
    });
    const result = await response.json();
    if (!response.ok) {
      return send(res, 502, { error: "Gemini request failed.", details: result.error?.message || "Unknown provider error" });
    }
    const analysis = result.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim();
    if (!analysis) return send(res, 502, { error: "Gemini returned an empty response." });
    return send(res, 200, { analysis, source: "Gemini AI", verifiedMarketData: false });
  } catch (error) {
    return send(res, 400, { error: "Could not process the analysis request.", details: error.message });
  }
});

server.listen(PORT, () => console.log(`PRODUCT AI backend listening on ${PORT}`));
