import { z } from 'zod';
import type { schedule } from './tide-timeline';

export const grades = {
  natural: {name: '原色', filter: 'saturate(1)', ink: '#ffda8e'},
  gold: {name: '琥珀', filter: 'sepia(.46) saturate(1.65) contrast(1.08)', ink: '#ffbd6e'},
  violet: {name: '极光', filter: 'hue-rotate(26deg) saturate(1.47) contrast(1.05)', ink: '#bdf9f0'},
};
export const durations = [12, 18, 30] as const;
export const reveals = {all: '全程', crest: '鲸跃时', dawn: '日出时'};
export const paths = {
  标准: [0, 0, 0, 0, 0, 0],
  追鲸: [-21, -14, 0, 21, 14, -9],
  环岛: [26, 18, 4, -22, -46, -8],
} as const;
export const maxProjectBytes = 16 * 1024;

export function line(value: string, limit: number) {
  const text = value.replace(/[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069\u2028\u2029]/gu, '');
  return Array.from(text).slice(0, limit).join('');
}
const field = (limit: number) => z.string().refine(value => value === line(value, limit));
const shot = z.object({
  pan: z.number().int().min(-65).max(65),
  light: z.number().int().min(60).max(140),
  note: field(48),
}).strict();
const schema = z.object({
  format: z.literal('dingkang.tide'), version: z.literal(1),
  title: field(18), subtitle: field(36),
  duration: z.union([z.literal(12), z.literal(18), z.literal(30)]),
  reveal: z.enum(['all', 'crest', 'dawn']),
  grade: z.enum(['natural', 'gold', 'violet']),
  shots: z.array(shot).length(6),
}).strict();
export type TideProject = z.infer<typeof schema>;
export type TideShot = TideProject['shots'][number];

export const initialProject: TideProject = {
  format: 'dingkang.tide', version: 1,
  title: '星鲸越塔', subtitle: '', duration: 18, reveal: 'all', grade: 'natural',
  shots: paths.标准.map(pan => ({pan, light: 100, note: ''})),
};
export function applyPath(shots: TideShot[], path: keyof typeof paths) {
  return shots.map((shot, i) => ({...shot, pan: paths[path][i]}));
}
export function readProject(text: string): TideProject {
  if (new TextEncoder().encode(text).length > maxProjectBytes) throw Error('项目文件过大，请选择 16 KB 以内的 JSON。');
  let raw: unknown;
  try { raw = JSON.parse(text); }
  catch { throw Error('无法读取 JSON，请重新选择剧场导出的项目。'); }
  const result = schema.safeParse(raw);
  if (!result.success) throw Error('项目格式、版本或参数有误，原项目已保留。');
  return result.data;
}
const escapeText = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const degree = (n: number) => n === 0 ? '居中' : (n > 0 ? '+' : '') + n + '°';
const seconds = (value: number) => Number(value.toFixed(3)) + 's';

/** A single printable sheet. Visitor strings only enter escaped text nodes. */
export function cueSheet(project: TideProject, sheet: ReturnType<typeof schedule>) {
  const {title, subtitle, grade, duration} = project;
  const hasText = !!(title.trim() || subtitle.trim());
  const extent = seconds(sheet.title.from) + ' – ' + seconds(sheet.title.to);
  const fade = sheet.title.fade ? '，淡入、淡出各 ' + seconds(sheet.title.fade) : '';
  const shots = sheet.rows.map(({name, clock, action, from, to, pan, light, note}) => `
    <tr>
      <td><b>${seconds(from)}</b> – ${seconds(to)}</td>
      <td><b>${name}</b> ${clock}</td><td>${degree(pan)}</td><td>${light}%</td>
      <td>${note.trim() ? escapeText(note) : action}</td>
    </tr>`).join('');
  const path = sheet.rows.map(({from, pan}) => (from / duration * 1000).toFixed(2) + ',' + (48 - pan * .56)).join(' ');
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>潮汐剧场 · 演出单</title>
<style>
*{box-sizing:border-box}body{margin:5% auto;width:90%;max-width:1040px;font:16px/1.55 system-ui,sans-serif;color:#17324c;overflow-wrap:anywhere}
header{border-top:5px solid;padding-top:1em;font-size:18px;font-weight:bold}h1{font-size:2.3em;margin:.4em 0 0;line-height:1.2}h2{font-size:1.05em;margin:1.5em 0 .35em}
p{margin:.55em 0}section{overflow-x:auto}table{width:100%;border-collapse:collapse;text-align:left}th,td{padding:.8em .55em;border-bottom:1px solid #a2b6c2;vertical-align:top}
th{color:#005b6a;border-bottom:2px solid}td:not(:last-child),th{white-space:nowrap}td:last-child{min-width:12em}
tr{break-inside:avoid}svg{width:100%;display:block}small,footer{font-size:14px;color:#365064}footer{border-top:1px solid;padding-top:.75em;margin-top:1em}
@page{size:A4 landscape;margin:14mm}@media print{body{margin:0;width:100%;max-width:none;font-size:13px}th,td{padding:.45em}h2{margin-top:.75em}small,footer{font-size:12px}section{overflow:visible}svg{height:58px}}
</style></head><body>
<header>潮汐剧场　／　开场演出单　·　${duration} 秒　·　16:9　·　${grades[grade].name}</header>
<h1>${escapeText(title.trim() || '星鲸越塔 · 无主标题')}</h1>
${subtitle.trim() ? '<p>' + escapeText(subtitle) + '</p>' : ''}
<p>${hasText ? '片名图层　' + extent + fade : '纯画面，无片名图层'}。放映默认静音，演出前确认配乐。</p>
<section><table>
<thead><tr><th>片中起止</th><th>画面与岛上时间</th><th>镜头偏转</th><th>亮度</th><th>场记 / 执行提示</th></tr></thead>
<tbody>${shots}</tbody></table></section>
<h2>镜头偏转示意 · 左至右为全片时间，上正下负</h2>
<svg viewBox="0 0 1000 96" role="img" aria-label="镜头角度随片中时间的变化">
<path d="M0 48H1000" stroke="#798c9a" stroke-dasharray="5 5"/>
<polyline points="${path} 1000,${48 - sheet.rows[0].pan * .56}" stroke="#007886" stroke-width="3" fill="none"/>
${sheet.rows.map(({from, pan}) => '<circle cx="' + from / duration * 1000 + '" cy="' + (48 - pan * .56) + '" r="5" fill="#a25414"/>').join('')}
</svg>
<small>各点间平滑过渡，片尾回到启幕镜位。时刻按秒计，精度至毫秒。场记为人工执行提示。</small>
<footer>排练时进入「游戏与 Demo → 潮汐剧场 → 打开项目」，载入配套 JSON。实时镜位需要支持 WebGL 的浏览器。标准 MP4 与 GIF 为原版 18 秒镜头，不含本次编排。</footer>
</body></html>`;
}
