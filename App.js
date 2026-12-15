import React, { useState } from "react";
import { SafeAreaView, ScrollView, View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet, Linking, Image } from "react-native";
import { StatusBar } from "expo-status-bar";

const API_URL = "https://product-ai-8hw8.onrender.com/api/analyze";

const sourceDomain = source => {
  if (source?.domain) return String(source.domain);
  try { return new URL(source?.url || "").hostname.replace(/^www\\./, ""); } catch { return "डोमेन उपलब्ध नहीं"; }
};

const sourceCategory = source => {
  if (source?.sourceType) return String(source.sourceType);
  const host = sourceDomain(source).toLowerCase();
  if (/(mi\\.com|boat-lifestyle\\.com|amazfit\\.com|noise\\.store|fireboltt\\.com|samsung\\.com|apple\\.com)$/.test(host)) return "आधिकारिक ब्रांड वेबसाइट";
  if (/(amazon\\.|flipkart\\.|croma\\.com|reliancedigital\\.in|vijaysales\\.com)$/.test(host)) return "रिटेलर वेबसाइट";
  if (/(reuters\\.com|economictimes\\.com|livemint\\.com|business-standard\\.com|gadgets360\\.com|91mobiles\\.com|indianexpress\\.com|jagran\\.com|timesofindia\\.indiatimes\\.com)$/.test(host)) return "समाचार / टेक प्रकाशन";
  return "अन्य वेबसाइट";
};

const sourceDate = source => {
  const value = source?.publishedDate || source?.published_date || source?.published_at || source?.date || null;
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) ? parsed : null;
};

const sourceFreshness = source => {
  if (source?.freshness) return String(source.freshness);
  const date = sourceDate(source);
  if (!date) return "तारीख उपलब्ध नहीं";
  const days = Math.max(0, Math.floor((Date.now() - date.getTime()) / 86400000));
  return days <= 180 ? "पिछले 6 महीनों में" : "6 महीने से पुराना";
};

