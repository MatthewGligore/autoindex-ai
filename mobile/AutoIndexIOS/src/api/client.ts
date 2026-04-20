import { AnalyzeResponse, ApiResponse } from "../types";

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:10034";

async function parseResponse<T>(response: Response): Promise<T> {
  const payload = (await response.json()) as ApiResponse<T>;
  if (!response.ok || !payload.success) {
    const message = "error" in payload ? payload.error.message : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return payload.data;
}

export async function analyzeUpload(
  fileUri: string,
  fileName: string,
  mimeType: string = "image/jpeg"
): Promise<AnalyzeResponse> {
  const formData = new FormData();
  formData.append("file", {
    uri: fileUri,
    name: fileName,
    type: mimeType,
  } as any);

  const response = await fetch(`${API_BASE_URL}/api/v1/analyze-upload`, {
    method: "POST",
    body: formData,
  });
  return parseResponse<AnalyzeResponse>(response);
}
