export type ShortHost = {
  random: () => number;
  chime: (...notes: number[]) => void;
  readonly reducedMotion: boolean;
};

export type ShortRound = {
  score: number;
  status: string;
  result?: {won: boolean; text: string};
  draw(ctx: CanvasRenderingContext2D): void;
  tick(dt: number): void;
  pointer(type: 'down' | 'move' | 'up' | 'cancel', x: number, y: number): void;
  key?(key: string): void;
};

export type ShortDefinition = {
  title: string;
  instruction: string;
  accent: string;
  background: string;
  melody: number[];
  bpm: number;
  create(host: ShortHost): ShortRound;
};
