export const N = 1, E = 2, S = 4, W = 8;
const directions = [N, E, S, W];

export type Cell = {mask: number; fixed?: boolean; lamp?: boolean; pair?: number; whale?: number};
export type Level = {
  id: string;
  name: string;
  size: number;
  sourceRow: number;
  targetRow: number;
  cells: Cell[];
  par: number;
  lesson?: string;
};

function turn(mask: number, count: number) {
  return ((mask << count) | (mask >> (4 - count))) & 15;
}

function period(mask: number) {
  if (mask === 0 || mask === 15) return 1;
  return mask === (N | S) || mask === (E | W) ? 2 : 4;
}

function choices(cells: Cell[], i: number) {
  const {fixed, mask, pair} = cells[i];
  if (fixed) return 1;
  return pair === undefined ? period(mask) : Math.max(period(mask), period(cells[pair].mask));
}

function adjacent(i: number, direction: number, size: number) {
  if (direction === N) return i >= size ? i - size : -1;
  if (direction === S) return i + size < size * size ? i + size : -1;
  if (direction === E) return i % size < size - 1 ? i + 1 : -1;
  return i % size ? i - 1 : -1;
}

export function initialBoard(level: Level): number[] {
  return level.cells.map(cell => cell.mask);
}

/** Individual masks and the relative phase of both shell islands must be reachable. */
export function validBoard(level: Level, board: unknown): board is number[] {
  if (!Array.isArray(board) || board.length !== level.cells.length) return false;
  return level.cells.every(({mask, pair}, i) => {
    const count = choices(level.cells, i);
    for (let k = 0; k < count; k++) {
      if (turn(mask, k) !== board[i]) continue;
      if (pair === undefined || turn(level.cells[pair].mask, k) === board[pair]) return true;
    }
    return false;
  });
}

export function rotate(level: Level, board: number[], index: number): number[] {
  if (!Number.isInteger(index) || !level.cells[index] || choices(level.cells, index) === 1) return board;
  const result = board.slice();
  result[index] = turn(board[index], 1);
  const {pair} = level.cells[index];
  if (pair !== undefined) result[pair] = turn(board[pair], 1);
  return result;
}

export function trace(level: Level, board: readonly number[]) {
  const {size, cells} = level;
  const source = level.sourceRow * size;
  const destination = level.targetRow * size + size - 1;
  const lit = Array<boolean>(cells.length).fill(false);
  const distance = Array<number>(cells.length).fill(-1);
  const queue: number[] = [];
  if (board[source] & W) {
    lit[source] = true;
    distance[source] = 0;
    queue.push(source);
  }
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const i = queue[cursor];
    const whale=cells[i].whale;
    if(whale!==undefined&&!lit[whale]) {
      lit[whale]=true;
      distance[whale]=distance[i]+1;
      queue.push(whale);
    }
    for (const direction of directions) {
      if (!(board[i] & direction)) continue;
      const next = adjacent(i, direction, size);
      if (next < 0 || lit[next] || !(board[next] & turn(direction, 2))) continue;
      lit[next] = true;
      distance[next] = distance[i] + 1;
      queue.push(next);
    }
  }
  let lamps = 0, total = 0;
  for (let i = 0; i < cells.length; i++) {
    if (!cells[i].lamp) continue;
    total++;
    if (lit[i]) lamps++;
  }
  const target = lit[destination] && Boolean(board[destination] & E);
  return {lit, distance, target, lamps, total, won: target && lamps === total};
}

/**
 * Grow a tree from the inlet to the lighthouse, then attach each missing lamp
 * by a simple path from the tree. Every winning network contains such a tree.
 * Unused islands cost nothing. A paired island's orientation is assigned when
 * the first shell enters the tree, so a linked turn is always charged once.
 */
