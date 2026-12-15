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

const buildSafeReport = ({ name, price, cost, audience, productDetails, hasSources }) => {
  const hasFinancialInputs = price !== null && cost !== null;
  const difference = hasFinancialInputs ? price - cost : null;
  const margin = hasFinancialInputs ? (difference / price) * 100 : null;
  const target = audience || "नहीं बताया गया";
  const details = productDetails || "अतिरिक्त उत्पाद विवरण नहीं दिए गए";
  const financialLines = hasFinancialInputs
    ? ["- बिक्री मूल्य: ₹" + price, "- प्रति यूनिट लागत: ₹" + cost, "- सकल अंतर: ₹" + difference, "- सकल मार्जिन: " + margin.toFixed(2) + "%", "यह शिपिंग, विज्ञापन, कर, भुगतान-फ़ीस, रिटर्न, वारंटी और ओवरहेड से पहले की गणना है; इसे शुद्ध लाभ न मानें।"]
    : ["- बिक्री मूल्य: " + (price === null ? "अज्ञात / उपलब्ध नहीं" : "₹" + price), "- प्रति यूनिट लागत: " + (cost === null ? "अज्ञात / उपलब्ध नहीं" : "₹" + cost), "- सकल अंतर और सकल मार्जिन: गणना नहीं की गई क्योंकि दोनों कीमतें उपलब्ध नहीं हैं।", "AI द्वारा खोजी गई खुदरा लिस्टिंग को आपकी खरीद लागत या तय बिक्री कीमत नहीं माना जाएगा।"];
  return [
    "**वित्तीय गणना**", ...financialLines, "",
    "**उत्पाद की स्थिति**", "- उत्पाद: " + name, "- उत्पाद विवरण: " + details,
    "- आपके द्वारा दिया गया लक्षित ग्राहक: **" + target + "**",
    "- वास्तविक विशेषताएँ/स्पेसिफिकेशन तभी मानें जब मूल उत्पाद पेज या सप्लायर दस्तावेज़ से पुष्टि हो।",
    "- संभावित उपयोग-स्थल घर, दुकान, ऑफिस और गोदाम हो सकते हैं; इन्हें सत्यापित ग्राहक मांग न मानें।", "",
    "**प्रतियोगी तुलना**", hasSources ? "नीचे समान उत्पादों और पूरे सेट की उपलब्ध स्रोत-आधारित तुलना देखें। कैमरा-only और complete-kit listings अलग रखें।" : "इस अनुरोध में जाँचने योग्य स्रोत URL प्राप्त नहीं हुए; इसलिए प्रतियोगी कीमत, फीचर और बाजार दावों को सत्यापित नहीं माना जाएगा.", "",
    "**ग्राहक समीक्षा**", "ग्राहक रेटिंग और समीक्षा का सार केवल तभी दिया जाएगा जब खोज में संबंधित समीक्षा पृष्ठ वास्तव में प्राप्त हुआ हो; अन्यथा समीक्षा डेटा उपलब्ध नहीं माना जाएगा।", "",
    "**अवसर और जोखिम**",
    hasFinancialInputs ? "- **दिया गया तथ्य:** बिक्री मूल्य और प्रति यूनिट लागत उपयोगकर्ता द्वारा दी गई हैं; सकल अंतर ₹" + difference + " है।" : "- **दिया गया तथ्य:** खरीद और/या बिक्री कीमत उपलब्ध नहीं है; अभी लाभ का दावा नहीं किया जा सकता।",
    "- **परिकल्पना:** घर, दुकान, ऑफिस और गोदाम संभावित उपयोग-स्थल हो सकते हैं; इन्हें सत्यापित ग्राहक मांग न मानें।",
    "- **जोखिम:** कैमरों का मॉडल/MP, DVR चैनल, HDD वारंटी, केबल लंबाई, power supply, connectors, installation और supplier terms सत्यापित करना बाकी है。", "",
    "**कम-लागत सत्यापन**", "1. पूरे सेट की item-wise supplier quotation लें और हर component का model लिखें।",
    "2. competitor listings में camera count, DVR, HDD capacity, cables/accessories और warranty मिलाएँ।",
    "3. shipping, tax, installation, payment fees, returns और warranty reserve सहित पूरी लागत निकालें。",
    "4. संभावित घर/दुकान/ऑफिस ग्राहकों से उनकी वास्तविक जरूरत और बजट पर निष्पक्ष प्रतिक्रिया लें।", "",
    "**सतर्क लॉन्च सिफारिश**", "खरीद लागत और बिक्री कीमत सत्यापित होने तक margin या launch recommendation तय न करें। पहले समान configuration की supplier quotation और ग्राहक प्रतिक्रिया प्राप्त करें。", "",
    hasSources ? "यह प्रारंभिक वेब डेस्क रिसर्च है, स्थानीय ग्राहक मांग का प्रमाण नहीं; हर कीमत, फीचर और आँकड़े को मूल स्रोत पर दोबारा जाँचें।" : "इस बार जाँचने योग्य स्रोत लिंक उपलब्ध नहीं हुए; इसलिए बाजार/प्रतियोगी दावों को सत्यापित अनुसंधान न मानें。"
  ].join("\n");
};
const getSourceType = hostname => {
  const host = hostname.toLowerCase().replace(/^www\./, "");
  if (/(mi\.com|boat-lifestyle\.com|amazfit\.com|noise\.store|fireboltt\.com|samsung\.com|apple\.com|cpplusworld\.com|hikvision\.com|dahuasecurity\.com|imoulife\.com|ezviz\.com|tp-link\.com|quboworld\.com)$/.test(host)) return "आधिकारिक ब्रांड वेबसाइट";
  if (/(amazon\.|flipkart\.|croma\.com|reliancedigital\.in|vijaysales\.com|zepto\.com)$/.test(host)) return "रिटेलर / मार्केटप्लेस";
  if (/(smartprix\.com|91mobiles\.com|gadgets360\.com|techlomedia\.in)$/.test(host)) return "टेक तुलना / खरीद गाइड";
  if (/(reuters\.com|economictimes\.com|livemint\.com|business-standard\.com|indianexpress\.com|timesofindia\.indiatimes\.com|jagran\.com)$/.test(host)) return "समाचार / टेक प्रकाशन";
  return "अन्य वेबसाइट";
};

