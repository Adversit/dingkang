export type SeaPoint = { x: number; y: number };
export type VoyageView = {
  ship: SeaPoint;
  heading: number;
  docked: boolean;
  held: boolean;
  ports: readonly SeaPoint[];
  reefs: readonly (SeaPoint & { radius: number })[];
  delivered: number;
  time: number;
  reducedMotion: boolean;
};

export type ShortHost = {
  random: () => number;
  chime: (...notes: number[]) => void;
  readonly reducedMotion: boolean;
  drawHarbor?(view: VoyageView, snapshot?: boolean): boolean;
};

export type ShortRound = {
  score: number;
  status: string;
  readonly progress?: number;
  result?: {won: boolean; text: string};
  draw(ctx: CanvasRenderingContext2D, snapshot?: boolean): void;
  tick(dt: number): void;
  pointer(type: 'down' | 'move' | 'up' | 'cancel', x: number, y: number): void;
  key?(key: string): void;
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
