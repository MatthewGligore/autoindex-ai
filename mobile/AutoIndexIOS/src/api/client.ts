import { AnalyzeResponse, ApiResponse, PreviewResponse } from "../types";

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:10034";

async function parseResponse<T>(response: Response): Promise<T> {
  const payload = (await response.json()) as ApiResponse<T>;
  if (!response.ok || !payload.success) {
    const message = "error" in payload ? payload.error.message : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return payload.data;
}

export async function analyzeUpload(fileUri: string, fileName: string): Promise<AnalyzeResponse> {
  const formData = new FormData();
  formData.append("file", {
    uri: fileUri,
    name: fileName,
    type: "image/jpeg",
  } as any);

  const response = await fetch(`${API_BASE_URL}/api/v1/analyze-upload`, {
    method: "POST",
    body: formData,
  });
  return parseResponse<AnalyzeResponse>(response);
}

export async function previewUploads(files: { uri: string; name: string; mimeType?: string }[]) {
  const formData = new FormData();
  for (const file of files) {
    formData.append("files", {
      uri: file.uri,
      name: file.name,
      type: file.mimeType || "image/jpeg",
    } as any);
  }

  const response = await fetch(`${API_BASE_URL}/api/v1/organize/preview-upload`, {
    method: "POST",
    body: formData,
  });
  return parseResponse<PreviewResponse>(response);
}

export async function applyRenames(fileMappings: unknown[]) {
  const response = await fetch(`${API_BASE_URL}/api/v1/organize/apply`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ file_mappings: fileMappings }),
  });
  return parseResponse<{ successful: number; failed: number }>(response);
}
