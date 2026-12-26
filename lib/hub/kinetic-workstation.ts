export const deskViewKey = 'dingkang:kinetic-view:v1';
export type DeskView = '2d' | '3d';

export function readDeskView(): DeskView {
  try {
    return localStorage.getItem(deskViewKey) === '2d' ? '2d' : '3d';
  } catch {
    // The site may be embedded with storage disabled.
    return '3d';
  }
}

export function saveDeskView(view: DeskView) {
  try {
    localStorage.setItem(deskViewKey, view);
    return true;
  } catch {
    return false;
  }
}

// The order on the orbit is also the keyboard order. The clock stays fixed.
export const deskTools = [
  {id:'music-box',          name:'八音盒',   action:'编曲打样', color:'#914307'},
  {id:'zhizheng-research',  name:'知证',     action:'对读论文', color:'#03685d'},
  {id:'novel-studio',       name:'小说工坊', action:'写小说',   color:'#3243b5'},
  {id:'xilizhuang-koutou',  name:'行唐漫游', action:'骑车赶集', color:'#386627'},
  {id:'wandeng-evening',    name:'晚灯',     action:'写手账',   color:'#904113'},
  {id:'starfall-creature-isles', name:'星屿营救',action:'连线解谜',color:'#69399c'},
] as const;

export type DeskTool = typeof deskTools[number]['id'];
export const stationStep = Math.PI * 2 / deskTools.length;

export function stationIndex(turn: number) {
  const steps = -Math.round(turn / stationStep);
  return (steps % deskTools.length + deskTools.length) % deskTools.length;
}

export function stationSlot(angle: number) {
  const side = Math.sin(angle), front = Math.cos(angle);
  return {
    x: 4.22 * side * (1 + .34 * front * front),
    y: -2.85 * front * (1 + .27 * side * side) + .23 * side,
    z: 3.5 * front,
    scale: 1 + .085 * front,
  };
}

/** Orthographic, with a little more space below each object for the HTML label. */
export function stationFrame(width:number, height:number) {
  const unit = Math.min(width / 10.85, (height - 19) / 7.98);
  return {unit, cx:width / 2, cy:(height - 19) / 2};
}
