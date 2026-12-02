export interface MarkerImage {
  id: string;
  uri: string;
  createdAt: number;
}

export interface MarkerData {
  id: string;
  coordinate: {
    latitude: number;
    longitude: number;
  };
  title: string;
  createdAt: number;
  images: MarkerImage[];
}

export interface MarkerParams extends Record<string, string | string[]> {
  id: string;
}