const getEvidenceKind = source => {
  const title = String(source.title || "").toLowerCase();
  if (/\bvs\.?\b|versus|comparison/.test(title)) return "प्रतियोगी तुलना पृष्ठ";
  if (/under|below|best|top|price list|कीमत/.test(title)) return "कीमत / खरीद गाइड";
  if (/launched|launch|rolls out|featuring|review/.test(title)) return "उत्पाद लेख / समीक्षा";
  if (source.sourceType === "रिटेलर / मार्केटप्लेस") return "रिटेल कैटलॉग";
  if (source.sourceType === "आधिकारिक ब्रांड वेबसाइट") return "आधिकारिक उत्पाद स्रोत";
  return "सामान्य संदर्भ";
};

const getComparedNames = title => {
  const parts = String(title || "").split(/\bvs\.?\b|\bversus\b/i).map(value => value.trim()).filter(Boolean);
  return parts.length === 2 ? parts.map(value => value.replace(/\s*\|.*$/, "").trim()).filter(Boolean) : [];
};

const getExplicitPrices = snippet => {
  const text = String(snippet || "");
  const matches = [];
  const regex = /(?:₹\s*|Rs\.?\s*)(\d{1,3}(?:,\d{3})+|\d{3,6})(?!\d)/gi;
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



const decodeHtml = value => String(value || "")
  .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));

