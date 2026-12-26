export const step = 1 / 120;
export const banks = [
  [0, 314, 0],
  [378, 568, -20],
  [638, 1040, 0],
  [1104, 1270, -24],
  [1340, 1770, 0],
];
export const stones = [716, 788, 860];
export const order = [2, 1, 3];
export const gate = 940;
export const goal = 1690;
export const current = { river: 103, rapid: 144 };
const rapids = ['↓↑↑↓↓↑↓↑↑↓', '↑↓↑↓↓↓↑↑↓↑', '↓↓↑↑↑↓↑↓↑↓', '↑↑↓↑↓↓↓↑↓↑'];
export const cueLead = 0.51;

export function start(mode = 'ridge', route = 0) {
  const variant = mode === 'rapid' ? route % rapids.length : 0;
  const course = mode === 'rapid' ? rapids[variant] : '↑↓↑↑↓↑↓↓↑↓';
  return {
    mode,
    variant,
    hero: {
      x: 74,
      y: 0,
      vx: 0,
      vy: 0,
      face: 1,
      hp: 5,
      floor: 0,
      grace: 0.1,
      air: true,
      buffer: 0,
      swing: 0,
      hurt: 0,
      duck: 0,
    },
    buoys:
      mode === 'ridge'
        ? []
        : [...course].map((symbol, i) => ({
            x: 230 + i * 148,
            high: symbol === '↑',
            result: null,
          })),
    chain: 0,
    foes:
      mode !== 'ridge'
        ? []
        : [226, 508, 1220, 1540].map((x, i) => ({
            x,
            y: banks[[0, 1, 3, 4][i]][2],
            origin: x,
            face: -1,
            boss: i === 3,
            hp: i === 3 ? 7 : 2,
            flash: 0,
            charge: 0,
            rest: 0,
          })),
    time: 0,
    solved: 0,
    mistake: 0,
    ringing: 0,
    score: 0,
    phase: 'play',
  };
}

export function nearStone(s) {
  if (s.mode !== 'ridge') return 0;
  return stones.findIndex((x) => Math.abs(s.hero.x - x) <= 32 && s.hero.y >= -32) + 1;
}

// Each marker is judged over the full width of the hazard. A clipped edge costs
// one heart, while keeping the correct posture through it awards the lantern.
function paddle(s, input, emit) {
  const h = s.hero;
  const prev = h.x;
  h.x = Math.min(goal, h.x + current[s.mode] * step);
  h.duck = Math.max(0, h.duck - step);
  if (input.jump && h.floor === 0) {
    h.duck = 0;
    h.floor = -1;
    h.vy = -252;
    emit('jump', h.x, 0);
  } else if (input.attack && h.floor === 0 && !h.duck) {
    h.duck = 0.78;
    emit('duck', h.x, 0);
  }
  if (h.floor < 0) {
    h.vy += 668 * step;
    h.y += h.vy * step;
    if (h.y >= 0) {
      h.floor = h.vy = h.y = 0;
      emit('land', h.x, 0);
    }
  }
  const buoy = s.buoys.find((b) => !b.result);
  if (!buoy) return;
  const cueX = buoy.x - current[s.mode] * cueLead;
  if (prev < cueX && h.x >= cueX) emit(buoy.high ? 'upCue' : 'downCue', buoy.x, 0);
  if (h.x < buoy.x - 11) return;
  if (buoy.high ? h.y > -20 : !h.duck) {
    buoy.result = 'miss';
    s.chain = 0;
    hurt(s, emit);
  } else if (h.x >= buoy.x + 11) {
    buoy.result = 'lit';
    s.chain++;
    s.score += (s.mode === 'rapid' ? 95 : 70) + Math.min(5, s.chain - 1) * 10;
    emit('light', buoy.x, buoy.high ? -60 : -10);
  }
}

function strike(s, emit) {
  const h = s.hero;
  h.swing = 0.31;
  const stone = nearStone(s);
  if (stone && s.solved < 3) {
    s.ringing = stone;
    if (stone === order[s.solved]) {
      s.mistake = 0;
      s.solved++;
      if (s.solved === 3) {
        s.score += 300;
        h.hp = Math.min(5, h.hp + 1);
      }
      emit(s.solved === 3 ? 'open' : 'ring', stones[stone - 1], -28);
    } else {
      s.solved = stone === order[0] ? 1 : 0;
      s.mistake = 0.85;
      emit('wrong', stones[stone - 1], -24);
    }
    return;
  }
  emit('swing', h.x, h.y - 12);
  for (const f of s.foes) {
    const dx = (f.x - h.x) * h.face;
    if (!f.hp || dx < -14 || dx > (f.boss ? 58 : 47) || Math.abs(f.y - h.y) > (f.boss ? 41 : 26)) continue;
    f.flash = 0.16;
    f.hp--;
    if (!f.boss) f.x = Math.min(f.origin + 44, Math.max(f.origin - 44, f.x + h.face * 10));
    if (!f.hp) s.score += f.boss ? 500 : 100;
    emit(f.hp ? 'hit' : 'defeat', f.x, f.y - 14);
  }
}

