import { useState } from "react";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { previewUploads } from "../api/client";
import { PreviewResponse } from "../types";

type Props = {
  onPreviewComplete: (result: PreviewResponse) => void;
};

export function OrganizeScreen({ onPreviewComplete }: Props) {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("Ready");
  const [selectedCount, setSelectedCount] = useState(0);

  async function previewFromLibrary() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setStatus("Photo permission is required.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      allowsMultipleSelection: true,
      mediaTypes: ["images"],
      quality: 0.9,
      selectionLimit: 20,
    });
    if (result.canceled) return;

    const files = result.assets.map((asset, index) => ({
      uri: asset.uri,
      name: asset.fileName || `photo_${index + 1}.jpg`,
      mimeType: asset.mimeType || "image/jpeg",
    }));

    setSelectedCount(files.length);
    await runPreview(files);
  }

  async function previewFromFiles() {
    const result = await DocumentPicker.getDocumentAsync({
      multiple: true,
      type: ["image/*"],
      copyToCacheDirectory: true,
    });

    if (result.canceled) return;
    const files = result.assets.map((asset) => ({
      uri: asset.uri,
      name: asset.name,
      mimeType: asset.mimeType || "image/jpeg",
    }));

    setSelectedCount(files.length);
    await runPreview(files);
  }

  async function runPreview(files: { uri: string; name: string; mimeType?: string }[]) {
    try {
      setLoading(true);
      setStatus("Running AI preview...");
      const response = await previewUploads(files);
      onPreviewComplete(response);
      setStatus(`Preview ready: ${response.ready}/${response.total}`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Preview failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Organize with AI</Text>
      <Text style={styles.subtitle}>Select photos and preview filename suggestions.</Text>

      <Pressable style={styles.primaryButton} onPress={previewFromLibrary}>
        <Text style={styles.primaryButtonText}>Select from Photos</Text>
      </Pressable>

      <Pressable style={styles.secondaryButton} onPress={previewFromFiles}>
        <Text style={styles.secondaryButtonText}>Select from Files</Text>
      </Pressable>

      <View style={styles.statusCard}>
        {loading && <ActivityIndicator size="small" color="#1a146b" />}
        <Text style={styles.statusText}>{status}</Text>
        <Text style={styles.statusMeta}>Selected: {selectedCount}</Text>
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
  secondaryButton: {
    backgroundColor: "#e4e7ec",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  secondaryButtonText: {
    color: "#1d2939",
    fontWeight: "600",
  },
  statusCard: {
    marginTop: 8,
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  statusText: {
    color: "#101828",
    fontWeight: "600",
  },
  statusMeta: {
    color: "#667085",
  },
});
