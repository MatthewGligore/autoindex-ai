import { useState } from "react";
import * as ImagePicker from "expo-image-picker";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { analyzeUpload } from "../api/client";
import { AnalyzeResponse } from "../types";

export function AnalysisScreen() {
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("Pick a photo to analyze");

  async function runAnalysis() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setStatus("Photo permission is required.");
      return;
    }

    const pick = await ImagePicker.launchImageLibraryAsync({
      allowsMultipleSelection: false,
      mediaTypes: ["images"],
      quality: 0.9,
    });

    if (pick.canceled || pick.assets.length === 0) return;
    const asset = pick.assets[0];

    try {
      setLoading(true);
      setStatus("Analyzing image...");
      const payload = await analyzeUpload(asset.uri, asset.fileName || "image.jpg");
      setResult(payload);
      setStatus("Analysis complete");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Analyze failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>AI Analysis</Text>
      <Text style={styles.subtitle}>Inspect detections and suggested filename for one image.</Text>

      <Pressable style={styles.primaryButton} onPress={runAnalysis}>
        <Text style={styles.primaryButtonText}>Select and Analyze</Text>
      </Pressable>

      <View style={styles.card}>
        {loading && <ActivityIndicator size="small" color="#1a146b" />}
        <Text style={styles.statusText}>{status}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Suggested Filename</Text>
        <Text style={styles.mainValue}>{result?.suggested_name ?? "Not available yet"}</Text>
        <Text style={styles.meta}>Scene: {result?.scene ?? "N/A"}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Detections</Text>
        {(result?.detections || []).slice(0, 10).map((det, index) => (
          <Text key={`${det.label}-${index}`} style={styles.meta}>
            {det.label} ({Math.round(det.confidence * 100)}%)
          </Text>
        ))}
        {!result?.detections?.length && <Text style={styles.meta}>No detections yet.</Text>}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    gap: 14,
    backgroundColor: "#f7f9fb",
    minHeight: "100%",
  },
  title: {
    fontSize: 30,
    fontWeight: "800",
    color: "#1a146b",
  },
  subtitle: {
    color: "#475467",
    marginBottom: 8,
  },
  primaryButton: {
    backgroundColor: "#1a146b",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryButtonText: {
    color: "#ffffff",
    fontWeight: "700",
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  cardTitle: {
    color: "#344054",
    textTransform: "uppercase",
    letterSpacing: 1,
    fontSize: 12,
    fontWeight: "700",
  },
  mainValue: {
    color: "#101828",
    fontSize: 18,
    fontWeight: "700",
  },
  statusText: {
    color: "#101828",
    fontWeight: "600",
  },
  meta: {
    color: "#667085",
  },
});