function solve(level: Level, board: readonly number[]) {
  const {size, cells} = level;
  const target = level.targetRow * size + size - 1;
  const goals = [target];
  cells.forEach((cell, i) => { if (cell.lamp && i !== target) goals.push(i); });
  const masks = new Uint8Array(cells.length);
  const counts = cells.map((_, i) => choices(cells, i));
  let tree = 0, best = Infinity, first: number | null = null;

  function extend(i: number, goal: number, cost: number, move: number | null) {
    const whale=cells[i].whale;
    // The remote whale receives the light from the air, not a compass edge.
    if(whale!==undefined&&!(tree & (1<<whale)))visit(whale,0,goal,cost,move);
    for (const direction of directions) {
      if (!(masks[i] & direction)) continue;
      const next = adjacent(i, direction, size);
      if (next < 0 || (tree & (1 << next))) continue;
      visit(next, turn(direction, 2), goal, cost, move);
    }
  }

  function visit(i: number, entry: number, goal: number, cost: number, move: number | null) {
    const locked = masks[i], pair = cells[i].pair;
    const count = locked ? 1 : counts[i];
    for (let k = 0; k < count && cost + k < best; k++) {
      const mask = locked || turn(board[i], k);
      if ((entry && !(mask & entry)) || (i === target && !(mask & E))) continue;
      if (!locked) {
        masks[i] = mask;
        if (pair !== undefined) masks[pair] = turn(board[pair], k);
      }
      tree |= 1 << i;
      const nextMove = move ?? (k ? i : null);
      if (i !== goal) {
        extend(i, goal, cost + k, nextMove);
      } else {
        const missing = goals.find(index => !(tree & (1 << index)));
        if (missing === undefined) {
          best = cost + k;
          first = nextMove;
        } else {
          for (let j = 0; j < cells.length && cost + k < best; j++) {
            if (tree & (1 << j)) extend(j, missing, cost + k, nextMove);
          }
        }
      }
      tree &= ~(1 << i);
      if (!locked) {
        masks[i] = 0;
        if (pair !== undefined) masks[pair] = 0;
      }
    }
  }

  visit(level.sourceRow * size, W, target, 0, null);
  return {moves: best, first};
}

export function hint(level: Level, board: readonly number[]): number | null {
  return solve(level, board).first;
}

export function stars(level: Level, moves: number): 1 | 2 | 3 {
  if (moves <= level.par) return 3;
  return moves <= level.par + Math.max(2, Math.ceil(level.par * 0.35)) ? 2 : 1;
}

type Blueprint = {
  name: string;
  map: string;
  from: number;
  to: number;
  lamps: number[];
  locks?: number[];
  pair?: [number, number];
  turns: string;
  lesson?: string;
};

