// Scoped constructors for the two existing illustration modules. No global patches.
type Pen = CanvasRenderingContext2D;
export class Portrait {
  static sheet: HTMLImageElement;
  get complete() { return this.naturalWidth > 0; }
  get naturalWidth() { return Portrait.sheet?.width || 0; }
  set src(_path: string) { /* the host owns the one shared sheet */ }
}

export class Trace {
  private readonly parts: string[];
  constructor(path: string) {
    this.parts = path.match(/[A-Za-z]|-?[\d.]+/g) ?? [];
  }
  replay(c: Pen) {
    c.beginPath();
    let x = 0, y = 0;
    const p = this.parts;
    for (let i = 0; i < p.length;) {
      const op = p[i++];
      const dx = op === op.toLowerCase() ? x : 0;
      const dy = op === op.toLowerCase() ? y : 0;
      const X = () => dx + Number(p[i++]);
      const Y = () => dy + Number(p[i++]);
      switch (op.toUpperCase()) {
        case 'M': c.moveTo(x = X(), y = Y()); break;
        case 'L': c.lineTo(x = X(), y = Y()); break;
        case 'V': c.lineTo(x, y = Y()); break;
        case 'C': c.bezierCurveTo(X(), Y(), X(), Y(), x = X(), y = Y()); break;
        case 'Q': c.quadraticCurveTo(X(), Y(), x = X(), y = Y()); break;
        case 'Z': c.closePath(); break;
        default: throw Error('未知海岛画笔 ' + op);
      }
    }
  }
}

export function boxPath(c: Pen, x: number, y: number, w: number, h: number, corner: number) {
  const r = Math.min(corner, w / 2, h / 2);
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
}

// Only the board and island need the adapter. The rest of the stage draws directly.
export function drawing(c: Pen): Pen {
  const methods = new Map<PropertyKey, unknown>();
  methods.set('drawImage', (_: Portrait, ...args: [number,number,number,number,number,number,number,number]) =>
    c.drawImage(Portrait.sheet, ...args));
  methods.set('fill', (shape?:Trace) => { shape?.replay(c); c.fill(); });
  methods.set('stroke', (shape?:Trace) => { shape?.replay(c); c.stroke(); });
  if (typeof c.setLineDash !== 'function') methods.set('setLineDash', () => { /* solid outline */ });
  if (typeof c.roundRect !== 'function') methods.set('roundRect', boxPath.bind(null, c));
  if (typeof c.ellipse !== 'function') {
    methods.set('ellipse', (x:number,y:number,a:number,b:number,angle:number) => {
      c.save(); c.translate(x,y); c.rotate(angle); c.scale(a,b); c.arc(0,0,1,0,Math.PI*2); c.restore();
    });
  }
  return new Proxy(c, {
    get(target, key) {
      if (methods.has(key)) return methods.get(key);
      const value = Reflect.get(target, key);
      if (typeof value !== 'function') return value;
      const bound = value.bind(target);
      methods.set(key, bound);
      return bound;
    },
    set(target, key, value) { return Reflect.set(target, key, value); },
  });
}
