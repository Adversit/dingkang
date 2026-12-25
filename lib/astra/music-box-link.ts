import {encodeLens, presets, readLens, type Lens} from './instrument';

export function musicBoxPath(lens: Lens) {
  return '/?space=play&demo=music-box&lens=' + encodeLens(lens);
}

export function readMusicBox(params: URLSearchParams) {
  const values = params.getAll('lens');
  const lens = !values.length ? presets[0] : values.length === 1 ? readLens(values[0]) : null;
  return {lens: lens ?? presets[0], issue: !lens};
}
