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
