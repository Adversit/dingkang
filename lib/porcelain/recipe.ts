import { encodeLens, presets, readLens, type Lens } from '../astra/instrument';
import type { Shape } from './vessel';

export const shapes = ['plum', 'pear', 'bowl'] as const;
export const shapeNames = { plum: '梅瓶', pear: '玉壶春', bowl: '花口钵' };
export const glazes = ['midnight', 'snow', 'jade'] as const;
export type Glaze = typeof glazes[number];
export const glazeNames = { midnight: '霁蓝描金', snow: '青花白瓷', jade: '青釉流霞' };
export const pitches = ['宫', '商', '角', '徵', '羽', '高宫', '高商', '高角'];
export type Recipe = { shape: Shape; glaze: Glaze; lens: Lens };

function has<T extends string>(options: readonly T[], input: string | null): input is T {
  return options.some(k => k === input);
}

export function readRecipe(q: URLSearchParams): { recipe: Recipe; issue: boolean } {
  const shape = q.get('shape');
  const glaze = q.get('glaze');
  const value = q.get('lens');
  const lens = value === null ? presets[0] : readLens(value);
  const issue = (shape !== null && !has(shapes, shape))
    || (glaze !== null && !has(glazes, glaze)) || !lens
    || ['lens', 'glaze', 'shape'].some(k => q.getAll(k).length > 1);
  if (issue) return {recipe: {shape: 'plum', glaze: 'midnight', lens: presets[0]}, issue: true};
  return {recipe: {shape: shape ?? 'plum', glaze: glaze ?? 'midnight', lens}, issue: false};
}

export function porcelainPath({shape, glaze, lens}: Recipe) {
  return '/?space=play&demo=porcelain&' + new URLSearchParams({lens: encodeLens(lens), shape, glaze});
}

export function tune(recipe: Recipe, beat: number, pitch: number): Recipe {
  const notes = recipe.lens.notes;
  if (notes[beat] === pitch) return recipe;
  return {...recipe, lens: {...recipe.lens, notes: notes.map((n, i) => i === beat ? pitch : n)}};
}

export function nextTune({lens, ...rest}: Recipe): Recipe {
  const index = presets.findIndex(p => p.notes.every((n, i) => n === lens.notes[i]));
  return {...rest, lens: presets[(index + 1) % presets.length]};
}