const flattenText = value => decodeHtml(String(value || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()).slice(0, 700);

const walkJson = (value, visit, depth = 0) => {
  if (!value || typeof value !== "object" || depth > 8) return;
  if (Array.isArray(value)) return value.forEach(item => walkJson(item, visit, depth + 1));
  visit(value);
  Object.values(value).forEach(item => walkJson(item, visit, depth + 1));
};

const readMeta = (html, key) => {
  const tags = String(html || "").match(/<meta\b[^>]*>/gi) || [];
  const wanted = String(key || "").toLowerCase();
  for (const tag of tags) {
    const attrs = {};
    tag.replace(/([:\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g, (_, name, doubleQuoted, singleQuoted, bare) => {
      attrs[name.toLowerCase()] = doubleQuoted ?? singleQuoted ?? bare ?? "";
      return "";
    });
    const metaKey = String(attrs.property || attrs.name || attrs.itemprop || "").toLowerCase();
    if (metaKey === wanted) return decodeHtml(attrs.content || "").trim();
  }
  return "";
};

const extractProductPageEvidence = html => {
  const products = [];
  const dates = [];
  const scripts = html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi) || [];
  for (const script of scripts) {
    const raw = script.replace(/^<script[^>]*>/i, "").replace(/<\/script>$/i, "").trim();
    try {
      const json = JSON.parse(raw);
      walkJson(json, node => {
        const types = Array.isArray(node["@type"]) ? node["@type"] : [node["@type"]];
        if (types.some(type => String(type || "").toLowerCase() === "product")) products.push(node);
        if (node.datePublished || node.dateModified) dates.push(node.dateModified || node.datePublished);
      });
    } catch {}
  }
  const product = products.find(item => item.name || item.brand || item.offers) || products[0] || null;
  const offerList = product ? (Array.isArray(product.offers) ? product.offers : product.offers ? [product.offers] : []) : [];
  const offer = offerList.find(item => item && (item.price !== undefined || item.priceSpecification?.price !== undefined)) || offerList[0] || null;
  const meta = key => readMeta(html, key);
  const first = (...values) => values.find(value => value !== null && value !== undefined && String(value).trim() !== "") ?? null;
  const rawPrice = first(offer?.price, offer?.priceSpecification?.price,
    meta("product:price:amount"), meta("og:price:amount"), meta("price"), meta("itemprop:price"));
  const price = rawPrice !== null && /^\d+(?:[.,]\d+)?$/.test(String(rawPrice).replace(/,/g, "").trim())
    ? Number(String(rawPrice).replace(/,/g, "").replace(",", ".").trim()) : null;
  const currency = first(offer?.priceCurrency, meta("product:price:currency"),
    meta("og:price:currency"), meta("priceCurrency"), meta("pricecurrency"));
  const brandValue = product?.brand;
  const brand = first(typeof brandValue === "string" ? brandValue : brandValue?.name,
    meta("product:brand"), meta("brand"));
  const properties = Array.isArray(product?.additionalProperty)
    ? product.additionalProperty.map(item => {
        const name = item?.name || item?.propertyID;
        const value = item?.value;
        return name && value !== undefined ? String(name) + ": " + String(value) : "";
      }).filter(Boolean).slice(0, 10) : [];
  const aggregate = product?.aggregateRating || null;
  const ratingValueRaw = first(aggregate?.ratingValue, meta("ratingValue"), meta("rating"));
  const ratingValue = ratingValueRaw !== null && Number.isFinite(Number(ratingValueRaw)) ? Number(ratingValueRaw) : null;
  const ratingCountRaw = first(aggregate?.ratingCount, aggregate?.reviewCount, meta("ratingCount"), meta("reviewCount"));
  const ratingCount = ratingCountRaw !== null && Number.isFinite(Number(ratingCountRaw)) ? Number(ratingCountRaw) : null;
  const reviewItems = Array.isArray(product?.review) ? product.review : product?.review ? [product.review] : [];
  const reviewEvidence = reviewItems.slice(0, 3).map(review => ({
    title: flattenText(review?.name || ""),
    body: flattenText(review?.reviewBody || ""),
    rating: review?.reviewRating?.ratingValue !== undefined && Number.isFinite(Number(review.reviewRating.ratingValue))
      ? Number(review.reviewRating.ratingValue) : null,
    date: review?.datePublished || null
  })).filter(review => review.title || review.body || review.rating !== null);
  const description = flattenText(first(product?.description, meta("description"), meta("og:description")) || "");
  const title = flattenText(first(product?.name, meta("og:title"), meta("twitter:title"),
    (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1], "") || "");
  const imageValue = product?.image;
  const imageFromProduct = Array.isArray(imageValue) ? imageValue[0] : imageValue;
  const imageUrlRaw = first(typeof imageFromProduct === "string" ? imageFromProduct : imageFromProduct?.url,
    meta("og:image"), meta("twitter:image"));
  let imageUrl = null;
  try {
    const parsedImageUrl = imageUrlRaw ? new URL(String(imageUrlRaw), "https://example.com") : null;
    if (parsedImageUrl && ["http:", "https:"].includes(parsedImageUrl.protocol) && parsedImageUrl.hostname !== "example.com") imageUrl = parsedImageUrl.toString();
  } catch {}

  // Do not mistake an article headline or publisher name for the product model.
  const productName = first(product?.name, meta("product:name"), meta("og:product:name"), meta("product:retailer_item_id"));
  const dateValue = first(product?.dateModified, product?.datePublished, dates[0],
    meta("article:modified_time"), meta("article:published_time"), meta("datePublished"));
  const parsedDate = dateValue ? new Date(dateValue) : null;
  const date = parsedDate && Number.isFinite(parsedDate.getTime()) ? parsedDate.toISOString() : null;
  const hasProductEvidence = Boolean(product || rawPrice || brand || productName);
  const evidenceStatus = product ? "structured-product-data" :
    (rawPrice !== null || brand || productName ? "product-meta-data" :
      (title || description ? "page-metadata-only" : "page-content-unavailable"));
  return {
    pageTitle: title || null, productName: productName ? String(productName).slice(0, 180) : null,
    brand: brand ? String(brand).slice(0, 100) : null, price, currency,
    availability: first(offer?.availability, meta("product:availability")),
    description: description || null, imageUrl, features: properties,
    ratingValue, ratingCount, reviewEvidence, pageDate: date, evidenceStatus
  };
};

const isSafeResearchUrl = value => {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return false;
    const host = url.hostname.toLowerCase();
    return !(
      host === "localhost" || host === "::1" || host.endsWith(".localhost") ||
      /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host) ||
      /^172\.(1[6-9]|2[0-9]|3[01])\./.test(host)
    );
  } catch { return false; }
};