// Hand-drawn solved coastlines. Each digit backs its island up by that many turns.
const charts: Blueprint[] = [
  // Chapter 1
  {name: '初潮', map: '.../───/...', from: 1, to: 1, lamps: [4], turns: '000010000', lesson: '点中间的小岛，让水道横过来。'},
  {name: '弯月', map: '.┌─/─┘./...', from: 1, to: 0, lamps: [1], turns: '010010000', lesson: '每点一次，小岛顺时针转 90°。'},
  {name: '逐浪', map: '┐../└┐./.└─', from: 0, to: 2, lamps: [4], turns: '100010010', lesson: '左岸来光，右岸的灯塔也要点亮。'},
  {name: '沿岸', map: '┌─┐/│.└/┘..', from: 2, to: 1, lamps: [0], turns: '002101000'},
  {name: '渔火', map: '.│./─┴─/...', from: 1, to: 1, lamps: [1], turns: '010011000', lesson: '三岔口能分流，别漏掉支路上的灯岛。'},
  {name: '双帆', map: '.┐┌/.││/─┴┘', from: 2, to: 0, lamps: [1, 5], turns: '012010010'},
  {name: '礁石', map: '┐.┌/└┬┘/.└.', from: 0, to: 0, lamps: [3, 7], locks: [4], turns: '001101020', lesson: '锚定的小岛转不动，顺着它的水道接。'},
  {name: '四方风', map: '┌┐./─┼─/.└┘', from: 1, to: 1, lamps: [1, 7], turns: '020101010', lesson: '十字水道向四面传光。'},
  {name: '回湾', map: '─┬┐/┌┘│/└──', from: 0, to: 2, lamps: [2, 3], locks: [3], turns: '012010110'},
  {name: '满潮', map: '┌┬─/└┤┤/─┴┘', from: 2, to: 0, lamps: [0, 3, 8], locks: [4], turns: '231202010'},

  // Chapter 2
  {name: '出海', map: '..┌─/.┌┴┐/─┘../....', from: 2, to: 0, lamps: [5, 7], locks: [6], turns: '0010010112000000', lesson: '有些出口可以空着，点亮灯岛和灯塔就行。'},
  {name: '溪口', map: '└┐../─┴┐│/.└├┘/..└─', from: 1, to: 3, lamps: [0, 11], turns: '2100011000000011'},
  {name: '沙洲', map: '┌┬─┐/││.│/│└┘└/┘.┐┴', from: 3, to: 2, lamps: [4, 9], locks: [7], turns: '2102010010010000'},
  {name: '红树林', map: '─┐┌./┌┤│./.├┴─/.└┘│', from: 0, to: 2, lamps: [4, 14, 2], locks: [9, 11], turns: '0230311000300111'},
  {name: '星涡', map: '─┌──/┐└┐┴/│.├┐/└─┘│', from: 1, to: 0, lamps: [13, 11, 5], locks: [10], turns: '0010212010011010'},
  {name: '鹭影', map: '┌┐┌┐/│││┴/─┼┼─/.└└┘', from: 2, to: 2, lamps: [0, 13, 15, 3], turns: '0211011010000210', lesson: '从灯岛往回看，哪条支路能把光引来？'},
  {name: '退潮', map: '┌─┐─/└┐├┘/┬││┌/─┘└─', from: 3, to: 3, lamps: [0, 7, 10], locks: [5, 10], turns: '1020101101001210'},
  {name: '白帆湾', map: '.└┌─/─┬┤│/┌┘│┐/└┘└┘', from: 1, to: 0, lamps: [8, 13, 15], locks: [9], turns: '0010122020101110'},
  {name: '回声桥', map: '┐┌┐│/││┌┐/└┴┤│/└─┘└', from: 0, to: 3, lamps: [1, 2, 12, 15], locks: [8, 7], turns: '2210111001111010'},
  {name: '千帆渡', map: '┌─┐┘/├┐├┬/┘├┘│/│└─┘', from: 2, to: 1, lamps: [0, 10, 13, 15], locks: [5, 9], turns: '2132201210310311'},

  // Chapter 3
  {name: '贝壳之约', map: '..┌../.┌┴┐./─┘.└─/...../.....', from: 2, to: 2, lamps: [2, 7], locks: [6, 8], pair: [11, 13], turns: '0010000100010010000000000', lesson: '点一枚贝壳，两座贝壳岛会一起转。'},
  {name: '两岸灯', map: '└┌┐┌┐/││└││/.│┘│./─┴─┴─/..─..', from: 3, to: 3, lamps: [2, 4], locks: [11, 13], pair: [6, 8], turns: '0121101000000001202000000'},
  {name: '候鸟', map: '┌┐.┌┘/─┴┐│./├└├┴─/.┌┘│┐/└┘─..', from: 1, to: 2, lamps: [0, 20, 3], locks: [13], pair: [1, 17], turns: '1202200210013010001111000'},
  {name: '海螺湾', map: '┌───┐/│┌─┐│/││┌┘│/│└──┼/┘─│┘└', from: 4, to: 3, lamps: [0, 12, 16, 24], locks: [5, 17, 14], pair: [0, 8], turns: '3101101001010101001020001'},
  {name: '风之眼', map: '┌─┐┐┐/│└│┌┘/─┬┼┴─/┌┘│┐│/└└└─┘', from: 2, to: 2, lamps: [0, 4, 20, 24], locks: [9, 15], pair: [8, 16], turns: '0101311030030210000023012'},
  {name: '归航', map: '─┐┌┐┐/└││││/┌┘│├┘/│┘│└─/└─┴─┘', from: 0, to: 3, lamps: [10, 4, 24, 7], locks: [12, 3, 14], pair: [1, 18], turns: '0120120100300201200011310'},
  {name: '月牙礁', map: '┌┌─┐┐/└┤┬├┘/┌┤┌┘┌/─┘│└│/└─┴─┘', from: 3, to: 2, lamps: [0, 10, 20, 4], locks: [1, 21, 19], pair: [11, 8], turns: '3000312221103110103030102'},
  {name: '风车港', map: '┌─┐┘┌/│┐┌─┘/└┬┼─┐/└┤└┘│/─┘┴─┘', from: 4, to: 0, lamps: [2, 23, 18, 15], locks: [1, 13, 8, 21], pair: [10, 14], turns: '1010211301220001123000103'},
  {name: '潮汐钟', map: '┌┬┐┐┌/│└│││/└┐├┘│/┘│├┘│/─┘└─┘', from: 4, to: 0, lamps: [6, 3, 18, 0, 22], locks: [11, 7, 24], pair: [10, 14], turns: '2322010000301003012102210'},
  {name: '灯海长明', map: '┌┐┌─┐/┘└┤││/┐│├┘│/├┘│┌┤/└─┘┘└', from: 2, to: 4, lamps: [8, 5, 23, 11, 4], locks: [22, 2, 14], pair: [1, 17], turns: '1300313100013103103111002'},
];

