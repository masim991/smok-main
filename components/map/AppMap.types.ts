export type Point = { latitude: number; longitude: number };
export type Region = Point & { latitudeDelta: number; longitudeDelta: number };

export type AppMapHandle = {
  animateToRegion: (region: Region, duration: number) => void;
  /** The middle of the map right now, also while it is still moving. Undefined until the map is there. */
  getCenter: () => Promise<Point | undefined>;
};

export type AppMapProps = {
  initialRegion: Region;
  onRegionChange?: (region: Region) => void;
  onPress?: (point: Point) => void;
  onLongPress?: (point: Point) => void;
  zones?: { id: string; point: Point; title: string; lines: string[] }[];
  myLocation?: Point | null;
  /** A pin the user can drag. */
  picked?: { point: Point; color: string; title?: string; onMove: (point: Point) => void } | null;
  circle?: { center: Point; radius: number; color: string } | null;
};
