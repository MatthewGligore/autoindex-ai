import * as FileSystem from "expo-file-system/legacy";
import * as MediaLibrary from "expo-media-library";

export type RenamePair = {
  localUri: string;
  assetId: string | null;
  targetFileName: string;
};

function safeFileName(name: string): string {
  return name.trim().replace(/[/\\?%*:|"<>]/g, "_");
}

/**
 * Saves a copy with the new filename into Photos, then deletes the original asset when `assetId` is known (Photos picker).
 * Files picked from the Files app have no `assetId`; a renamed copy is added to the library only.
 */
export async function applyRenamesInPhotoLibrary(
  pairs: RenamePair[]
): Promise<{ created: number; deleted: number; errors: string[] }> {
  const { status } = await MediaLibrary.requestPermissionsAsync(false);
  if (status !== "granted") {
    throw new Error("Allow Photos access to save renamed images and remove originals.");
  }

  let created = 0;
  let deleted = 0;
  const errors: string[] = [];

  const cacheBase = FileSystem.cacheDirectory;
  if (!cacheBase) {
    throw new Error("App cache directory is not available.");
  }

  for (let i = 0; i < pairs.length; i++) {
    const { localUri, assetId, targetFileName } = pairs[i];
    const name = safeFileName(targetFileName);
    if (!name.includes(".")) {
      errors.push(`${name}: filename needs an extension`);
      continue;
    }

    let fromUri = localUri;
    if (assetId) {
      try {
        const info = await MediaLibrary.getAssetInfoAsync(assetId);
        if (info.localUri) {
          fromUri = info.localUri;
        }
      } catch {
        // fall back to picker URI
      }
    }

    const tempDir = `${cacheBase}autoindex_${Date.now()}_${i}/`;
    const dest = `${tempDir}${name}`;

    try {
      await FileSystem.makeDirectoryAsync(tempDir, { intermediates: true });
      await FileSystem.copyAsync({ from: fromUri, to: dest });
      await MediaLibrary.createAssetAsync(dest);
      created++;
      await FileSystem.deleteAsync(dest, { idempotent: true });
      await FileSystem.deleteAsync(tempDir, { idempotent: true });

      if (assetId) {
        try {
          await MediaLibrary.deleteAssetsAsync(assetId);
          deleted++;
        } catch (err) {
          errors.push(
            `Saved "${name}" but could not remove the original: ${err instanceof Error ? err.message : String(err)}`
          );
        }
      }
    } catch (err) {
      errors.push(`${name}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return { created, deleted, errors };
}
