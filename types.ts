export interface MarkerImage {
  id: number;
  markerId: number;
  uri: string;
  createdAt: string;
}

export interface MarkerData {
  id: number;
  coordinate: {
    latitude: number;
    longitude: number;
  };
  title: string;
  createdAt: string;
  imageCount: number;
}

export interface MarkerParams extends Record<string, string | string[]> {
  id: string;
}
