/** Browser operations initiated by a visitor. No frames or sound are recorded. */
export function downloadFile(blob: Blob, name: string) {
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 5000);
}

export async function titlePng(lettering: SVGSVGElement): Promise<Blob> {
  // Serialize only the letters and ornaments, independent of performance fades.
  const svg = new XMLSerializer().serializeToString(lettering);
  const source = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml;charset=utf-8'}));
  const image = new Image();
  try {
    image.src = source;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 1920;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error('未能准备透明画布');
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('未能编码 PNG')), 'image/png');
    });
  } finally {
    URL.revokeObjectURL(source);
  }
}

export function ring(ctx: AudioContext | null, frequency: number) {
  if (!ctx || ctx.state !== 'running' || document.hidden) return;
  for (const [i, ratio] of [1, 1.5, 2].entries()) {
    const tone = ctx.createOscillator(), gain = ctx.createGain();
    const at = ctx.currentTime + i * .11;
    tone.frequency.setValueAtTime(frequency * ratio * .97, at);
    tone.frequency.exponentialRampToValueAtTime(frequency * ratio, at + .16);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(.07, at + .05);
    gain.gain.exponentialRampToValueAtTime(.0001, at + 1.4);
    tone.connect(gain).connect(ctx.destination);
    tone.start(at);
    tone.stop(at + 1.42);
  }
}
