function arc(c:CanvasRenderingContext2D, text:string, angle:number, sweep:number, size:number, color:string, lower=false) {
  const glyphs=Array.from(text);
  const direction=lower?-1:1;
  c.font='600 '+size+'px Arial,"Microsoft YaHei",sans-serif';
  c.fillStyle=color;
  for(let i=0;i<glyphs.length;i++) {
    const a=angle+direction*sweep*((i+.5)/glyphs.length-.5);
    c.save();
    c.translate(768+666*Math.sin(a),768-666*Math.cos(a));
    c.rotate(a+(lower?Math.PI:0));
    c.fillText(glyphs[i],0,0);
    c.restore();
  }
}

export function faceText(c:CanvasRenderingContext2D,value:string) {
  c.textBaseline='middle';
  c.textAlign='center';
  arc(c,'50 mm   1:1.4',0,1.38,61,'#fcf4e0');
  arc(c,'Ø 67',Math.PI*.52,.425,54,'#e9dec6');
  arc(c,'09',-Math.PI*.51,.215,52,'#ffa655');
  const mark=value || '迟 日';
  arc(c,mark,Math.PI,Math.max(.22,Array.from(mark).length*.14),68,'#fbe4ad',true);
  for(const sign of [-1,1]) {
    for(const t of [.31,.68]) {
      const a=Math.PI*t*sign;
      c.beginPath();
      c.arc(768+666*Math.sin(a),768-666*Math.cos(a),10,0,2*Math.PI);
      c.fillStyle=t===.31?'#f09444':'#eee1c5';
      c.fill();
    }
  }
}
