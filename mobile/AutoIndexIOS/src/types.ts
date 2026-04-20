export type Detection = {
  label: string;
  confidence: number;
};

export type AnalyzeResponse = {
  filename: string;
  scene: string | null;
  detections: Detection[];
  suggested_name: string;
};

export type FileMapping = {
  source: string;
  original_name: string;
  new_name: string;
  new_name_with_ext?: string;
  scene: string | null;
  detections: string[];
};

export type PreviewResponse = {
  total: number;
  ready: number;
  skipped: number;
  failed: number;
  upload_mode?: boolean;
  file_mappings: FileMapping[];
};

type ApiSuccess<T> = {
  success: true;
  data: T;
};

type ApiFailure = {
  success: false;
  error: {
    code: string;
    message: string;
  };
};

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;
