import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { applyRenames } from "../api/client";
import { PreviewResponse } from "../types";

type Props = {
  previewResult: PreviewResponse | null;
};

export function BatchScreen({ previewResult }: Props) {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("Ready");

  const canApply = useMemo(
    () => Boolean(previewResult && previewResult.file_mappings.length > 0 && !previewResult.upload_mode),
    [previewResult]
  );

  async function applyAll() {
    if (!previewResult) return;
    try {
      setLoading(true);
      setStatus("Applying renames...");
      const result = await applyRenames(previewResult.file_mappings);
      setStatus(`Done. Success: ${result.successful}, Failed: ${result.failed}`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Rename failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{previewResult?.ready ?? 0} Files Ready</Text>
      <Text style={styles.subtitle}>Review suggestions and apply when file paths are available.</Text>

      <View style={styles.summaryCard}>
        <Text style={styles.meta}>Total: {previewResult?.total ?? 0}</Text>
        <Text style={styles.meta}>Ready: {previewResult?.ready ?? 0}</Text>
        <Text style={styles.meta}>Skipped: {previewResult?.skipped ?? 0}</Text>
        <Text style={styles.meta}>Failed: {previewResult?.failed ?? 0}</Text>
      </View>

      {(previewResult?.file_mappings ?? []).map((item, index) => (
        <View style={styles.itemCard} key={`${item.original_name}-${index}`}>
          <Text style={styles.itemLabel}>Original</Text>
          <Text style={styles.itemValue}>{item.original_name}</Text>
          <Text style={styles.itemLabel}>Suggested</Text>
          <Text style={styles.itemValue}>{item.new_name_with_ext ?? item.new_name}</Text>
        </View>
      ))}

      {!previewResult && (
        <View style={styles.itemCard}>
          <Text style={styles.meta}>No batch data yet. Run Organize preview first.</Text>
        </View>
      )}

      {previewResult?.upload_mode && (
        <View style={styles.warningCard}>
          <Text style={styles.warningText}>
            Upload mode previews names only. To apply renames, provide original disk paths via backend path mode.
          </Text>
        </View>
      )}

      <Pressable
        style={[styles.primaryButton, !canApply && styles.disabledButton]}
        onPress={applyAll}
        disabled={!canApply || loading}
      >
        {loading ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.primaryButtonText}>Apply Renames</Text>}
      </Pressable>

      <Text style={styles.meta}>{status}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    gap: 12,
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
  },
  summaryCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 14,
    gap: 6,
  },
  itemCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 14,
    gap: 6,
  },
  itemLabel: {
    color: "#344054",
    textTransform: "uppercase",
    letterSpacing: 1,
    fontSize: 11,
    fontWeight: "700",
  },
  itemValue: {
    color: "#101828",
    fontWeight: "600",
  },
  warningCard: {
    backgroundColor: "#fffaeb",
    borderRadius: 12,
    padding: 14,
  },
  warningText: {
    color: "#b54708",
    fontWeight: "500",
  },
  primaryButton: {
    backgroundColor: "#1a146b",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 4,
  },
  primaryButtonText: {
    color: "#ffffff",
    fontWeight: "700",
  },
  disabledButton: {
    opacity: 0.5,
  },
  meta: {
    color: "#667085",
  },
});