const fetchSourcePage = async source => {
  try {
    let currentUrl = source.url;
    let response = null;
    for (let hop = 0; hop <= 3; hop++) {
      if (!isSafeResearchUrl(currentUrl)) {
        return { ...source, pageEvidence: { evidenceStatus: "skipped-unsafe-or-non-https-url" } };
      }
      response = await fetch(currentUrl, {
        method: "GET", redirect: "manual",
        headers: { "User-Agent": "Mozilla/5.0 (compatible; PRODUCT-AI-ResearchBot/1.0; +https://product-ai-1.onrender.com)", "Accept": "text/html,application/xhtml+xml" },
        signal: AbortSignal.timeout(8000)
      });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get("location");
        if (!location || hop === 3) return { ...source, pageEvidence: { evidenceStatus: "page-redirect-unavailable", httpStatus: response.status } };
        currentUrl = new URL(location, currentUrl).toString();
        continue;
      }
      break;
    }
    const type = response?.headers.get("content-type") || "";
    const length = Number(response?.headers.get("content-length") || 0);
    if (!response?.ok || !/text\/html|application\/xhtml\+xml/i.test(type) || (length && length > 1500000)) {
      return { ...source, pageEvidence: { evidenceStatus: "page-fetch-unavailable", httpStatus: response?.status || null } };
    }
    const html = await response.text();
    if (html.length > 1500000) return { ...source, pageEvidence: { evidenceStatus: "page-too-large" } };
    const pageEvidence = extractProductPageEvidence(html);
    return { ...source, pageEvidence: { ...pageEvidence, httpStatus: response.status, finalUrl: currentUrl } };
  } catch (error) {
    return { ...source, pageEvidence: { evidenceStatus: error.name === "TimeoutError" ? "page-fetch-timeout" : "page-fetch-failed" } };
  }
};
const enrichSourcesWithPages = async sources => {
  const enriched = new Array(sources.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(4, sources.length) }, async () => {
    while (next < sources.length) {
      const index = next++;
      enriched[index] = await fetchSourcePage(sources[index]);
    }
  });
  await Promise.all(workers);
  return enriched;
};