function hurt(s, emit) {
  const h = s.hero;
  h.hurt = 1.35;
  emit('hurt', h.x, h.y - 12);
  if (--h.hp === 0) s.phase = 'lost';
}

function moveFoe(s, f, emit) {
  const h = s.hero;
  f.flash = Math.max(0, f.flash - step);
  f.rest = Math.max(0, f.rest - step);
  const dx = h.x - f.x;
  if (f.boss) {
    // A stationary wind-up locks in direction before the rush.
    if (f.charge > 0) {
      f.charge = Math.max(0, f.charge - step);
      if (f.charge < 0.52) f.x = Math.max(1378, Math.min(1628, f.x + f.face * 243 * step));
      if (!f.charge) f.rest = 1.1;
    } else if (!f.rest && h.x > 1320) {
      f.face = Math.sign(dx) || -1;
      if (Math.abs(dx) < 152) f.charge = 1.2;
      else f.x += f.face * 60 * step;
    }
  } else if (!f.flash) {
    if (Math.abs(dx) < 84) f.face = Math.sign(dx) || f.face;
    else if (Math.abs(f.x - f.origin) > 38) f.face = Math.sign(f.origin - f.x);
    f.x = Math.min(f.origin + 44, Math.max(f.origin - 44, f.x + f.face * 33 * step));
  }
  if (h.hurt || f.flash || Math.abs(dx) > (f.boss ? 24 : 16) || Math.abs(h.y - f.y) > (f.boss ? 32 : 18))
    return;
  hurt(s, emit);
  h.vx = (Math.sign(dx) || -h.face) * 175;
  h.vy = -108;
  h.floor = -1;
}

export function tick(s, input, emit) {
  if (s.phase !== 'play') return;
  s.time += step;
  s.hero.hurt = Math.max(0, s.hero.hurt - step);
  if (s.mode === 'ridge') hike(s, input, emit);
  else paddle(s, input, emit);
  if (s.hero.x === goal && s.phase === 'play') {
    s.phase = 'won';
    s.score += 200 + s.hero.hp * 50;
    emit('win', s.hero.x, s.hero.y - 20);
  }
}

function hike(s, input, emit) {
  const h = s.hero;
  s.mistake = Math.max(0, s.mistake - step);
  h.swing = Math.max(0, h.swing - step);
  h.grace = h.floor >= 0 ? 0.1 : Math.max(0, h.grace - step);
  h.buffer = input.jump ? 0.12 : Math.max(0, h.buffer - step);
  if (h.buffer && (h.grace || h.air)) {
    if (!h.grace) h.air = false;
    h.grace = h.buffer = 0;
    h.floor = -1;
    h.vy = -252;
    emit('jump', h.x, h.y);
  }

  if (input.dir) h.face = input.dir;
  else if (input.attack && !h.swing) {
    const close = s.foes.find((f) => f.hp && Math.abs(f.x - h.x) < 60);
    if (close) h.face = Math.sign(close.x - h.x) || h.face;
  }
  const acceleration = (input.dir ? 1350 : 1800) * step;
  h.vx += Math.max(-acceleration, Math.min(acceleration, input.dir * 138 - h.vx));
  const limit = s.solved < 3 ? gate - 14 : s.foes[3].hp ? 1640 : goal;
  h.x = Math.min(limit, Math.max(14, h.x + h.vx * step));
  const prev = h.y;
  h.vy += 668 * step;
  h.y += h.vy * step;
  const floor = banks.findIndex(
    ([left, right, y]) => h.x >= left - 5 && h.x <= right + 5 && prev <= y && h.y >= y,
  );
  if (floor >= 0) {
    if (h.floor < 0) emit('land', h.x, banks[floor][2]);
    h.air = true;
    h.y = banks[floor][2];
    h.vy = 0;
  }
  h.floor = floor;
  if (h.y > 46) {
    const index = banks.findLastIndex(([x]) => x <= h.x);
    const [left, right, y] = banks[index];
    Object.assign(h, { x: h.x > right ? right - 36 : left + 24, y, vx: 0, vy: 0, floor: index, air: true });
    hurt(s, emit);
    return;
  }

  if (!input.attack || nearStone(s) !== s.ringing) s.ringing = 0;
  if (input.attack && !s.ringing && !h.swing) strike(s, emit);
  for (const f of s.foes) if (f.hp && s.phase === 'play') moveFoe(s, f, emit);
}