const shape: Record<string, number> = {
  '.': 0, '─': E | W, '│': N | S, '┌': E | S, '┐': S | W, '└': N | E, '┘': W | N,
  '├': N | E | S, '┤': N | S | W, '┬': E | S | W, '┴': N | E | W, '┼': 15,
};

function build(chart: Blueprint, id: string, day?: number): Level {
  const rows = chart.map.split('/');
  const size = rows.length;
  const cells: Cell[] = rows.join('').split('').map((tile, i) => {
    const mask = shape[tile];
    const fixed = period(mask) === 1 || !!chart.locks?.includes(i);
    return {mask, fixed, lamp: chart.lamps.includes(i)};
  });
  if (chart.pair) {
    const [a, b] = chart.pair;
    cells[a].pair = b;
    cells[b].pair = a;
  }
  const daily = day !== undefined;
  let seed = ((day ?? 0) ^ 0x679c0135) >>> 0;
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    if (cell.fixed || (cell.pair !== undefined && cell.pair < i)) continue;
    let steps = Number(chart.turns[i]);
    if (daily) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      steps = 1 + seed % (choices(cells, i) - 1);
    } else if (cell.pair !== undefined) {
      steps += Number(chart.turns[cell.pair]);
    }
    cell.mask = turn(cell.mask, 4 - steps);
    if (cell.pair !== undefined) cells[cell.pair].mask = turn(cells[cell.pair].mask, 4 - steps);
  }
  const flip = daily && (day & 1) !== 0;
  const row = (y: number) => flip ? size - 1 - y : y;
  if (flip) {
    for (const cell of cells) {
      cell.mask = (cell.mask & (E | W)) | ((cell.mask & N) << 2) | ((cell.mask & S) >> 2);
      if (cell.pair !== undefined) cell.pair = row(Math.floor(cell.pair / size)) * size + cell.pair % size;
    }
    for (let y = 0; y < Math.floor(size / 2); y++) {
      for (let x = 0; x < size; x++) {
        const a = y * size + x, b = row(y) * size + x;
        [cells[a], cells[b]] = [cells[b], cells[a]];
      }
    }
  }
  const level: Level = {
    id, name: daily ? '每日潮汐' : chart.name, size,
    sourceRow: row(chart.from), targetRow: row(chart.to), cells,
    par: 0, lesson: daily ? undefined : chart.lesson,
  };
  level.par = solve(level, initialBoard(level)).moves;
  return level;
}

export const levels: Level[] = charts.map((chart, index) => build(chart, String(index + 1).padStart(2, '0')));

/** Host supplies the local calendar day. Device timezone and wall clock never affect a replay. */
export function dailyLevel(dateKey: string): Level {
  const time = Date.parse(dateKey + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== dateKey) {
    throw new RangeError('日期应为有效的 YYYY-MM-DD');
  }
  const day = time / 86400000;
  const index = 21 + ((day % 9) + 9) % 9;
  return build(charts[index], 'daily-' + dateKey, day);
}