export default function App() {
  const [language, setLanguage] = useState("hi");
  const [product, setProduct] = useState("4 Camera CCTV Complete Kit");
  const [productDetails, setProductDetails] = useState("4 cameras + DVR + 1TB HDD + accessories");
  const [price, setPrice] = useState("");
  const [cost, setCost] = useState("");
  const [audience, setAudience] = useState("");
  const [report, setReport] = useState(false);
  const [loading, setLoading] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState("");
  const [marketResearch, setMarketResearch] = useState("");
  const [researchNote, setResearchNote] = useState("");
  const [marketSources, setMarketSources] = useState([]);
  const [searchQueries, setSearchQueries] = useState([]);
  const [searchSuggestions, setSearchSuggestions] = useState([]);
  const [calc, setCalc] = useState({ camera: "", dvr: "", hdd: "", accessories: "", installation: "", delivery: "", other: "", selling: "", feePercent: "", warranty: "", gst: "", targetMargin: "" });
  const setCalcField = (key, value) => setCalc(prev => ({ ...prev, [key]: value }));
  const calcFields = [
    ["camera", "कैमरों की कुल लागत", "Camera cost"],
    ["dvr", "DVR की लागत", "DVR cost"],
    ["hdd", "1TB HDD की लागत", "1TB HDD cost"],
    ["accessories", "केबल, SMPS और एक्सेसरीज़", "Cables, SMPS & accessories"],
    ["installation", "इंस्टॉलेशन / लेबर", "Installation / labour"],
    ["delivery", "डिलीवरी / ट्रांसपोर्ट", "Delivery / transport"],
    ["other", "अन्य खर्च", "Other costs"],
    ["warranty", "वारंटी / रिटर्न रिज़र्व", "Warranty / returns reserve"]
  ];
  const calcNumber = key => calc[key].trim() === "" ? null : Number(calc[key]);
  const calcValuesValid = [...calcFields.map(([key]) => key), "selling", "feePercent", "gst", "targetMargin"].every(key => calc[key].trim() === "" || (Number.isFinite(Number(calc[key])) && Number(calc[key]) >= 0));
  const calcCostComplete = calcFields.every(([key]) => calc[key].trim() !== "");
  const calcTotalCost = calcCostComplete ? calcFields.reduce((sum, [key]) => sum + Number(calc[key]), 0) : null;
  const calcSelling = calcNumber("selling");
  const calcFeePercent = calcNumber("feePercent") || 0;
  const calcProfit = calcTotalCost !== null && calcSelling !== null ? calcSelling - calcTotalCost - (calcSelling * calcFeePercent / 100) : null;
  const calcMargin = calcProfit !== null && calcSelling > 0 ? calcProfit / calcSelling * 100 : null;
  const calcGst = calcNumber("gst");
  const calcCustomerPrice = calcSelling !== null && calcGst !== null ? calcSelling * (1 + calcGst / 100) : null;
  const calcTargetMargin = calcNumber("targetMargin");
  const calcSuggestedPrice = calcTotalCost !== null && calcTargetMargin !== null && calcTargetMargin + calcFeePercent < 100
    ? calcTotalCost / (1 - (calcTargetMargin + calcFeePercent) / 100) : null;

  const [error, setError] = useState("");
  const hi = language === "hi";
  const t = (h, e) => hi ? h : e;

  async function analyze() {
    if (!product.trim()) {
      setError(t("कृपया प्रोडक्ट का नाम भरें।", "Please enter a product name."));
      return;
    }
    const sellingPrice = price.trim() === "" ? null : Number(price);
    const unitCost = cost.trim() === "" ? null : Number(cost);
    if ((sellingPrice !== null && (!Number.isFinite(sellingPrice) || sellingPrice <= 0)) || (unitCost !== null && (!Number.isFinite(unitCost) || unitCost < 0))) {
      setError(t("कीमत और लागत खाली छोड़ें या सही संख्या भरें।", "Leave price/cost blank or enter valid numbers."));
      return;
    }

    setReport(true);
    setLoading(true);
    setError("");
    setAiAnalysis("");
    setMarketResearch("");
    setResearchNote("");
    setMarketSources([]);
    setSearchQueries([]);
    setSearchSuggestions([]);
    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product: product.trim(), productDetails: productDetails.trim(), price: sellingPrice, cost: unitCost, audience: audience.trim() })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.details ? `${data.error || "AI provider error"}: ${data.details}` : data.error || "Analysis request failed.");
      if (!data.analysis) throw new Error("AI returned an empty analysis.");
      setAiAnalysis(data.analysis);
      setMarketResearch(typeof data.marketResearch === "string" ? data.marketResearch : "");
      setResearchNote(typeof data.researchNote === "string" ? data.researchNote : "");
      setMarketSources(Array.isArray(data.sources) ? data.sources : []);
      setSearchQueries(Array.isArray(data.searchQueries) ? data.searchQueries : []);
      setSearchSuggestions(Array.isArray(data.searchSuggestions) ? data.searchSuggestions : []);
    } catch (err) {
      setError(t("AI विश्लेषण अभी नहीं मिल पाया: ", "AI analysis could not be loaded: ") + (err.message || "Network error"));
    } finally {
      setLoading(false);
    }
  }

  const isFourCameraKit = /4\s*(?:camera|cam)|four\s*camera/i.test(productDetails) && /1\s*tb/i.test(productDetails);
  const competitorProducts = marketSources.filter(source => {
    const evidence = source?.pageEvidence || {};
    const hasNamedProduct = Boolean(evidence.brand || evidence.productName);
    const hasVerifiedDetails = (evidence.price !== null && evidence.price !== undefined && evidence.currency === "INR")
      || (Array.isArray(evidence.features) && evidence.features.length > 0)
      || (evidence.ratingValue !== null && evidence.ratingValue !== undefined);
    const sourceText = [source.title, source.snippet, evidence.pageTitle, evidence.productName, evidence.description].filter(Boolean).join(" ");
    const sameKit = /4\s*(?:camera|cam)|four\s*camera/i.test(sourceText) && /1\s*tb/i.test(sourceText) && /dvr/i.test(sourceText) && /kit|combo|set|system|package/i.test(sourceText);
    return hasNamedProduct && hasVerifiedDetails && !String(evidence.evidenceStatus || "").includes("unavailable") && (!isFourCameraKit || sameKit);
  }).slice(0, 12);

  const selling = price.trim() === "" ? null : Number(price);
  const buying = cost.trim() === "" ? null : Number(cost);
  const profit = selling !== null && buying !== null ? selling - buying : null;
  const margin = selling !== null && buying !== null ? ((profit / selling) * 100).toFixed(2) : null;
  const kitPriceProducts = marketSources.filter(source => {
    const evidence = source?.pageEvidence || {};
    const sourceText = [source.title, source.snippet, evidence.pageTitle, evidence.productName, evidence.description].filter(Boolean).join(" ");
    return /4\s*(?:camera|cam)|four\s*camera/i.test(sourceText) && /1\s*tb/i.test(sourceText) && /dvr/i.test(sourceText) && /kit|combo|set|system|package/i.test(sourceText) && evidence.price !== null && evidence.price !== undefined && evidence.currency === "INR" && ["structured-product-data", "product-meta-data"].includes(evidence.evidenceStatus);
  }).slice(0, 8);

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={s.container}>
        <View style={s.header}>
          <View>
            <Text style={s.brand}>PRODUCT AI</Text>
            <Text style={s.tagline}>{t("स्मार्ट प्रोडक्ट रिसर्च असिस्टेंट", "Smart Product Research Assistant")}</Text>
          </View>
          <TouchableOpacity style={s.lang} onPress={() => setLanguage(hi ? "en" : "hi")}>
            <Text style={s.langText}>{hi ? "EN" : "हिंदी"}</Text>
          </TouchableOpacity>
        </View>

        <View style={s.hero}>
          <Text style={s.heroTitle}>{t("अपना अगला Winning Product खोजें", "Find Your Next Winning Product")}</Text>
          <Text style={s.heroText}>{t("प्रोडक्ट की जानकारी डालें और AI से शुरुआती बिज़नेस विश्लेषण पाएं।", "Enter product details and get a preliminary business analysis.")}</Text>
        </View>

        <View style={s.card}>
          <Text style={s.label}>{t("प्रोडक्ट का नाम", "Product name")}</Text>
          <TextInput value={product} onChangeText={setProduct} placeholder={t("जैसे: CCTV Camera", "e.g. CCTV Camera")} style={s.input} />
          <Text style={s.label}>{t("प्रोडक्ट की जानकारी / सेट में क्या है", "Product details / what is included")}</Text>
          <TextInput value={productDetails} onChangeText={setProductDetails} placeholder={t("जैसे: 4 कैमरे + DVR + 1TB HDD + केबल", "e.g. 4 cameras + DVR + 1TB HDD + cables")} style={s.input} />
          <Text style={s.label}>{t("बेचने की कीमत (₹) — पता न हो तो खाली छोड़ें", "Selling price (₹) — leave blank if unknown")}</Text>
          <TextInput value={price} onChangeText={setPrice} keyboardType="numeric" placeholder={t("अज्ञात / खाली छोड़ें", "Unknown / leave blank")} style={s.input} />
          <Text style={s.label}>{t("खरीद / बनाने की लागत (₹) — पता न हो तो खाली छोड़ें", "Buying / production cost (₹) — leave blank if unknown")}</Text>
          <TextInput value={cost} onChangeText={setCost} keyboardType="numeric" placeholder={t("अज्ञात / खाली छोड़ें", "Unknown / leave blank")} style={s.input} />
          <Text style={s.label}>{t("Target ग्राहक (वैकल्पिक)", "Target audience (optional)")}</Text>
          <TextInput value={audience} onChangeText={setAudience} placeholder={t("पता न हो तो खाली छोड़ें", "Leave blank if unknown")} style={s.input} />
          <TouchableOpacity style={[s.primary, loading && s.primaryDisabled]} onPress={analyze} disabled={loading}>
            {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={s.primaryText}>{t("AI रिपोर्ट बनाएं", "Generate AI report")}</Text>}
          </TouchableOpacity>
          <Text style={s.note}>{t("AI रिपोर्ट शुरुआती सुझाव देगी। यह लाइव मार्केट सर्वे या सत्यापित ग्राहक डेटा नहीं है।", "AI provides preliminary suggestions, not a live market survey or verified customer data.")}</Text>
          {error ? <Text style={s.error}>{error}</Text> : null}
        </View>

        {report && <View style={s.card}>
          <Text style={s.sectionTitle}>{t("आपकी शुरुआती रिपोर्ट", "Your starter report")}</Text>
          <Text style={s.productName}>{product}</Text>
          {profit !== null ? (
            <View style={s.metricRow}>
              <View style={s.metric}><Text style={s.metricValue}>₹{profit.toLocaleString("en-IN")}</Text><Text style={s.metricLabel}>{t("प्रति यूनिट सकल अंतर", "Gross per-unit difference")}</Text></View>
              <View style={s.metric}><Text style={s.metricValue}>{margin}%</Text><Text style={s.metricLabel}>{t("ग्रॉस मार्जिन", "Gross margin")}</Text></View>
            </View>
          ) : <Text style={s.body}>{t("कीमत/लागत उपलब्ध नहीं — वित्तीय गणना नहीं की गई।", "Price/cost unknown — no financial calculation was made.")}</Text>}
          <Text style={s.body}>{t("अगला कदम: अपने लक्षित ग्राहकों से निष्पक्ष प्रतिक्रिया लें और खर्च/आपूर्तिकर्ता की जानकारी मिलने के बाद छोटा, जोखिम-सीमित परीक्षण तय करें।", "Next: gather unbiased feedback from target customers, then plan a risk-limited test after confirming costs and supplier terms.")}</Text>
          {audience ? <Text style={s.body}>{t("Target ग्राहक: ", "Target audience: ")}{audience}</Text> : <Text style={s.body}>{t("Target ग्राहक अभी तय नहीं है; संभावित ग्राहक वर्ग केवल परिकल्पना होंगे।", "Target audience is not set; possible customer groups are hypotheses only.")}</Text>}
          <Text style={s.disclaimer}>{t("यह लाभ अनुमान अन्य खर्चों, टैक्स, डिलीवरी और रिटर्न से पहले है।", "This estimate excludes other expenses, tax, delivery and returns.")}</Text>
          <View style={s.aiPanel}>
            <Text style={s.sectionTitle}>{t("PRODUCT AI विश्लेषण", "PRODUCT AI Analysis")}</Text>
            {loading ? (
              <View style={s.loadingRow}><ActivityIndicator color="#1767D2" /><Text style={s.body}>{t("AI आपकी जानकारी का विश्लेषण कर रहा है…", "AI is analyzing your product…")}</Text></View>
            ) : aiAnalysis ? (
              <Text selectable style={s.aiText}>{aiAnalysis}</Text>
            ) : (
              <Text style={s.body}>{t("AI रिपोर्ट उपलब्ध होने पर यहाँ दिखाई देगी।", "Your AI report will appear here when available.")}</Text>
            )}
            {marketResearch ? (
              <View style={s.sourcesPanel}>
                <Text style={s.sourcesTitle}>{t("वेब मार्केट रिसर्च", "Web market research")}</Text>
                {researchNote ? <Text style={s.disclaimer}>{researchNote}</Text> : null}
                {kitPriceProducts.length > 0 ? (
                  <View style={s.noCompetitors}>
                    <Text style={s.noCompetitorsTitle}>{t("समान 4-कैमरा + DVR + 1TB HDD सेट की सूचीबद्ध कीमतें", "Listed prices for comparable 4-camera + DVR + 1TB HDD kits")}</Text>
                    {kitPriceProducts.map((source, index) => (
                      <TouchableOpacity key={source.url || index} onPress={() => source.url && Linking.openURL(source.url)} style={s.sourceLink}>
                        <Text style={s.sourceText}>{source.pageEvidence.productName || source.pageEvidence.pageTitle || source.title}</Text>
                        <Text style={s.competitorPrice}>₹{Number(source.pageEvidence.price).toLocaleString("en-IN")}</Text>
                        <Text style={s.sourceUrl}>{sourceDomain(source)} · {source.pageEvidence.pageDate ? new Date(source.pageEvidence.pageDate).toLocaleDateString(hi ? "hi-IN" : "en-IN") : t("तारीख उपलब्ध नहीं", "Date unavailable")}</Text>
                        <Text style={s.sourceUrl}>{t("मूल लिस्टिंग खोलें ↗", "Open original listing ↗")}</Text>
                      </TouchableOpacity>
                    ))}
                    <Text style={s.disclaimer}>{t("ये खुदरा सूचीबद्ध कीमतें हैं, सप्लायर की खरीद लागत या सुझाई गई बिक्री कीमत नहीं। सेट के कैमरा मॉडल, इंस्टॉलेशन, वारंटी और accessories अलग हो सकते हैं।", "These are listed retail prices, not supplier purchase costs or recommended selling prices. Camera models, installation, warranty and accessories may differ.")}</Text>
                  </View>
                ) : null}
                {competitorProducts.length > 0 ? (
                  <View style={s.competitorSection}>
                    <Text style={s.competitorHeading}>{t("मिले हुए प्रतियोगी उत्पाद", "Verified competitor products")}</Text>
                    <Text style={s.competitorHint}>{t("हर बॉक्स मूल स्रोत पर उपलब्ध जानकारी दिखाता है। कीमत/फीचर न मिले तो अनुमान नहीं लगाया गया।", "Each box shows information found on the original source. Missing prices or features are not guessed.")}</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.competitorRow}>
                      {competitorProducts.map((source, index) => {
                        const evidence = source.pageEvidence || {};
                        const name = evidence.productName || evidence.pageTitle || source.title || t("उत्पाद नाम उपलब्ध नहीं", "Product name unavailable");
                        const store = sourceDomain(source);
                        const hasPrice = evidence.price !== null && evidence.price !== undefined && evidence.currency === "INR";
                        const priceDelta = hasPrice ? Number(evidence.price) - selling : null;
                        const pageDateLabel = evidence.pageDate
                          ? new Date(evidence.pageDate).toLocaleDateString(hi ? "hi-IN" : "en-IN")
                          : t("पेज की तारीख उपलब्ध नहीं", "Page date unavailable");
                        return (
                          <View key={source.url || index} style={s.competitorCard}>
                            {evidence.imageUrl ? (
                              <Image source={{ uri: evidence.imageUrl }} style={s.competitorImage} resizeMode="contain" />
                            ) : (
                              <View style={s.competitorImagePlaceholder}><Text style={s.placeholderIcon}>📷</Text><Text style={s.placeholderText}>{t("फोटो उपलब्ध नहीं", "Image unavailable")}</Text></View>
                            )}
                            <Text style={s.competitorBrand}>{evidence.brand || t("ब्रांड पुष्टि नहीं", "Brand unverified")}</Text>
                            <Text numberOfLines={3} style={s.competitorName}>{name}</Text>
                            <Text style={s.competitorPrice}>{hasPrice ? "₹" + Number(evidence.price).toLocaleString("en-IN") : t("कीमत उपलब्ध नहीं", "Price unavailable")}</Text>
                            {hasPrice ? (
                              <Text style={s.competitorPriceDelta}>
                                {priceDelta === 0
                                  ? t("आपकी कीमत के बराबर", "Same as your price")
                                  : priceDelta > 0
                                    ? t("आपकी कीमत से ₹" + priceDelta.toLocaleString("en-IN") + " महँगा", "₹" + priceDelta.toLocaleString("en-IN") + " above your price")
                                    : t("आपकी कीमत से ₹" + Math.abs(priceDelta).toLocaleString("en-IN") + " सस्ता", "₹" + Math.abs(priceDelta).toLocaleString("en-IN") + " below your price")}
                              </Text>
                            ) : null}
                            <Text style={s.competitorStore}>{store} · {sourceCategory(source)}</Text>
                            <Text style={s.competitorMeta}>{pageDateLabel}</Text>
                            {evidence.ratingValue !== null && evidence.ratingValue !== undefined ? (
                              <Text style={s.competitorMeta}>★ {evidence.ratingValue}{evidence.ratingCount ? " · " + evidence.ratingCount.toLocaleString("en-IN") + " " + t("रेटिंग", "ratings") : ""}</Text>
                            ) : null}
                            {Array.isArray(evidence.features) && evidence.features.length > 0 ? (
                              <Text numberOfLines={4} style={s.competitorMeta}>{evidence.features.slice(0, 4).join(" · ")}</Text>
                            ) : evidence.description ? (
                              <Text numberOfLines={3} style={s.competitorMeta}>{evidence.description}</Text>
                            ) : null}
                            <Text style={s.competitorEvidence}>{evidence.evidenceStatus === "structured-product-data" ? t("Structured data verified", "Structured data verified") : t("Page metadata", "Page metadata")}</Text>
                            <TouchableOpacity style={s.productLink} onPress={() => source.url && Linking.openURL(source.url)} disabled={!source.url}>
                              <Text style={s.productLinkText}>{t("उत्पाद देखें ↗", "View product ↗")}</Text>
                            </TouchableOpacity>
                          </View>
                        );
                      })}
                    </ScrollView>
                  </View>
                ) : (
                  <View style={s.noCompetitors}>
                    <Text style={s.noCompetitorsTitle}>{t("अभी सत्यापित प्रोडक्ट बॉक्स उपलब्ध नहीं", "No verified product cards yet")}</Text>
                    <Text style={s.noCompetitorsText}>{t("खोज में सामान्य कैटेगरी या लेख मिले, लेकिन किसी खास मॉडल के लिए ब्रांड/नाम के साथ मूल पेज पर कीमत, फीचर या रेटिंग का पर्याप्त प्रमाण नहीं मिला। इसलिए गलत प्रोडक्ट बॉक्स नहीं दिखाए गए।", "Search found broad categories or articles, but not enough original-page evidence linking a specific model and brand to a price, feature, or rating. No unverified product cards are shown.")}</Text>
                  </View>
                )}
                <Text selectable style={s.aiText}>{marketResearch}</Text>
              </View>
            ) : null}
            {marketSources.length > 0 ? (
              <View style={s.sourcesPanel}>
                <Text style={s.sourcesTitle}>{t("वेब रिसर्च के स्रोत", "Web research sources")}</Text>
                <Text style={s.disclaimer}>{t("स्रोत श्रेणी वेबसाइट के डोमेन के आधार पर है; यह गुणवत्ता या दावे की सत्यता की गारंटी नहीं है। तारीख न मिले तो ताज़गी की पुष्टि नहीं की जा सकती।", "Source category is based on the website domain; it does not guarantee source quality or claim accuracy. If no date is available, freshness cannot be confirmed.")}</Text>
                {marketSources.map((source, index) => (
                  <TouchableOpacity key={source.url || index} onPress={() => source.url && Linking.openURL(source.url)} style={s.sourceLink}>
                    <Text style={s.sourceText}>{index + 1}. {source.title || source.url}</Text>
                    <Text style={s.sourceUrl}>{t("URL: ", "URL: ")}{source.url || t("उपलब्ध नहीं", "Unavailable")}</Text>
                    <Text style={s.sourceUrl}>{t("डोमेन: ", "Domain: ")}{sourceDomain(source)}</Text>
                    <Text style={s.sourceMeta}>{t("स्रोत प्रकार: ", "Source type: ")}{sourceCategory(source)}</Text>
                    <Text style={s.sourceMeta}>{t("प्रकाशित तारीख: ", "Published date: ")}{sourceDate(source) ? sourceDate(source).toLocaleDateString(hi ? "hi-IN" : "en-IN") : t("उपलब्ध नहीं", "Unavailable")}</Text>
                    <Text style={s.sourceMeta}>{t("ताज़गी: ", "Freshness: ")}{sourceFreshness(source)}</Text>
                    {source.pageEvidence?.brand || source.pageEvidence?.productName ? <Text style={s.sourceMeta}>{t("मूल पेज उत्पाद: ", "Product on source page: ")}{[source.pageEvidence.brand, source.pageEvidence.productName].filter(Boolean).join(" ")}</Text> : null}
                    {source.pageEvidence?.price !== null && source.pageEvidence?.price !== undefined && source.pageEvidence?.currency === "INR" ? <Text style={s.sourceMeta}>{t("मूल पेज कीमत: ", "Page-listed price: ")}₹{Number(source.pageEvidence.price).toLocaleString("en-IN")}</Text> : null}
                    {Array.isArray(source.pageEvidence?.features) && source.pageEvidence.features.length > 0 ? <Text style={s.sourceMeta}>{t("पेज पर दिए फीचर: ", "Features stated on page: ")}{source.pageEvidence.features.join(" · ")}</Text> : null}
                    {source.pageEvidence?.description ? <Text style={s.sourceMeta}>{t("पेज विवरण: ", "Page description: ")}{source.pageEvidence.description}</Text> : null}
                    {source.pageEvidence?.availability ? <Text style={s.sourceMeta}>{t("उपलब्धता संकेत: ", "Availability signal: ")}{source.pageEvidence.availability}</Text> : null}
                    <Text style={s.sourceMeta}>{t("मूल पेज प्रमाण: ", "Page evidence: ")}{source.pageEvidence?.evidenceStatus === "structured-product-data" ? t("Product डेटा मिला", "Product data found") : source.pageEvidence?.evidenceStatus === "page-metadata-only" ? t("केवल पेज मेटाडेटा", "Page metadata only") : source.pageEvidence?.evidenceStatus || t("जाँच नहीं हुई", "Not checked")}</Text>
                    {source.pageEvidence?.pageDate ? <Text style={s.sourceMeta}>{t("पेज पर तारीख: ", "Page date: ")}{new Date(source.pageEvidence.pageDate).toLocaleDateString(hi ? "hi-IN" : "en-IN")}</Text> : null}
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}
            {searchSuggestions.length > 0 ? (
              <View style={s.sourcesPanel}>
                <Text style={s.sourcesTitle}>{t("Google Search सुझाव", "Google Search suggestions")}</Text>
                {searchSuggestions.map((item, index) => (
                  <TouchableOpacity key={item.url || index} onPress={() => item.url && Linking.openURL(item.url)} style={s.sourceLink}>
                    <Text style={s.sourceText}>{item.title}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}
            {searchQueries.length > 0 ? (
              <Text style={s.disclaimer}>{t("Google पर खोजे गए विषय: ", "Google searches used: ")}{searchQueries.join(" · ")}</Text>
            ) : null}
          </View>
        </View>}


        <View style={s.card}>
          <Text style={s.sectionTitle}>{t("CCTV Business Profit Calculator", "CCTV Business Profit Calculator")}</Text>
          <Text style={s.body}>{t("एक पूरे 4-कैमरा सेट की प्रति यूनिट लागत भरें। सभी लागतें GST से पहले भरें, यदि खरीद पर GST का Input Tax Credit नहीं मिलता तो GST सहित लागत भरें।", "Enter costs for one complete 4-camera kit. Enter costs before GST; if you cannot claim input tax credit on purchases, enter costs including GST.")}</Text>
          {calcFields.map(([key, hiLabel, enLabel]) => (
            <View key={key}>
              <Text style={s.label}>{t(hiLabel + " (₹)", enLabel + " (₹)")}</Text>
              <TextInput value={calc[key]} onChangeText={value => setCalcField(key, value)} keyboardType="numeric" placeholder={t("राशि भरें — अज्ञात हो तो खाली रखें", "Enter amount — leave blank if unknown")} style={s.input} />
            </View>
          ))}
          <Text style={s.label}>{t("पेमेंट / प्लेटफ़ॉर्म फीस (%) — वैकल्पिक", "Payment / platform fee (%) — optional")}</Text>
          <TextInput value={calc.feePercent} onChangeText={value => setCalcField("feePercent", value)} keyboardType="numeric" placeholder="0" style={s.input} />
          <Text style={s.label}>{t("बेचने की कीमत (GST से पहले ₹)", "Selling price (₹ before GST)")}</Text>
          <TextInput value={calc.selling} onChangeText={value => setCalcField("selling", value)} keyboardType="numeric" placeholder={t("अज्ञात हो तो खाली रखें", "Leave blank if unknown")} style={s.input} />
          <Text style={s.label}>{t("बिक्री पर GST (%) — वैकल्पिक", "GST on sale (%) — optional")}</Text>
          <TextInput value={calc.gst} onChangeText={value => setCalcField("gst", value)} keyboardType="numeric" placeholder={t("HSN/SAC के अनुसार पुष्टि करके भरें", "Enter only after confirming the applicable rate")} style={s.input} />
          <Text style={s.label}>{t("लक्ष्य Profit Margin (%) — वैकल्पिक", "Target profit margin (%) — optional")}</Text>
          <TextInput value={calc.targetMargin} onChangeText={value => setCalcField("targetMargin", value)} keyboardType="numeric" placeholder="जैसे 20" style={s.input} />
          {!calcValuesValid ? <Text style={s.error}>{t("कृपया खाली छोड़ें या 0 अथवा उससे बड़ी सही संख्या भरें।", "Enter valid non-negative numbers or leave fields blank.")}</Text> : null}
          <View style={s.calcResults}>
            <Text style={s.sourcesTitle}>{t("गणना का परिणाम", "Calculation results")}</Text>
            <View style={s.calcLine}><Text style={s.calcLabel}>{t("कुल लागत", "Total cost")}</Text><Text style={s.calcValue}>{calcTotalCost !== null && calcValuesValid ? "₹" + calcTotalCost.toLocaleString("en-IN", {maximumFractionDigits:2}) : t("सभी लागत भरें", "Complete all costs")}</Text></View>
            <View style={s.calcLine}><Text style={s.calcLabel}>{t("पेमेंट / प्लेटफ़ॉर्म फीस", "Payment / platform fee")}</Text><Text style={s.calcValue}>{calcSelling !== null && calcValuesValid ? "₹" + (calcSelling * calcFeePercent / 100).toLocaleString("en-IN", {maximumFractionDigits:2}) : "—"}</Text></View>
            <View style={s.calcLine}><Text style={s.calcLabel}>{t("अनुमानित मुनाफा (प्रति सेट)", "Estimated profit (per kit)")}</Text><Text style={s.calcValue}>{calcProfit !== null && calcValuesValid ? "₹" + calcProfit.toLocaleString("en-IN", {maximumFractionDigits:2}) : t("लागत और बिक्री कीमत भरें", "Enter costs and selling price")}</Text></View>
            <View style={s.calcLine}><Text style={s.calcLabel}>{t("Profit Margin", "Profit Margin")}</Text><Text style={s.calcValue}>{calcMargin !== null && calcValuesValid ? calcMargin.toFixed(2) + "%" : "—"}</Text></View>
            <View style={s.calcLine}><Text style={s.calcLabel}>{t("GST सहित ग्राहक कीमत", "Customer price including GST")}</Text><Text style={s.calcValue}>{calcCustomerPrice !== null && calcValuesValid ? "₹" + calcCustomerPrice.toLocaleString("en-IN", {maximumFractionDigits:2}) : "—"}</Text></View>
            <View style={s.calcLine}><Text style={s.calcLabel}>{t("लक्ष्य मार्जिन के लिए बिक्री कीमत (GST से पहले)", "Selling price for target margin (before GST)")}</Text><Text style={s.calcValue}>{calcSuggestedPrice !== null && calcValuesValid ? "₹" + calcSuggestedPrice.toLocaleString("en-IN", {maximumFractionDigits:2}) : "—"}</Text></View>
          </View>
          <Text style={s.disclaimer}>{t("सटीक कुल लागत और मुनाफे के लिए हर लागत भरना ज़रूरी है। खाली लागत को शून्य नहीं माना जाता। मुनाफा अनुमान है; इसमें GST, आयकर, किराया/वेतन और अन्य दर्ज न किए गए खर्च शामिल नहीं हैं। GST दर HSN/SAC के अनुसार सत्यापित करें।", "All cost fields must be completed for a reliable total; blank costs are not treated as zero. Profit is an estimate and excludes income tax, rent/payroll and unentered expenses. Verify the GST rate for the applicable HSN/SAC.")}</Text>
        </View>

        <View style={s.footer}>
          <Text style={s.footerText}>Product AI · {t("आपके बिज़नेस का स्मार्ट साथी", "Your smart business companion")}</Text>
          <Text style={s.footerText}>{t("Premium: ₹199/महीना (जल्द)", "Premium: ₹199/month (coming soon)")}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F4F7FB" },
  container: { padding: 18, paddingBottom: 36 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 22 },
  brand: { fontSize: 22, fontWeight: "900", color: "#173B73", letterSpacing: 1 },
  tagline: { color: "#64748B", marginTop: 3, fontSize: 12 },
  lang: { backgroundColor: "#E2EAF7", paddingVertical: 9, paddingHorizontal: 14, borderRadius: 20 },
  langText: { color: "#173B73", fontWeight: "800" },
  hero: { backgroundColor: "#173B73", borderRadius: 18, padding: 20, marginBottom: 16 },
  heroTitle: { color: "#FFFFFF", fontSize: 23, fontWeight: "800", lineHeight: 30 },
  heroText: { color: "#DCE8FA", marginTop: 9, lineHeight: 21 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 17, marginBottom: 16, elevation: 2 },
  label: { color: "#334155", fontWeight: "700", marginBottom: 7, marginTop: 10 },
  input: { backgroundColor: "#F8FAFC", borderWidth: 1, borderColor: "#DCE3ED", borderRadius: 10, padding: 13, color: "#172033" },
  primary: { backgroundColor: "#1767D2", borderRadius: 11, padding: 15, alignItems: "center", justifyContent: "center", marginTop: 18, minHeight: 50 },
  primaryDisabled: { opacity: 0.7 },
  primaryText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  note: { color: "#8491A5", fontSize: 11, lineHeight: 16, marginTop: 12 },
  error: { color: "#B42318", fontSize: 13, lineHeight: 19, marginTop: 12 },
  sectionTitle: { fontSize: 19, color: "#173B73", fontWeight: "800", marginBottom: 10 },
  productName: { fontSize: 17, fontWeight: "700", color: "#1E293B", marginBottom: 14 },
  metricRow: { flexDirection: "row", gap: 10 },
  metric: { flex: 1, backgroundColor: "#EEF4FC", padding: 13, borderRadius: 12 },
  metricValue: { color: "#1767D2", fontSize: 22, fontWeight: "900" },
  metricLabel: { color: "#64748B", fontSize: 11, marginTop: 4 },
  body: { color: "#475569", lineHeight: 21, marginTop: 13 },
  disclaimer: { color: "#94A3B8", fontSize: 11, lineHeight: 16, marginTop: 12 },
  aiPanel: { backgroundColor: "#F8FAFC", borderWidth: 1, borderColor: "#DCE7F5", borderRadius: 13, padding: 14, marginTop: 18 },
  aiText: { color: "#334155", fontSize: 14, lineHeight: 22 },
  competitorSection: { marginTop: 14, marginBottom: 12 },
  noCompetitors: { backgroundColor: "#F1F5F9", borderRadius: 12, padding: 13, marginTop: 10 },
  noCompetitorsTitle: { color: "#334155", fontSize: 13, fontWeight: "800" },
  noCompetitorsText: { color: "#64748B", fontSize: 11, lineHeight: 17, marginTop: 5 },
  competitorHeading: { color: "#173B73", fontSize: 16, fontWeight: "900", marginBottom: 5 },
  competitorHint: { color: "#8491A5", fontSize: 11, lineHeight: 16, marginBottom: 10 },
  competitorRow: { paddingRight: 8, gap: 12 },
  competitorCard: { width: 228, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#DCE5F0", borderRadius: 14, padding: 11, elevation: 2 },
  competitorImage: { width: "100%", height: 142, backgroundColor: "#FFFFFF", borderRadius: 9, marginBottom: 8 },
  competitorImagePlaceholder: { width: "100%", height: 142, backgroundColor: "#F1F5F9", borderRadius: 9, marginBottom: 8, alignItems: "center", justifyContent: "center" },
  placeholderIcon: { fontSize: 42, color: "#94A3B8" },
  placeholderText: { color: "#94A3B8", fontSize: 10, marginTop: 5 },
  competitorBrand: { color: "#1767D2", fontSize: 12, fontWeight: "800", marginTop: 2 },
  competitorName: { color: "#172033", fontSize: 14, fontWeight: "700", lineHeight: 19, minHeight: 38, marginTop: 3 },
  competitorPrice: { color: "#111827", fontSize: 22, fontWeight: "900", marginTop: 8 },
  competitorPriceDelta: { color: "#1767D2", fontSize: 11, fontWeight: "800", marginTop: 3 },
  competitorStore: { color: "#475569", fontSize: 12, marginTop: 3 },
  competitorMeta: { color: "#64748B", fontSize: 10, lineHeight: 15, marginTop: 7 },
  competitorEvidence: { color: "#8491A5", fontSize: 9, marginTop: 7 },
  productLink: { backgroundColor: "#EAF2FF", borderRadius: 8, paddingVertical: 10, alignItems: "center", marginTop: 10 },
  productLinkText: { color: "#1767D2", fontWeight: "800", fontSize: 12 },
  sourcesPanel: { marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: "#DCE7F5" },
  sourcesTitle: { color: "#173B73", fontWeight: "800", marginBottom: 8 },
  sourceLink: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: "#E8EEF6" },
  sourceText: { color: "#1767D2", fontSize: 13, fontWeight: "700" },
  sourceUrl: { color: "#8491A5", fontSize: 10, marginTop: 3 },
  sourceMeta: { color: "#64748B", fontSize: 11, lineHeight: 16, marginTop: 3 },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  calcResults: { backgroundColor: "#F1F6FD", borderRadius: 12, padding: 13, marginTop: 18 },
  calcLine: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: "#DCE7F5" },
  calcLabel: { color: "#475569", fontSize: 12, flex: 1 },
  calcValue: { color: "#173B73", fontSize: 13, fontWeight: "800", textAlign: "right", flex: 1 },
  footer: { alignItems: "center", padding: 10 },
  footerText: { color: "#8491A5", fontSize: 11, marginTop: 4 }
});
