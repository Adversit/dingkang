export type SeaPoint = { x: number; y: number };
export type VoyageView = {
  ship: SeaPoint;
  heading: number;
  docked: boolean;
  held: boolean;
  ports: readonly SeaPoint[];
  reefs: readonly (SeaPoint & { radius: number })[];
  delivered: number;
  buoys: readonly (SeaPoint & { lit: boolean })[];
  time: number;
  reducedMotion: boolean;
};

// total counts everyone rescued in the move, including the companion group.
export type RescueTurn = { kind: number; total: number; loop: boolean; companion?: {kind: number; total: number} };
export type RescueResident = SeaPoint & { name: string; count: number; remaining: number };
export type RescueHome = {
  readonly rival?: number;
  readonly residents: readonly RescueResident[];
  readonly turns: readonly RescueTurn[];
  readonly assisted: boolean;
  readonly ring: readonly number[];
  readonly visiting: number;
  readonly name: string;
  readonly message: string;
};

export type IslandView = {
  home: RescueHome;
  time: number;
  visitTime: number;
  snapshot: boolean;
  portrait: (kind: number, x: number, y: number, width: number) => void;
};

export type ShortHost = {
  random: () => number;
  readonly voyage?: number;
  signal?(notes: readonly number[]): void;
  voyageSong?(notes: readonly number[], beat: number): void;
  chime: (...notes: number[]) => void;
  readonly reducedMotion: boolean;
  drawIsland?(ctx: CanvasRenderingContext2D, view: IslandView): void;
  drawHarbor?(view: VoyageView, snapshot?: boolean): boolean;
};

export type ShortRound = {
  score: number;
  status: string;
  readonly instruction?: string;
  readonly home?: RescueHome;
  voyageReplay?: {readonly active: boolean; play(): void; finish(): void};
  readonly progress?: number;
  result?: {won: boolean; text: string; nextVoyage?: {index: number; name: string}};
  draw(ctx: CanvasRenderingContext2D, snapshot?: boolean): void;
  tick(dt: number): void;
  pointer(type: 'down' | 'move' | 'up' | 'cancel', x: number, y: number): void;
  key?(key: string): void;
  rematch?(): ShortRound;
};

export type ShortDefinition = {
  title: string;
  instruction: string;
  accent: string;
  background: string;
  arrangement?: 'coast' | 'grove';
  melody: number[];
  bpm: number;
  create(host: ShortHost): ShortRound;
};