// Each bank has two columns. The only way across the empty middle column
// is the whale pair. A lane goes up or down, turns once across its bank,
// then reaches the whale. Every cell has one unambiguous role.
type Lane = {start:number; end:number; crossing:number};
const lanes: Lane[] = [];
for(let span=1;span<5;span++) {
  for(let low=0;low+span<5;low++) {
    for(let crossing=low;crossing<=low+span;crossing++){
      lanes.push({start:low,end:low+span,crossing},{start:low+span,end:low,crossing});
    }
  }
}

function makeBank(cells:Cell[],lane:Lane,right:boolean,variant:number,mix:number) {
  const col=right?4:0;
  const inner=right?3:1;
  const step=lane.start<lane.end?1:-1;
  const path:number[]=[];
  for(let y=lane.start;y!==lane.crossing+step;y+=step)path.push(y*5+col);
  for(let y=lane.crossing;y!==lane.end+step;y+=step)path.push(y*5+inner);
  const direction=(i:number,j:number)=>j===i+5?S:j===i-5?N:j===i+1?E:W;
  let bend=true;
  for(let n=0;n<path.length-1;n++) {
    const i=path[n],mask=n===0?(right?E:W):direction(i,path[n-1]);
    const channel=mask|direction(i,path[n+1]);
    let twists=(mix>>n)&1;
    if(bend&&period(channel)===4) {
      // The first elbow distinguishes the three variants of each lane pair.
      twists=right?1:variant+1;
      bend=false;
    }
    cells[i]={mask:turn(channel,4-twists),lamp:n===path.length-2};
  }
  const end=path[path.length-1];
  cells[end]={mask:direction(end,path[path.length-2]),fixed:true};
  return end;
}

export function whaleLevel(number:number):Level {
  if(!Number.isInteger(number)||number<0||number>9999)throw new RangeError('双鲸题号需要四位数字');
  const cells:Cell[]=Array.from({length:25},()=>({mask:0}));
  let sourceRow=2,targetRow=2,left=11,right=13;
  if(number===0) {
    cells[10]={mask:N|S,lamp:true};
    cells[11]={mask:W,fixed:true};
    cells[13]={mask:E,fixed:true};
    cells[14]={mask:N|S,lamp:true};
  } else {
    // 60 lanes per side. 173 is coprime with 3600. The same pair of banks
    // only returns with a different first elbow, never an identical board.
    const total=lanes.length**2;
    const pair=((number-1)*173+672)%total;
    const a=lanes[pair%lanes.length],b=lanes[Math.floor(pair/lanes.length)];
    const variant=Math.floor((number-1)/total);
    sourceRow=a.start;targetRow=b.start;
    left=makeBank(cells,a,false,variant,number*53);
    right=makeBank(cells,b,true,variant,number*71);
  }
  cells[left].whale=right;
  cells[right].whale=left;
  const level:Level={id:'w'+String(number).padStart(4,'0'),name:'跳潮双鲸',size:5,sourceRow,targetRow,cells,par:0};
  level.par=solve(level,initialBoard(level)).moves;
  return level;
}

/** Share the original chart, never the player's moves, score, profile or solved board. */
export function beaconFor(level: Level) {
  if(level.id.startsWith('w'))return level.id;
  return level.id.startsWith('daily-') ? 'd' + level.id.slice(6).replace(/-/g, '') : 'c' + level.id;
}

export function beaconLevel(code: unknown): Level | null {
  if (typeof code !== 'string') return null;
  if (/^w\d{4}$/.test(code)) return whaleLevel(Number(code.slice(1)));
  if (/^c\d{2}$/.test(code)) return levels.find(level => level.id === code.slice(1)) ?? null;
  if (!/^d\d{8}$/.test(code)) return null;
  try {
    return dailyLevel(code.slice(1, 5) + '-' + code.slice(5, 7) + '-' + code.slice(7));
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

export function recentDays(today: string) {
  const midnight = Date.parse(today + 'T00:00:00Z');
  return Array.from({length: 6}, (_, i) =>
    new Date(midnight - (i + 1) * 86400000).toISOString().slice(0, 10));
}