const searchIndependentWeb = async (product, price, productDetails = "") => {
  const budget = Number.isFinite(Number(price)) && Number(price) > 0 ? Number(price) : null;
  const normalizedProduct = String(product || "").trim();
  const detailText = String(productDetails || "").trim();
  const lowerProduct = (normalizedProduct + " " + detailText).toLowerCase();
  const isCctv = /cctv|security camera|surveillance camera|ip camera|wifi camera/.test(lowerProduct);
  const isCctvKit = isCctv && /4\\s*(?:camera|cam)|four\\s*camera/.test(lowerProduct) && /1\\s*tb/.test(lowerProduct) && /dvr/.test(lowerProduct);
  const productTerms = isCctvKit
    ? ["4 camera CCTV complete kit", "4 camera DVR 1TB HDD combo", "4 camera surveillance system"]
    : isCctv ? ["CCTV camera", "security camera", "IP camera", "WiFi CCTV camera"] : [normalizedProduct];
  const budgetQuery = budget ? " under Rs " + budget : " India price";
  const queries = [
    productTerms[0] + " India price complete package",
    productTerms[1] + " India price 1TB hard disk accessories",
    productTerms[2] + " India retailer price specifications",
    "site:amazon.in " + productTerms[0] + " 1TB DVR price India",
    "site:flipkart.com " + productTerms[0] + " 1TB DVR price India",
    "4 camera CCTV kit DVR 1TB HDD cable power supply India price" + budgetQuery,
    ...(isCctv ? ["CCTV camera kit site:cpplusworld.com OR site:hikvision.com/in India"] : [])
  ];
  const all = [];
  for (const query of queries) {
    try {
      const endpoint = "https://html.duckduckgo.com/html/?q=" + encodeURIComponent(query);
      const response = await fetch(endpoint, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; PRODUCT-AI/1.0)", "Accept": "text/html" },
        signal: AbortSignal.timeout(9000)
      });
      if (!response.ok) continue;
      const html = (await response.text()).slice(0, 1200000);
      const blocks = html.split(/<div[^>]+class=["'][^"']*result[^"']*["'][^>]*>/i).slice(1);
      for (const block of blocks) {
        const linkMatch = block.match(/<a[^>]+class=["'][^"']*result__a[^"']*["'][^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i) ||
          block.match(/<a[^>]+href=["']([^"']+)["'][^>]+class=["'][^"']*result__a[^"']*["'][^>]*>([\s\S]*?)<\/a>/i);
        if (!linkMatch) continue;
        let url = decodeHtml(linkMatch[1]);
        try {
          const parsed = new URL(url, "https://duckduckgo.com");
          const redirected = parsed.searchParams.get("uddg");
          url = redirected ? decodeURIComponent(redirected) : parsed.toString();
        } catch { continue; }
        if (!isSafeResearchUrl(url)) continue;
        const title = flattenText(linkMatch[2]);
        const snippetMatch = block.match(/<a[^>]+class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)<\/a>|<div[^>]+class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
        const snippet = flattenText(snippetMatch?.[1] || snippetMatch?.[2] || "");
        let hostname = "";
        try { hostname = new URL(url).hostname.replace(/^www\./, ""); } catch { continue; }
        all.push({
          title: title || url, url, domain: hostname, sourceType: getSourceType(hostname),
          publishedDate: null, freshness: "तारीख उपलब्ध नहीं", snippet,
          searchProvider: "DuckDuckGo HTML"
        });
      }
    } catch (error) {
      console.warn("Independent web search failed:", error.message);
    }
  }
  const unique = [];
  const seen = new Set();
  for (const source of all) {
    if (seen.has(source.url)) continue;
    seen.add(source.url);
    unique.push(source);
  }
  // Rank complete CCTV kit listings above camera-only pages when the bundle is requested.
  const score = source => {
    const host = String(source.domain || "").toLowerCase();
    const title = String(source.title || "").toLowerCase();
    const combined = title + " " + String(source.snippet || "").toLowerCase();
    let value = 0;
    if (/amazon\.in|flipkart\.com/.test(host)) value += 5;
    if (/4\s*(?:camera|cam)|four\s*camera/.test(combined)) value += 8;
    if (/1\s*tb/.test(combined)) value += 5;
    if (/dvr/.test(combined)) value += 3;
    if (/kit|combo|complete|system|package/.test(combined)) value += 3;
    if (/price|model|specification/.test(title)) value += 2;
    if (/best .*under|category|q\//.test(title + " " + source.url)) value -= 3;
    return value;
  };
  return unique.sort((a, b) => score(b) - score(a)).slice(0, 12);
};

// Market research is rendered from retrieved source metadata and fetched page evidence, not free-form
// model prose. This prevents unsupported audience claims and fabricated citations.
const buildEvidenceResearch = sources => {
  if (!sources.length) return [
    "**स्रोत सत्यापन उपलब्ध नहीं**",
    "इस अनुरोध में ब्राउज़र से सत्यापित URL प्राप्त नहीं हुए। इसलिए प्रतियोगी कीमत, फीचर, रेटिंग, समीक्षा या बाजार मांग के दावे नहीं दिखाए जा रहे हैं।",
    "लक्षित ग्राहक की मांग जानने के लिए सीधे उसी ग्राहक वर्ग से निष्पक्ष प्रतिक्रिया लेना आवश्यक है।"
  ].join("\n");
  const lines = [
    "**प्रतियोगी तुलना — मूल पेज से उपलब्ध प्रमाण**",
    "कीमत तभी दिखाई जाती है जब मूल पेज पर Product structured data या स्पष्ट product-price metadata मिले और मुद्रा INR हो। Search snippet, पेज का शीर्षक या अनुमान किसी कीमत/फीचर का प्रमाण नहीं है।",
    "समान श्रेणी के उत्पादों को बाजार विकल्प कहा गया है; इन्हें आपके उत्पाद का समान मॉडल नहीं माना गया है।", ""
  ];
  const candidates = sources.filter(source => {
    const kind = getEvidenceKind(source);
    return kind !== "सामान्य संदर्भ" || source.pageEvidence?.productName || source.pageEvidence?.brand;
  });
  if (!candidates.length) lines.push("कोई सत्यापन योग्य उत्पाद/तुलना पेज उपलब्ध नहीं हुआ।");
  candidates.forEach((source, index) => {
    const evidence = source.pageEvidence || {};
    const names = getComparedNames(source.title);
    const structured = evidence.evidenceStatus === "structured-product-data";
    lines.push("**स्रोत पेज " + (index + 1) + ": " + (evidence.pageTitle || source.title) + "**");
    lines.push("- स्रोत प्रकार: " + source.sourceType + " / " + getEvidenceKind(source));
    if (evidence.brand || evidence.productName) lines.push("- उत्पाद: " + [evidence.brand, evidence.productName].filter(Boolean).join(" "));
    else if (names.length) lines.push("- तुलना शीर्षक में मॉडल: " + names.join(" बनाम "));
    else lines.push("- उत्पाद मॉडल: मूल पेज से पुष्टि नहीं हुई");
    if (evidence.price !== null && evidence.price !== undefined && evidence.currency === "INR" && ["structured-product-data", "product-meta-data"].includes(evidence.evidenceStatus)) {
      lines.push("- मूल पेज पर सूचीबद्ध कीमत: ₹" + Number(evidence.price).toLocaleString("en-IN") + (structured ? " (Product structured data)" : " (Product price metadata; JSON-LD पुष्टि उपलब्ध नहीं)"));
    } else lines.push("- मूल पेज से कीमत: उपलब्ध नहीं");
    if (evidence.features?.length) lines.push("- स्पष्ट फीचर/विशेषताएँ: " + evidence.features.join("; "));
    else if (evidence.description) lines.push("- पेज विवरण: " + evidence.description);
    else lines.push("- फीचर: उपलब्ध नहीं; अनुमान नहीं लगाया गया");
    if (evidence.availability) lines.push("- उपलब्धता संकेत: " + evidence.availability);
    if (evidence.ratingValue !== null && evidence.ratingValue !== undefined) {
      lines.push("- मूल पेज की aggregate rating: " + evidence.ratingValue +
        (evidence.ratingCount !== null && evidence.ratingCount !== undefined ? " / " + (evidence.ratingCount || "अज्ञात") + " रेटिंग/रिव्यू" : " (कुल संख्या उपलब्ध नहीं)"));
    } else lines.push("- रेटिंग/रिव्यू संख्या: मूल पेज के structured data में उपलब्ध नहीं");
    if (evidence.reviewEvidence?.length) {
      lines.push("- मूल पेज पर उपलब्ध review evidence: " + evidence.reviewEvidence.map(review =>
        [review.title, review.body, review.rating !== null ? "रेटिंग " + review.rating : ""].filter(Boolean).join(" — ")
      ).filter(Boolean).join(" | "));
    }
    lines.push("- प्रमाण स्थिति: " + (structured ? "मूल पेज पर Product structured data मिला" : evidence.evidenceStatus === "product-meta-data" ? "मूल पेज के product metadata से कुछ जानकारी मिली" : "केवल पेज मेटाडेटा मिला; कीमत/फीचर सत्यापित नहीं"));
    lines.push("- पेज पर तारीख: " + (evidence.pageDate ? new Date(evidence.pageDate).toLocaleDateString("en-IN", { timeZone: "UTC" }) : "उपलब्ध नहीं"));
    lines.push("- मूल URL: " + (evidence.finalUrl || source.url), "");
  });
  const explicitPrices = sources.flatMap(source => {
    const e = source.pageEvidence || {};
    return ["structured-product-data", "product-meta-data"].includes(e.evidenceStatus) && e.price !== null && e.currency === "INR"
      ? [{ price: e.price, title: e.productName || e.pageTitle || source.title, url: source.url, type: source.sourceType }]
      : [];
  });
  const grouped = new Map();
  for (const item of explicitPrices) {
    const key = item.title.toLowerCase();
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(item);
  }
  const conflicts = [...grouped.values()].filter(items => new Set(items.map(item => item.price)).size > 1);
  lines.push("**कीमतों में अंतर / विरोधाभास**");
  if (conflicts.length) {
    conflicts.forEach(items => lines.push("- " + items[0].title + ": " + items.map(item => "₹" + Number(item.price).toLocaleString("en-IN") + " (" + item.type + "; " + item.url + ")").join(" बनाम ")));
    lines.push("अलग-अलग स्रोतों की कीमतें अलग हैं; इन्हें मिलाकर एक कीमत नहीं बनाई गई है।");
  } else lines.push("एक ही उत्पाद के लिए परस्पर विरोधी structured prices इस बार नहीं मिले।");
  lines.push("", "**स्रोत सूची और सीमाएँ**");
  sources.forEach((source, index) => {
    const e = source.pageEvidence || {};
    lines.push((index + 1) + ". " + source.title);
    lines.push("- डोमेन / प्रकार: " + source.domain + " / " + source.sourceType);
    lines.push("- खोज में प्रकाशित तारीख: " + (source.publishedDate ? new Date(source.publishedDate).toLocaleDateString("en-IN", { timeZone: "UTC" }) : "उपलब्ध नहीं"));
    lines.push("- मूल पेज जाँच: " + (e.evidenceStatus || "नहीं हुई"));
    lines.push("- URL: " + source.url);
  });
  lines.push("", "**लक्षित ग्राहक के बारे में सीमा**",
    "सामान्य वेब उत्पाद पेज College student की खरीद-इच्छा, पसंद या मांग सिद्ध नहीं करते। इसके लिए उसी ग्राहक वर्ग से निष्पक्ष प्रतिक्रिया या सीधे उसी वर्ग पर किया गया अध्ययन चाहिए।",
    "", "**ग्राहक समीक्षा के बारे में सीमा**",
    "रेटिंग और समीक्षा केवल उसी उत्पाद के मूल पेज के structured aggregateRating/review डेटा से दिखाई गई हैं। यह सीमित पेज-स्तरीय प्रमाण है; इसे सभी खरीदारों की राय या स्वतंत्र गुणवत्ता परीक्षण न मानें। जहां डेटा नहीं मिला, वहां रेटिंग/रिव्यू उपलब्ध नहीं बताए गए हैं।");
  return lines.join("\n");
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
    const productDetails = String(input.productDetails || "").trim().slice(0, 500);
    const price = input.price === null || input.price === undefined || String(input.price).trim() === "" ? null : Number(input.price);
    const cost = input.cost === null || input.cost === undefined || String(input.cost).trim() === "" ? null : Number(input.cost);
    const audienceInput = String(input.audience ?? "").trim().slice(0, 300);
    const audience = audienceInput || "उपयोगकर्ता ने लक्षित ग्राहक नहीं बताया है";
    if (!name || (price !== null && (!Number.isFinite(price) || price <= 0)) || (cost !== null && (!Number.isFinite(cost) || cost < 0))) {
      return send(req, res, 400, { error: "Enter a product name and leave unknown prices blank or provide valid numbers." });
    }

    const prompt = `You are PRODUCT AI, a careful product validation assistant for small businesses in India.

USER INPUTS (use these exact values; do not say any field is unknown if provided):
Product: ${name}
Product details / bundle contents: ${productDetails || "Not provided"}
Selling price: ${price === null ? "Unknown; research competitor retail prices only" : "₹" + price}
Unit purchase/manufacturing cost: ${cost === null ? "Unknown; do not infer from retail prices" : "₹" + cost}
Target customer: ${audience}

IMPORTANT EVIDENCE RULES:
- Never invent product specifications, screen size, sensors, materials, warranty, features, brands, competitor models, prices, ratings, review counts, review themes, demand, sales, market size, survey results, or citations.
- The user has NOT supplied the product's specifications. Do not assume features from the product category. For CCTV/security cameras, do not assume resolution, night vision, motion detection, two-way audio, Wi-Fi, storage, weatherproofing, app support, or warranty. Say specifications were not provided and ask the user to add them if needed.
- Use only the actual Browser Search results retrieved during this request. The server will pass retrieved page titles, URLs, snippets, and available publication dates to the app. Never guess or infer a publication date; if no date is supplied, say date is unavailable. Never invent a source, URL, price, specification, rating, review, market share, or demand claim.
- Never fabricate citation markers such as [1], 【1†L7-L9】, page lines, source names, or URLs. A model-generated citation-looking string is not evidence. Do not emit numbered or line-based citation markers. Only refer to claims whose exact supporting page URL is present in retrieved browser source metadata.
- Clearly distinguish sourced facts from hypotheses. Do not describe general assumptions as growing demand or market opportunity facts. National shipment figures, broad trends, or generic reviews do NOT prove demand or preferences among college students. Never infer audience-specific preferences or demand unless a retrieved source directly studies that audience and product category.
- Do not prescribe numerical interview counts, test durations, prototype quantities, launch batch sizes, pre-order targets, conversion rates, validation budgets, or minimum margin thresholds unless the user supplied a basis for them. Give non-numeric steps and explain that any quantities/timing depend on budget, supplier MOQ, and product details.
- Do not recommend a fixed launch or pilot quantity (including 50–100 units). Only discuss quantity after knowing supplier MOQ, available test budget, and affordable downside.
- Ask for honest and unbiased feedback. Never encourage manipulating, buying, or selectively soliciting positive/star ratings.

Search the web for India-specific competing products relevant to the exact product configuration. If the user describes a bundle/kit, compare only listings with the same core configuration (camera count, DVR/NVR, HDD capacity, cables/accessories); separate incomplete or non-equivalent listings. If prices are unknown, search without inventing a budget. Retail listing prices are competitor retail prices, not supplier purchase costs. Never create a recommended purchase cost or selling price from retail listings. Prefer official brand/manufacturer pages and credible retailers. Search for review evidence only from identifiable retailer/review pages; do not claim reviews were checked if none were retrieved.

Return ONLY a concise Hindi market-research addendum with these headings: **बाजार के संकेत**, **प्रतियोगी उत्पाद**, **ग्राहक समीक्षा के प्रमाण**, **लक्षित ग्राहक से जुड़ी परिकल्पना**. Include only claims supported by pages actually retrieved. For each competitor, state its brand/model and listed price only when explicitly shown in a retrieved page; otherwise omit the price. Do not repeat financial calculations or make a final launch recommendation. Mention when evidence is unavailable. Cite claims using the browser's citation format where available. Do not invent citations or URLs.`

    const callGroq = async (model, enableBrowserSearch = true) => {
      const requestBody = {
        model,
        messages: [{
          role: "user",
          content: enableBrowserSearch
            ? prompt
            : prompt + "\n\nFALLBACK MODE: Live web search is unavailable in this request. Do not claim to have searched the web, do not invent sources or competitor prices, and clearly state that live competitor evidence is unavailable. Provide only cautious general reasoning based on the user's inputs."
        }],
        temperature: 1,
        max_completion_tokens: 1800,
        stream: false
      };
      // Groq's browser_search tool is not supported by every model.
      // The fallback model receives a standard chat-completions request without tools.
      if (enableBrowserSearch) {
        requestBody.reasoning_effort = "low";
        requestBody.tool_choice = "required";
        requestBody.tools = [{ type: "browser_search" }];
        requestBody.search_settings = { country: "India" };
      }
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${API_KEY}`
        },
        body: JSON.stringify(requestBody)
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
      const fallback = await callGroq(FALLBACK_MODEL, false);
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
    let extractedSources = fallbackUsed ? [] : extractSearchSources(message);
    let independentSearchUsed = false;
    if (fallbackUsed || extractedSources.length === 0) {
      const independentSources = await searchIndependentWeb(name, price, productDetails);
      if (independentSources.length) {
        extractedSources = independentSources;
        independentSearchUsed = true;
      }
    } else if (/cctv|security camera|surveillance camera/i.test(name + " " + productDetails) && /4\\s*(?:camera|cam)|four\\s*camera/i.test(productDetails) && /1\\s*tb/i.test(productDetails)) {
      const independentSources = await searchIndependentWeb(name, price, productDetails);
      if (independentSources.length) {
        const merged = [...extractedSources, ...independentSources];
        const seenUrls = new Set();
        extractedSources = merged.filter(source => source.url && !seenUrls.has(source.url) && seenUrls.add(source.url)).slice(0, 16);
        independentSearchUsed = true;
      }
    }
    const sources = await enrichSourcesWithPages(extractedSources);
    const marketResearch = buildEvidenceResearch(sources);
    const analysis = buildSafeReport({ name, price, cost, audience: audienceInput, productDetails, hasSources: sources.length > 0 });
    const researchNote = independentSearchUsed
      ? "प्राथमिक AI वेब-सर्च उपलब्ध न होने या स्रोत न लौटाने पर स्वतंत्र DuckDuckGo वेब खोज से स्रोत जुटाए गए। हर URL के मूल पेज को अलग से जाँचा गया है; कीमत/फीचर/रेटिंग केवल पेज पर मिले प्रमाण से दिखेंगे।"
      : fallbackUsed
        ? "इस अनुरोध में प्राथमिक वेब-सर्च मॉडल की सीमा पूरी थी। वैकल्पिक AI से प्रारंभिक विश्लेषण तैयार किया गया है; स्वतंत्र वेब खोज से भी सत्यापित URL नहीं मिले।"
        : sources.length
          ? "वेब खोज से कुछ स्रोत मिले हैं। नीचे दिए गए स्रोतों के आधार पर बाजार संकेत देखें; यह स्थानीय ग्राहक मांग का प्रमाण नहीं है।"
          : "इस बार खोज से उपयोगी स्रोत URL प्राप्त नहीं हुए। इसलिए प्रतियोगी कीमतों या बाजार के दावों को सत्यापित नहीं माना गया है।";

    return send(req, res, 200, {
      analysis,
      marketResearch,
      researchNote,
      source: independentSearchUsed ? (fallbackUsed ? `Groq AI (${activeModel} fallback) + DuckDuckGo Web Search` : "Groq AI + DuckDuckGo Web Search") : fallbackUsed ? `Groq AI (${activeModel} fallback; live web search unavailable)` : "Groq AI + Browser Search",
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
