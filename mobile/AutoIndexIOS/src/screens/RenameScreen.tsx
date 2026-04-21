import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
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

function BrandMark() {
  return (
    <View style={styles.brandLogoFrame}>
      <Image source={require("../../assets/logo.png")} style={styles.brandLogo} resizeMode="contain" />
    </View>
  );
}

function FileDrawerIcon() {
  return (
    <View style={styles.drawerWrap}>
      <View style={styles.drawerTop} />
      <View style={styles.drawerBody}>
        <View style={styles.drawerPaper} />
      </View>
    </View>
  );
}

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
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);

  const totalCount = rows.length;
  const readyCount = rows.filter((r) => r.suggestedName && !r.error).length;
  const errorCount = rows.filter((r) => !!r.error).length;
  const successRate = totalCount > 0 ? Math.round((readyCount / totalCount) * 1000) / 10 : 0;

  const clearAll = useCallback(() => {
    setRows([]);
    setPreviewIndex(null);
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
    setStatus("Analyzing...");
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
          setStatus("Applying...");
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
            setPreviewIndex(null);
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
        <View style={styles.bgOrbOne} />
        <View style={styles.bgOrbTwo} />

        <View style={styles.topBarCard}>
          <View style={styles.topBarLeft}>
            <BrandMark />
            <View>
              <Text style={styles.title}>AutoIndex AI</Text>
              <Text style={styles.subtitle}>Smart file names from one clean workflow.</Text>
            </View>
          </View>
          <View style={styles.aiBadge}>
            <Text style={styles.aiBadgeText}>AI</Text>
          </View>
        </View>

        <View style={styles.heroCard}>
          <View style={styles.heroIconWrap}>
            <FileDrawerIcon />
          </View>
          <Text style={styles.heroTitle}>Add files to rename</Text>
          <Text style={styles.heroSubtitle}>Pick from Photos or Files, then let AutoIndex AI suggest names.</Text>

          <View style={styles.actionRow}>
            <Pressable style={styles.primary} onPress={pickFromPhotos} disabled={!!busy}>
              <Text style={styles.primaryText}>Pick Photos</Text>
            </Pressable>
            <Pressable style={styles.secondary} onPress={pickFromFiles} disabled={!!busy}>
              <Text style={styles.secondaryText}>Pick Files</Text>
            </Pressable>
          </View>

          <Pressable style={styles.ghost} onPress={clearAll} disabled={!!busy}>
            <Text style={styles.ghostText}>Clear Selection</Text>
          </Pressable>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Selected</Text>
            <Text style={styles.statValue}>{totalCount}</Text>
            <Text style={styles.statHint}>{readyCount} ready</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>AI success</Text>
            <Text style={styles.statValueAlt}>{successRate}%</Text>
            <Text style={styles.statHint}>{errorCount} errors</Text>
          </View>
        </View>

        <Pressable style={styles.analyzeBtn} onPress={runSuggestions} disabled={!!busy || rows.length === 0}>
          {busy === "analyze" ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryText}>Get AI Suggestions</Text>
          )}
        </Pressable>

        <Text style={styles.status}>Status: {status}</Text>

        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>Ready to Rename</Text>
          <Text style={styles.sectionMeta}>{readyCount}/{totalCount}</Text>
        </View>
        <Text style={styles.previewHint}>Tap a suggested name to preview its image.</Text>

        <View style={styles.listWrap}>
          {rows.map((item, index) => {
            const rowStateLabel = item.error ? "Error" : item.suggestedName ? "Ready" : "Pending";
            const rowStateStyle = item.error ? styles.badgeError : item.suggestedName ? styles.badgeReady : styles.badgePending;
            const rowStateTextStyle = item.error
              ? styles.badgeErrorText
              : item.suggestedName
                ? styles.badgeReadyText
                : styles.badgePendingText;

            return (
              <View style={styles.card} key={`${item.pick.uri}-${index}`}>
                <View style={styles.cardBlade} />
                <View style={styles.cardIconArea}>
                  <FileDrawerIcon />
                </View>
                <View style={styles.cardContent}>
                  <Text style={styles.origLabel} numberOfLines={1}>
                    {item.pick.fileName}
                  </Text>
                  {item.error ? (
                    <Text style={styles.err} numberOfLines={2}>
                      {item.error}
                    </Text>
                  ) : (
                    <>
                      <Text style={styles.previewLabel}>Will save as</Text>
                      {item.suggestedName ? (
                        <Pressable
                          onPress={() => setPreviewIndex(index)}
                          accessibilityRole="button"
                          accessibilityLabel={`Preview image for ${item.suggestedName}`}
                        >
                          <Text style={styles.suggName} numberOfLines={2}>
                            {item.suggestedName}
                          </Text>
                        </Pressable>
                      ) : (
                        <Text style={styles.suggName} numberOfLines={2}>
                          Waiting for suggestion
                        </Text>
                      )}
                    </>
                  )}
                </View>
                <View style={[styles.stateBadge, rowStateStyle]}>
                  <Text style={[styles.stateBadgeText, rowStateTextStyle]}>{rowStateLabel}</Text>
                </View>
              </View>
            );
          })}
          {rows.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No files selected yet</Text>
              <Text style={styles.emptyText}>Add files above, then run AI suggestions.</Text>
            </View>
          ) : null}
        </View>

        <Pressable
          style={[styles.applyBtn, rows.some((r) => r.suggestedName) ? null : styles.applyDisabled]}
          onPress={applyRenames}
          disabled={!!busy || !rows.some((r) => r.suggestedName)}
        >
          {busy === "apply" ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryText}>Apply Renames in Photos</Text>
          )}
        </Pressable>

        <Modal
          visible={previewIndex !== null}
          transparent
          animationType="fade"
          onRequestClose={() => setPreviewIndex(null)}
        >
          <View style={styles.previewBackdrop}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setPreviewIndex(null)} />
            <View style={styles.previewCard}>
              <Text style={styles.previewTitle} numberOfLines={2}>
                {previewIndex !== null && rows[previewIndex]?.suggestedName
                  ? rows[previewIndex].suggestedName
                  : "Image preview"}
              </Text>
              {previewIndex !== null && rows[previewIndex] ? (
                <Image source={{ uri: rows[previewIndex].pick.uri }} style={styles.previewImage} resizeMode="contain" />
              ) : null}
              <Pressable style={styles.previewCloseBtn} onPress={() => setPreviewIndex(null)}>
                <Text style={styles.previewCloseText}>Close</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f7f9fb" },
  scroll: { paddingHorizontal: 16, paddingBottom: 36, gap: 14 },
  bgOrbOne: {
    position: "absolute",
    width: 240,
    height: 240,
    borderRadius: 999,
    backgroundColor: "#e5f6f3",
    top: -90,
    right: -80,
  },
  bgOrbTwo: {
    position: "absolute",
    width: 180,
    height: 180,
    borderRadius: 999,
    backgroundColor: "#e8e5ff",
    top: 130,
    left: -80,
  },
  topBarCard: {
    marginTop: 8,
    backgroundColor: "#ffffffdd",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#e4e7ec",
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  topBarLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1, paddingRight: 12 },
  brandLogoFrame: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e4e7ec",
    justifyContent: "center",
    alignItems: "center",
    padding: 5,
  },
  brandLogo: { width: "100%", height: "100%" },
  title: { fontSize: 20, fontWeight: "800", color: "#0b0738" },
  subtitle: { color: "#475467", lineHeight: 18, fontSize: 13 },
  aiBadge: {
    minWidth: 36,
    height: 30,
    borderRadius: 10,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1e1b4b",
  },
  aiBadgeText: { color: "#ffffff", fontSize: 12, fontWeight: "800", letterSpacing: 0.4 },
  heroCard: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#dce1e7",
    padding: 16,
    gap: 12,
    shadowColor: "#070235",
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  heroIconWrap: {
    width: 58,
    height: 58,
    borderRadius: 16,
    backgroundColor: "#e5f7f4",
    alignItems: "center",
    justifyContent: "center",
  },
  heroTitle: { fontSize: 20, fontWeight: "800", color: "#0b0738" },
  heroSubtitle: { color: "#4b5565", lineHeight: 20 },
  actionRow: { flexDirection: "row", gap: 10 },
  primary: {
    flex: 1,
    minWidth: 120,
    backgroundColor: "#070235",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  primaryText: { color: "#fff", fontWeight: "700" },
  secondary: {
    flex: 1,
    minWidth: 120,
    backgroundColor: "#e7ecf1",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  secondaryText: { color: "#1d2939", fontWeight: "700" },
  ghost: {
    paddingVertical: 10,
    alignSelf: "flex-start",
  },
  ghostText: { color: "#667085", fontWeight: "700" },
  statsRow: { flexDirection: "row", gap: 10 },
  statCard: {
    flex: 1,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e4e7ec",
    padding: 14,
    minHeight: 102,
    justifyContent: "space-between",
  },
  statLabel: { fontSize: 11, letterSpacing: 0.6, textTransform: "uppercase", color: "#667085", fontWeight: "700" },
  statValue: { fontSize: 30, fontWeight: "900", color: "#1e1b4b" },
  statValueAlt: { fontSize: 30, fontWeight: "900", color: "#006a61" },
  statHint: { color: "#667085", fontWeight: "600" },
  analyzeBtn: {
    backgroundColor: "#1e1b4b",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  applyBtn: {
    backgroundColor: "#070235",
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 12,
  },
  applyDisabled: { opacity: 0.45 },
  status: {
    color: "#344054",
    fontWeight: "600",
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e4e7ec",
    borderRadius: 12,
    padding: 12,
  },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { fontSize: 21, fontWeight: "900", color: "#0b0738" },
  sectionMeta: { color: "#006a61", fontWeight: "800" },
  previewHint: { color: "#667085", fontWeight: "600", marginTop: -2 },
  listWrap: { gap: 10 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 12,
    paddingLeft: 14,
    borderWidth: 1,
    borderColor: "#e4e7ec",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    position: "relative",
  },
  cardBlade: {
    position: "absolute",
    left: 0,
    top: 10,
    bottom: 10,
    width: 4,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
    backgroundColor: "#006a61",
  },
  cardIconArea: {
    width: 46,
    height: 46,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ecf7f5",
  },
  cardContent: { flex: 1, gap: 4 },
  origLabel: { fontSize: 11, fontWeight: "700", color: "#667085", letterSpacing: 0.4 },
  previewLabel: { fontSize: 11, fontWeight: "700", color: "#006a61", letterSpacing: 0.4 },
  suggName: { color: "#1a146b", fontWeight: "800", fontSize: 14 },
  err: { color: "#b42318", fontWeight: "700" },
  stateBadge: {
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderWidth: 1,
  },
  badgeReady: {
    backgroundColor: "#dcfce7",
    borderColor: "#bbf7d0",
  },
  badgePending: {
    backgroundColor: "#f2f4f7",
    borderColor: "#e4e7ec",
  },
  badgeError: {
    backgroundColor: "#fee4e2",
    borderColor: "#fecdca",
  },
  stateBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  badgeReadyText: { color: "#166534" },
  badgePendingText: { color: "#475467" },
  badgeErrorText: { color: "#b42318" },
  emptyCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#dce1e7",
    borderStyle: "dashed",
    padding: 16,
    backgroundColor: "#ffffffaa",
  },
  emptyTitle: { fontWeight: "800", color: "#1f2937", marginBottom: 2 },
  emptyText: { color: "#667085" },
  previewBackdrop: {
    flex: 1,
    backgroundColor: "rgba(7, 2, 53, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 18,
  },
  previewCard: {
    width: "100%",
    maxWidth: 440,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e4e7ec",
    gap: 10,
  },
  previewTitle: {
    color: "#0b0738",
    fontWeight: "800",
    fontSize: 15,
  },
  previewImage: {
    width: "100%",
    height: 320,
    backgroundColor: "#f5f7fa",
    borderRadius: 12,
  },
  previewCloseBtn: {
    alignSelf: "flex-end",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: "#070235",
  },
  previewCloseText: {
    color: "#ffffff",
    fontWeight: "700",
  },
  drawerWrap: {
    width: 22,
    height: 18,
    position: "relative",
  },
  drawerTop: {
    position: "absolute",
    width: 11,
    height: 5,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    left: 0,
    top: 0,
    backgroundColor: "#97e7dc",
  },
  drawerBody: {
    position: "absolute",
    width: 22,
    height: 14,
    borderRadius: 4,
    left: 0,
    bottom: 0,
    backgroundColor: "#006a61",
    justifyContent: "center",
    alignItems: "center",
  },
  drawerPaper: {
    width: 9,
    height: 7,
    borderRadius: 2,
    backgroundColor: "#e7f5f3",
  },
});
