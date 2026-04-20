import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { analyzeUpload } from "../api/client";
import { applyRenamesInPhotoLibrary, RenamePair } from "../renameLibrary";

export type PickedAsset = {
  uri: string;
  mimeType: string;
  fileName: string;
  assetId: string | null;
};

type RowState = {
  pick: PickedAsset;
  suggestedName: string | null;
  error: string | null;
};

function guessMime(name: string, fallback: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith(".heic") || lower.endsWith(".heif")) return "image/heic";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".webp")) return "image/webp";
  return fallback || "image/jpeg";
}

export function RenameScreen() {
  const [rows, setRows] = useState<RowState[]>([]);
  const [busy, setBusy] = useState<"analyze" | "apply" | null>(null);
  const [status, setStatus] = useState("Select images, then get suggestions.");

  const clearAll = useCallback(() => {
    setRows([]);
    setStatus("Cleared.");
  }, []);

  const pickFromPhotos = useCallback(async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setStatus("Photos access is required.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      quality: 1,
      selectionLimit: 0,
    });
    if (result.canceled) return;

    const next: RowState[] = result.assets.map((asset) => {
      const fileName = asset.fileName || `photo_${Date.now()}.jpg`;
      const mimeType = asset.mimeType || guessMime(fileName, "image/jpeg");
      return {
        pick: {
          uri: asset.uri,
          mimeType,
          fileName,
          assetId: asset.assetId ?? null,
        },
        suggestedName: null,
        error: null,
      };
    });
    setRows((prev) => [...prev, ...next]);
    setStatus(`Added ${next.length} from Photos.`);
  }, []);

  const pickFromFiles = useCallback(async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ["image/*", "public.image", "public.heic", "public.heif"],
      copyToCacheDirectory: true,
      multiple: true,
    });
    if (result.canceled) return;

    const assets = result.assets;
    const next: RowState[] = assets.map((asset) => {
      const fileName = asset.name || `file_${Date.now()}.jpg`;
      const mimeType = asset.mimeType || guessMime(fileName, "image/jpeg");
      return {
        pick: {
          uri: asset.uri,
          mimeType,
          fileName,
          assetId: null,
        },
        suggestedName: null,
        error: null,
      };
    });
    setRows((prev) => [...prev, ...next]);
    setStatus(`Added ${next.length} from Files.`);
  }, []);

  const runSuggestions = useCallback(async () => {
    if (rows.length === 0) {
      setStatus("Nothing selected.");
      return;
    }
    setBusy("analyze");
    setStatus("Analyzing…");
    const updated: RowState[] = [];
    for (const row of rows) {
      try {
        const data = await analyzeUpload(row.pick.uri, row.pick.fileName, row.pick.mimeType);
        updated.push({
          ...row,
          suggestedName: data.suggested_name,
          error: null,
        });
      } catch (e) {
        updated.push({
          ...row,
          suggestedName: null,
          error: e instanceof Error ? e.message : "Analysis failed",
        });
      }
    }
    setRows(updated);
    const ok = updated.filter((r) => r.suggestedName).length;
    setStatus(`Suggestions ready for ${ok} of ${updated.length} images.`);
    setBusy(null);
  }, [rows]);

  const applyRenames = useCallback(() => {
    const ready = rows.filter((r) => r.suggestedName && !r.error);
    if (ready.length === 0) {
      setStatus("No suggestions to apply.");
      return;
    }

    const photosBacked = ready.filter((r) => r.pick.assetId).length;
    const message =
      photosBacked > 0
        ? `This will add renamed copies to your library and remove ${photosBacked} original photo(s) you picked from Photos (iOS will ask to confirm deletion). Files picked from the Files app will only get a new copy in Photos.`
        : "This will add renamed copies to your library. Originals from Files cannot be replaced automatically.";

    Alert.alert("Apply renames", message, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Continue",
        style: "destructive",
        onPress: async () => {
          setBusy("apply");
          setStatus("Applying…");
          const pairs: RenamePair[] = ready.map((r) => ({
            localUri: r.pick.uri,
            assetId: r.pick.assetId,
            targetFileName: r.suggestedName!,
          }));
          try {
            const { created, deleted, errors } = await applyRenamesInPhotoLibrary(pairs);
            setStatus(
              `Done. Added ${created} renamed image(s). Removed ${deleted} original(s).` +
                (errors.length ? ` Notes: ${errors.slice(0, 3).join(" ")}` : "")
            );
            setRows([]);
          } catch (e) {
            setStatus(e instanceof Error ? e.message : "Apply failed");
          } finally {
            setBusy(null);
          }
        },
      },
    ]);
  }, [rows]);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>AutoIndex</Text>
        <Text style={styles.subtitle}>
          Choose images (JPEG, PNG, HEIC, …), get AI names, then apply. Photos picks can replace the original; Files
          picks add a renamed copy.
        </Text>

        <View style={styles.row}>
          <Pressable style={styles.primary} onPress={pickFromPhotos} disabled={!!busy}>
            <Text style={styles.primaryText}>Photos</Text>
          </Pressable>
          <Pressable style={styles.secondary} onPress={pickFromFiles} disabled={!!busy}>
            <Text style={styles.secondaryText}>Files</Text>
          </Pressable>
        </View>

        <View style={styles.row}>
          <Pressable style={styles.ghost} onPress={clearAll} disabled={!!busy}>
            <Text style={styles.ghostText}>Clear</Text>
          </Pressable>
        </View>

        <Pressable style={styles.analyzeBtn} onPress={runSuggestions} disabled={!!busy || rows.length === 0}>
          {busy === "analyze" ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryText}>Get suggested names</Text>
          )}
        </Pressable>

        <Text style={styles.status}>{status}</Text>

        <FlatList
          data={rows}
          scrollEnabled={false}
          keyExtractor={(item, index) => `${item.pick.uri}-${index}`}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.origLabel}>Original</Text>
              <Text style={styles.origName} numberOfLines={2}>
                {item.pick.fileName}
              </Text>
              {item.error ? (
                <Text style={styles.err}>{item.error}</Text>
              ) : (
                <>
                  <Text style={styles.suggLabel}>Suggested</Text>
                  <Text style={styles.suggName} numberOfLines={2}>
                    {item.suggestedName ?? "—"}
                  </Text>
                </>
              )}
            </View>
          )}
        />

        <Pressable
          style={[styles.applyBtn, rows.some((r) => r.suggestedName) ? null : styles.applyDisabled]}
          onPress={applyRenames}
          disabled={!!busy || !rows.some((r) => r.suggestedName)}
        >
          {busy === "apply" ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryText}>Apply renames in Photos</Text>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f7f9fb" },
  scroll: { padding: 16, paddingBottom: 40, gap: 12 },
  title: { fontSize: 28, fontWeight: "800", color: "#1a146b" },
  subtitle: { color: "#475467", lineHeight: 20 },
  row: { flexDirection: "row", gap: 10, flexWrap: "wrap" },
  primary: {
    flex: 1,
    minWidth: 140,
    backgroundColor: "#1a146b",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  primaryText: { color: "#fff", fontWeight: "700" },
  secondary: {
    flex: 1,
    minWidth: 140,
    backgroundColor: "#e4e7ec",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  secondaryText: { color: "#1d2939", fontWeight: "600" },
  ghost: { paddingVertical: 8, paddingHorizontal: 12 },
  ghostText: { color: "#667085", fontWeight: "600" },
  analyzeBtn: {
    backgroundColor: "#312e81",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  applyBtn: {
    backgroundColor: "#1a146b",
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 8,
  },
  applyDisabled: { opacity: 0.45 },
  status: { color: "#344054", fontWeight: "500" },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e4e7ec",
  },
  origLabel: { fontSize: 11, fontWeight: "700", color: "#667085", letterSpacing: 0.5 },
  origName: { color: "#101828", fontWeight: "600", marginBottom: 8 },
  suggLabel: { fontSize: 11, fontWeight: "700", color: "#1a146b", letterSpacing: 0.5 },
  suggName: { color: "#1a146b", fontWeight: "700", fontSize: 16 },
  err: { color: "#b42318", marginTop: 4 },
});
