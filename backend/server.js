import http from "node:http";

const PORT = process.env.PORT || 10000;
const API_KEY = process.env.GROQ_API_KEY;
const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-20b";
const FALLBACK_MODEL = process.env.GROQ_FALLBACK_MODEL || "qwen/qwen3.8-27b";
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

const buildSafeReport = ({ name, price, cost, audience, hasSources }) => {
  const difference = price - cost;
  const margin = (difference / price) * 100;
  const target = audience || "नहीं बताया गया";
  return [
    "**वित्तीय गणना**",
    "- बिक्री मूल्य: ₹" + price,
    "- प्रति यूनिट लागत: ₹" + cost,
    "- सकल अंतर: ₹" + difference,
    "- सकल मार्जिन: " + margin.toFixed(2) + "%",
    "यह शिपिंग, विज्ञापन, कर, भुगतान-फ़ीस, रिटर्न, वारंटी और ओवरहेड से पहले की गणना है; इसे शुद्ध लाभ न मानें।",
    "",
    "**उत्पाद की स्थिति**",
    "- उत्पाद: " + name,
    "- आपके द्वारा दिया गया लक्षित ग्राहक: **" + target + "**",
    "- उत्पाद की विशेषताएँ/स्पेसिफिकेशन उपलब्ध नहीं हैं। इसलिए किसी खास फीचर या गुणवत्ता का दावा नहीं किया जा रहा।",
    "- शुरुआती परिकल्पना: उत्पाद की उपयोगिता इस बात पर निर्भर करेगी कि यह लक्षित ग्राहक की कौन-सी वास्तविक समस्या हल करता है।",
    "",
    "**प्रतियोगी तुलना**",
    hasSources ? "नीचे वेब रिसर्च अनुभाग और स्रोत सूची में उपलब्ध लिंक के आधार पर ही प्रतियोगी जानकारी देखें।" : "इस अनुरोध में जाँचने योग्य स्रोत URL प्राप्त नहीं हुए; इसलिए प्रतियोगी कीमत, फीचर और बाजार दावों को सत्यापित नहीं माना जाएगा।",
    "",
    "**ग्राहक समीक्षा**",
    "ग्राहक रेटिंग और समीक्षा का सार केवल तभी दिया जाएगा जब खोज में संबंधित समीक्षा पृष्ठ वास्तव में प्राप्त हुआ हो; अन्यथा समीक्षा डेटा उपलब्ध नहीं माना जाएगा।",
    "",
    "**अवसर और जोखिम**",
    "- **दिया गया तथ्य:** बिक्री मूल्य ₹" + price + " और प्रति यूनिट लागत ₹" + cost + " है; इनका सकल अंतर ₹" + difference + " है।",
    "- **परिकल्पना:** यदि उत्पाद लक्षित ग्राहक की किसी महत्वपूर्ण समस्या को उचित गुणवत्ता और कीमत पर हल करता है, तो आगे परीक्षण का अवसर हो सकता है।",
    "- **जोखिम:** स्पेसिफिकेशन, गुणवत्ता, सप्लायर शर्तें और अतिरिक्त खर्च अभी सत्यापित नहीं हैं।",
    "",
    "**कम-लागत सत्यापन**",
    "1. लक्षित ग्राहकों से उनकी समस्या, मौजूदा विकल्प और खरीदने की वजह समझें।",
    "2. उत्पाद की वास्तविक विशेषताएँ, नमूना गुणवत्ता और सप्लायर की MOQ/रिटर्न शर्तें जाँचें।",
    "3. शिपिंग, टैक्स, पेमेंट फ़ीस, विज्ञापन, रिटर्न और वारंटी सहित पूरी लागत निकालें।",
    "4. बड़ा स्टॉक खरीदने से पहले उपलब्ध बजट और स्वीकार्य नुकसान के अनुसार छोटा, वापस लिया जा सकने वाला परीक्षण तय करें।",
    "",
    "**सतर्क लॉन्च सिफारिश**",
    "अभी बड़े ऑर्डर या लॉन्च की सिफारिश नहीं की जा सकती। पहले उत्पाद की विशेषताएँ, सप्लायर की शर्तें, पूरी लागत और लक्षित ग्राहकों की वास्तविक प्रतिक्रिया सत्यापित करें। उसके बाद ही सीमित परीक्षण पर विचार करें।",
    "",
    hasSources ? "यह प्रारंभिक वेब डेस्क रिसर्च है, स्थानीय ग्राहक मांग का प्रमाण नहीं; हर कीमत, फीचर और आँकड़े को मूल स्रोत पर दोबारा जाँचें।" : "इस बार जाँचने योग्य स्रोत लिंक उपलब्ध नहीं हुए; इसलिए बाजार/प्रतियोगी दावों को सत्यापित अनुसंधान न मानें।"
  ].join("\n");
};

