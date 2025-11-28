export interface ImageState {
  file: File | null;
  previewUrl: string | null;
  base64Data: string | null; // Raw base64 without prefix
  mimeType: string;
}

export interface ProcessingState {
  isLoading: boolean;
  error: string | null;
  success: boolean;
  status?: string;
}

export enum AspectRatio {
  SQUARE = "1:1",
  PORTRAIT = "3:4",
  LANDSCAPE = "4:3",
  WIDE = "16:9",
  TALL = "9:16",
  ULTRA_WIDE = "21:9",
  STD_PORTRAIT = "2:3",
  STD_LANDSCAPE = "3:2"
}

export enum ImageSize {
  K1 = "1K",
  K2 = "2K",
  K4 = "4K"
}

export enum VideoAspectRatio {
  LANDSCAPE = "16:9",
  PORTRAIT = "9:16"
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  image?: string;
  groundingMetadata?: any;
}

export interface ChatConfig {
  useSearch: boolean;
  useMaps: boolean;
  useThinking: boolean;
  model: string;
}
