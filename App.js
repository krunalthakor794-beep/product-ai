import React, { useState } from "react";
import { SafeAreaView, ScrollView, View, Text, TextInput, TouchableOpacity, StyleSheet } from "react-native";
import { StatusBar } from "expo-status-bar";

export default function App() {
  const [language, setLanguage] = useState("hi");
  const [product, setProduct] = useState("");
  const [price, setPrice] = useState("");
  const [cost, setCost] = useState("");
  const [audience, setAudience] = useState("");
  const [report, setReport] = useState(false);
  const hi = language === "hi";
  const t = (h, e) => hi ? h : e;

  function analyze() {
    if (!product.trim() || !price.trim() || !cost.trim()) return;
    setReport(true);
  }

  const selling = Number(price) || 0;
  const buying = Number(cost) || 0;
  const profit = selling - buying;
  const margin = selling > 0 ? Math.round((profit / selling) * 100) : 0;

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
          <Text style={s.heroText}>{t("प्रोडक्ट की जानकारी डालें और अपना शुरुआती बिज़नेस रिपोर्ट देखें।", "Enter product details to get a starter business report.")}</Text>
        </View>

        <View style={s.card}>
          <Text style={s.label}>{t("प्रोडक्ट का नाम", "Product name")}</Text>
          <TextInput value={product} onChangeText={setProduct} placeholder={t("जैसे: स्मार्ट वॉच", "e.g. Smart watch")} style={s.input} />
          <Text style={s.label}>{t("बेचने की कीमत (₹)", "Selling price (₹)")}</Text>
          <TextInput value={price} onChangeText={setPrice} keyboardType="numeric" placeholder="999" style={s.input} />
          <Text style={s.label}>{t("खरीद / बनाने की लागत (₹)", "Buying / production cost (₹)")}</Text>
          <TextInput value={cost} onChangeText={setCost} keyboardType="numeric" placeholder="500" style={s.input} />
          <Text style={s.label}>{t("Target ग्राहक (वैकल्पिक)", "Target audience (optional)")}</Text>
          <TextInput value={audience} onChangeText={setAudience} placeholder={t("जैसे: कॉलेज स्टूडेंट", "e.g. College students")} style={s.input} />
          <TouchableOpacity style={s.primary} onPress={analyze}>
            <Text style={s.primaryText}>{t("रिपोर्ट बनाएं", "Generate report")}</Text>
          </TouchableOpacity>
          <Text style={s.note}>{t("ध्यान दें: यह शुरुआती डेमो अनुमान है, लाइव मार्केट डेटा या AI विश्लेषण नहीं।", "Note: This is a starter demo estimate, not live market data or AI analysis.")}</Text>
        </View>

        {report && <View style={s.card}>
          <Text style={s.sectionTitle}>{t("आपकी शुरुआती रिपोर्ट", "Your starter report")}</Text>
          <Text style={s.productName}>{product}</Text>
          <View style={s.metricRow}>
            <View style={s.metric}><Text style={s.metricValue}>₹{profit.toLocaleString("en-IN")}</Text><Text style={s.metricLabel}>{t("प्रति यूनिट अंतर", "Gross per-unit difference")}</Text></View>
            <View style={s.metric}><Text style={s.metricValue}>{margin}%</Text><Text style={s.metricLabel}>{t("ग्रॉस मार्जिन", "Gross margin")}</Text></View>
          </View>
          <Text style={s.body}>{t("अगला कदम: अपने ग्राहक से बात करें, प्रतिस्पर्धियों की कीमत जाँचें और छोटे बैच से टेस्ट करें।", "Next: interview customers, compare competitor prices, and test with a small batch.")}</Text>
          {audience ? <Text style={s.body}>{t("Target ग्राहक: ", "Target audience: ")}{audience}</Text> : null}
          <Text style={s.disclaimer}>{t("यह लाभ अनुमान अन्य खर्चों, टैक्स, डिलीवरी और रिटर्न से पहले है।", "This estimate excludes other expenses, tax, delivery and returns.")}</Text>
        </View>}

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
  primary: { backgroundColor: "#1767D2", borderRadius: 11, padding: 15, alignItems: "center", marginTop: 18 },
  primaryText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  note: { color: "#8491A5", fontSize: 11, lineHeight: 16, marginTop: 12 },
  sectionTitle: { fontSize: 19, color: "#173B73", fontWeight: "800", marginBottom: 10 },
  productName: { fontSize: 17, fontWeight: "700", color: "#1E293B", marginBottom: 14 },
  metricRow: { flexDirection: "row", gap: 10 },
  metric: { flex: 1, backgroundColor: "#EEF4FC", padding: 13, borderRadius: 12 },
  metricValue: { color: "#1767D2", fontSize: 22, fontWeight: "900" },
  metricLabel: { color: "#64748B", fontSize: 11, marginTop: 4 },
  body: { color: "#475569", lineHeight: 21, marginTop: 13 },
  disclaimer: { color: "#94A3B8", fontSize: 11, marginTop: 12 },
  footer: { alignItems: "center", padding: 10 },
  footerText: { color: "#8491A5", fontSize: 11, marginTop: 4 }
});