const getSourceType = hostname => {
  const host = hostname.toLowerCase().replace(/^www\\./, "");
  if (/(mi\\.com|boat-lifestyle\\.com|amazfit\\.com|noise\\.store|fireboltt\\.com|samsung\\.com|apple\\.com)$/.test(host)) return "आधिकारिक ब्रांड वेबसाइट";
  if (/(amazon\\.|flipkart\\.|croma\\.com|reliancedigital\\.in|vijaysales\\.com|zepto\\.com)$/.test(host)) return "रिटेलर / मार्केटप्लेस";
  if (/(smartprix\\.com|91mobiles\\.com|gadgets360\\.com|techlomedia\\.in)$/.test(host)) return "टेक तुलना / खरीद गाइड";
  if (/(reuters\\.com|economictimes\\.com|livemint\\.com|business-standard\\.com|indianexpress\\.com|timesofindia\\.indiatimes\\.com|jagran\\.com)$/.test(host)) return "समाचार / टेक प्रकाशन";
  return "अन्य वेबसाइट";
};

const getEvidenceKind = source => {
  const title = String(source.title || "").toLowerCase();
  if (/\\bvs\\.?\\b|versus|comparison/.test(title)) return "प्रतियोगी तुलना पृष्ठ";
  if (/under|below|best|top|price list|कीमत/.test(title)) return "कीमत / खरीद गाइड";
  if (/launched|launch|rolls out|featuring|review/.test(title)) return "उत्पाद लेख / समीक्षा";
  if (source.sourceType === "रिटेलर / मार्केटप्लेस") return "रिटेल कैटलॉग";
  if (source.sourceType === "आधिकारिक ब्रांड वेबसाइट") return "आधिकारिक उत्पाद स्रोत";
  return "सामान्य संदर्भ";
};

const getComparedNames = title => {
  const parts = String(title || "").split(/\\bvs\\.?\\b|\\bversus\\b/i).map(value => value.trim()).filter(Boolean);
  return parts.length === 2 ? parts.map(value => value.replace(/\\s*\\|.*$/, "").trim()).filter(Boolean) : [];
};

const getExplicitPrices = snippet => {
  const text = String(snippet || "");
  const matches = [];
  const regex = /(?:₹\\s*|Rs\\.?\\s*)(\\d{1,3}(?:,\\d{3})+|\\d{3,6})(?!\\d)/gi;
  let match;
  while ((match = regex.exec(text)) !== null) {
    const before = text.slice(Math.max(0, match.index - 28), match.index).toLowerCase();
    if (/under|below|less than|up to|upto|से कम|तक/.test(before)) continue;
    const value = match[1].replace(/,/g, "");
    if (!matches.includes(value)) matches.push(value);
  }
  return matches;
};

const extractSearchSources = message => {
  const candidates = [];
  const executed = Array.isArray(message?.executed_tools) ? message.executed_tools : [];
  for (const tool of executed) {
    if (Array.isArray(tool?.browser_results)) candidates.push(...tool.browser_results);
    if (Array.isArray(tool?.search_results?.results)) candidates.push(...tool.search_results.results);
    if (Array.isArray(tool?.results)) candidates.push(...tool.results);
  }
  if (Array.isArray(message?.browser_results)) candidates.push(...message.browser_results);
  if (Array.isArray(message?.search_results?.results)) candidates.push(...message.search_results.results);
  if (Array.isArray(message?.citations)) candidates.push(...message.citations);
  if (Array.isArray(message?.annotations)) {
    for (const annotation of message.annotations) {
      if (annotation?.url_citation) candidates.push(annotation.url_citation);
      else if (annotation?.url) candidates.push(annotation);
    }
  }

  // Search provider metadata shapes vary; walk structured objects, never generated text.
  const visited = new Set();
  const walk = (node, depth = 0) => {
    if (!node || depth > 6 || typeof node !== "object" || visited.has(node)) return;
    visited.add(node);
    if (Array.isArray(node)) {
      for (const value of node) walk(value, depth + 1);
      return;
    }
    if (node.url_citation && typeof node.url_citation === "object") candidates.push(node.url_citation);
    else if (typeof node.url === "string" && /^https?:\/\//i.test(node.url) &&
      (node.title || node.name || node.snippet || node.cited_text || node.content || node.description)) candidates.push(node);
    for (const value of Object.values(node)) walk(value, depth + 1);
  };
  walk(message);

  const found = [];
  for (const item of candidates) {
    const citation = item?.url_citation || item;
    const url = String(citation?.url || citation?.uri || '').trim();
    if (!/^https?:\/\//i.test(url)) continue;
    let hostname = "";
    try { hostname = new URL(url).hostname.replace(/^www\./, ""); } catch { continue; }
    const rawDate = citation?.published_date || citation?.published_at || citation?.date || citation?.last_updated || citation?.updated_at || null;
    const parsedDate = rawDate ? new Date(rawDate) : null;
    const validDate = parsedDate && Number.isFinite(parsedDate.getTime()) ? parsedDate.toISOString() : null;
    const ageDays = validDate ? Math.max(0, Math.floor((Date.now() - new Date(validDate).getTime()) / 86400000)) : null;
    const freshness = ageDays === null ? "तारीख उपलब्ध नहीं" : ageDays <= 180 ? "पिछले 6 महीनों में" : "6 महीने से पुराना";
    found.push({
      title: String(citation?.title || citation?.name || url).trim().slice(0, 240),
      url,
      domain: hostname,
      sourceType: getSourceType(hostname),
      publishedDate: validDate,
      freshness,
      snippet: String(citation?.cited_text || citation?.text || citation?.content || citation?.snippet || citation?.description || '').trim().slice(0, 900)
    });
  }
  const unique = [];
  const seen = new Set();
  for (const source of found) {
    if (seen.has(source.url)) continue;
    seen.add(source.url);
    unique.push(source);
    if (unique.length >= 8) break;
  }
  return unique;
};

// Market research is rendered from retrieved source metadata only, not free-form
// model prose. This prevents unsupported audience claims and fabricated citations.
const buildEvidenceResearch = sources => {
  if (!sources.length) return [
    "**स्रोत सत्यापन उपलब्ध नहीं**",
    "इस अनुरोध में ब्राउज़र से सत्यापित URL प्राप्त नहीं हुए। इसलिए प्रतियोगी कीमत, फीचर, रेटिंग, समीक्षा या बाजार मांग के दावे नहीं दिखाए जा रहे हैं।",
    "लक्षित ग्राहक की मांग जानने के लिए सीधे उसी ग्राहक वर्ग से निष्पक्ष प्रतिक्रिया लेना आवश्यक है।"
  ].join("\\n");

  const lines = [
    "**प्रतियोगी तुलना — उपलब्ध वेब प्रमाण**",
    "नीचे तुलना केवल प्राप्त पेज के शीर्षक और खोज में मिले अंश तक सीमित है। मॉडल का नाम शीर्षक में होने पर ही उसे संभावित तुलना नाम माना गया है; कीमत केवल Snippet में स्पष्ट ₹/Rs राशि मिलने पर दिखाई जाएगी।",
    ""
  ];
  const comparisonSources = sources.filter(source => getEvidenceKind(source) === "प्रतियोगी तुलना पृष्ठ" ||
    getEvidenceKind(source) === "कीमत / खरीद गाइड" ||
    getEvidenceKind(source) === "रिटेल कैटलॉग" ||
    getEvidenceKind(source) === "आधिकारिक उत्पाद स्रोत");
  if (!comparisonSources.length) {
    lines.push("कोई स्पष्ट तुलना / कीमत / उत्पाद पेज नहीं मिला।");
  } else {
    comparisonSources.forEach((source, index) => {
      const names = getComparedNames(source.title);
      const prices = getExplicitPrices(source.snippet);
      lines.push("**पेज " + (index + 1) + ": " + source.title + "**");
      lines.push("- प्रमाण का प्रकार: " + getEvidenceKind(source));
      if (names.length) lines.push("- शीर्षक में दिखे तुलना नाम: " + names.join(" बनाम "));
      else lines.push("- प्रतियोगी मॉडल: शीर्षक/Snippet से अलग-अलग मॉडल की पुष्टि नहीं हुई");
      lines.push("- Snippet में स्पष्ट कीमत: " + (prices.length ? prices.map(value => "₹" + Number(value).toLocaleString("en-IN")).join(", ") : "उपलब्ध नहीं"));
      lines.push("- फीचर: मूल पेज पर मॉडल के साथ जाँच आवश्यक; यहाँ कोई फीचर अनुमानित नहीं है");
      lines.push("- स्रोत: " + source.url);
      lines.push("");
    });
  }
  lines.push("**तुलना की सीमा**");
  lines.push("यह स्वचालित प्रारंभिक छँटाई है, पूरी उत्पाद-पेज जाँच नहीं। सूची/गाइड का शीर्षक किसी एक मॉडल की कीमत साबित नहीं करता। अंतिम तुलना से पहले मूल पेज पर मॉडल, कीमत, तारीख और फीचर एक ही उत्पाद के साथ मिलाएँ।");
  lines.push("");
  lines.push("**स्रोत सूची और ताज़गी**");
  sources.forEach((source, index) => {
    lines.push("**स्रोत " + (index + 1) + ": " + source.title + "**");
    lines.push("- डोमेन: " + source.domain);
    lines.push("- स्रोत प्रकार: " + source.sourceType);
    lines.push("- प्रमाण श्रेणी: " + getEvidenceKind(source));
    lines.push("- प्रकाशित तारीख: " + (source.publishedDate ? new Date(source.publishedDate).toLocaleDateString("en-IN", { timeZone: "UTC" }) : "उपलब्ध नहीं"));
    lines.push("- ताज़गी: " + source.freshness);
    if (source.snippet) lines.push("- खोज में मिला अंश: " + source.snippet);
    lines.push("- मूल URL: " + source.url);
    lines.push("");
  });
  lines.push("**लक्षित ग्राहक के बारे में सीमा**");
  lines.push("इन सामान्य वेब स्रोतों से College student की खरीद-इच्छा, पसंद या मांग सिद्ध नहीं होती, जब तक स्रोत सीधे इसी ग्राहक वर्ग और उत्पाद श्रेणी का अध्ययन न करे।");
  lines.push("");
  lines.push("**ग्राहक समीक्षा के बारे में सीमा**");
  lines.push("किसी दूसरे मॉडल या सामान्य खरीदारों की रेटिंग को College student की राय नहीं माना जाएगा। समीक्षा तभी प्रासंगिक है जब उसी उत्पाद का वास्तविक समीक्षा पेज मिला हो; समीक्षा लेखक का ग्राहक-वर्ग अज्ञात हो सकता है।");
  return lines.join("\\n");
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
    const audienceInput = String(input.audience ?? "").trim().slice(0, 300);
    const audience = audienceInput || "उपयोगकर्ता ने लक्षित ग्राहक नहीं बताया है";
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
- Use only the actual Browser Search results retrieved during this request. The server will pass retrieved page titles, URLs, snippets, and available publication dates to the app. Never guess or infer a publication date; if no date is supplied, say date is unavailable. Never invent a source, URL, price, specification, rating, review, market share, or demand claim.
- Never fabricate citation markers such as [1], 【1†L7-L9】, page lines, source names, or URLs. A model-generated citation-looking string is not evidence. Do not emit numbered or line-based citation markers. Only refer to claims whose exact supporting page URL is present in retrieved browser source metadata.
- Clearly distinguish sourced facts from hypotheses. Do not describe general assumptions as growing demand or market opportunity facts. National shipment figures, broad trends, or generic reviews do NOT prove demand or preferences among college students. Never infer audience-specific preferences or demand unless a retrieved source directly studies that audience and product category.
- Do not prescribe numerical interview counts, test durations, prototype quantities, launch batch sizes, pre-order targets, conversion rates, validation budgets, or minimum margin thresholds unless the user supplied a basis for them. Give non-numeric steps and explain that any quantities/timing depend on budget, supplier MOQ, and product details.
- Do not recommend a fixed launch or pilot quantity (including 50–100 units). Only discuss quantity after knowing supplier MOQ, available test budget, and affordable downside.
- Ask for honest and unbiased feedback. Never encourage manipulating, buying, or selectively soliciting positive/star ratings.

Search the web for India-specific market context and real competing products relevant to the user's product and price range. Prefer official brand/manufacturer pages for specifications and listed prices, and credible market-research publishers for market-level trends. Search for review evidence only from identifiable retailer/review pages; do not claim reviews were checked if none were retrieved.

Return ONLY a concise Hindi market-research addendum with these headings: **बाजार के संकेत**, **प्रतियोगी उत्पाद**, **ग्राहक समीक्षा के प्रमाण**, **लक्षित ग्राहक से जुड़ी परिकल्पना**. Include only claims supported by pages actually retrieved. For each competitor, state its brand/model and listed price only when explicitly shown in a retrieved page; otherwise omit the price. Do not repeat financial calculations or make a final launch recommendation. Mention when evidence is unavailable. Cite claims using the browser's citation format where available. Do not invent citations or URLs.`

    const callGroq = async model => {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${API_KEY}`
        },
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content: prompt }],
          temperature: 1,
          max_completion_tokens: 2200,
          reasoning_effort: "low",
          tool_choice: "required",
          tools: [{ type: "browser_search" }],
          search_settings: { country: "India" },
          stream: false
        })
      });
      const data = await response.json().catch(() => ({}));
      return { response, data };
    };

    let activeModel = MODEL;
    let { response, data: result } = await callGroq(MODEL);
    let fallbackUsed = false;
    const primaryError = result.error?.message || `HTTP ${response.status}`;
    const isRateLimit = response.status === 429 || /rate.?limit|tokens per day|tokens per minute|too many requests/i.test(primaryError);

    if (!response.ok && isRateLimit && FALLBACK_MODEL && FALLBACK_MODEL !== MODEL) {
      console.warn(`Primary Groq model ${MODEL} rate-limited; trying fallback ${FALLBACK_MODEL}`);
      const fallback = await callGroq(FALLBACK_MODEL);
      response = fallback.response;
      result = fallback.data;
      activeModel = FALLBACK_MODEL;
      fallbackUsed = response.ok;
      if (!response.ok) {
        return send(req, res, 502, {
          error: "Groq primary and fallback models are unavailable.",
          details: `Primary (${MODEL}): ${primaryError}. Fallback (${FALLBACK_MODEL}): ${result.error?.message || `HTTP ${response.status}`}`,
          fallbackAttempted: true
        });
      }
    }

    if (!response.ok) {
      return send(req, res, 502, { error: "Groq request failed.", details: result.error?.message || "Unknown provider error" });
    }
    const message = result.choices?.[0]?.message;
    const generatedMarketResearch = message?.content?.trim() || "";
    if (!generatedMarketResearch) return send(req, res, 502, { error: "Groq returned an empty response." });
    const sources = extractSearchSources(message);
    const marketResearch = buildEvidenceResearch(sources);
    const analysis = buildSafeReport({ name, price, cost, audience: audienceInput, hasSources: sources.length > 0 });
    const researchNote = sources.length
      ? "वेब खोज से कुछ स्रोत मिले हैं। नीचे दिए गए स्रोतों के आधार पर बाजार संकेत देखें; यह स्थानीय ग्राहक मांग का प्रमाण नहीं है।"
      : "इस बार खोज से उपयोगी स्रोत URL प्राप्त नहीं हुए। इसलिए प्रतियोगी कीमतों या बाजार के दावों को सत्यापित नहीं माना गया है।";

    return send(req, res, 200, {
      analysis,
      marketResearch,
      researchNote,
      source: fallbackUsed ? `Groq AI + Browser Search (${activeModel} fallback)` : "Groq AI + Browser Search",
      model: activeModel,
      fallbackUsed,
      verifiedMarketData: false,
      researchMode: sources.length ? "web-assisted-preliminary-research" : "preliminary-ai-analysis",
      sources,
      searchQueries: [],
      searchSuggestions: []
    });
  } catch (error) {
    return send(req, res, 400, { error: "Could not process the analysis request.", details: error.message });
  }
});

server.listen(PORT, () => console.log(`PRODUCT AI backend listening on ${PORT}`));
