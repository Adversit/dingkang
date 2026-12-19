import type {Chimes} from './music';

export type Take = {blob: Blob; extension: 'webm' | 'mp4'};

export function supportedVideo() {
  if (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function'
    || typeof AudioContext === 'undefined' || typeof AudioContext.prototype.createMediaStreamDestination !== 'function') return;
  return ['video/mp4;codecs=avc1.420028,mp4a.40.2', 'video/webm;codecs=vp8,opus', 'video/mp4']
    .find(type => MediaRecorder.isTypeSupported(type));
}

// Consume the two tracks produced by the instrument itself. No device,
// screen, or operating system audio capture enters this stream.
export function beginTake(canvas: HTMLCanvasElement, music: Chimes, mimeType: string,
  onResult: (take: Take | null) => void) {
  const stream = canvas.captureStream(24);
  const chunks: Blob[] = [];
  const release = () => stream.getTracks().forEach(track => track.stop());
  let recorder: MediaRecorder;
  let cancelled = false;
  let failed = false;
  try {
    stream.addTrack(music.capture());
    recorder = new MediaRecorder(stream, {mimeType, videoBitsPerSecond: 8_000_000, audioBitsPerSecond: 128_000});
    recorder.ondataavailable = event => {
      if (!cancelled && event.data.size > 0) chunks.push(event.data);
    };
    recorder.onerror = () => { failed = true; };
    recorder.onstop = () => {
      release();
      if (cancelled) return;
      if (failed || !chunks.length) return onResult(null);
      const blob = new Blob(chunks, {type: recorder.mimeType || mimeType});
      onResult({blob, extension: blob.type.startsWith('video/mp4') ? 'mp4' : 'webm'});
    };
    recorder.start();
  } catch (error) {
    release();
    throw error;
  }

  return {
    finish() {
      if (recorder.state === 'recording') recorder.stop();
    },
    cancel() {
      cancelled = true;
      if (recorder.state !== 'inactive') recorder.stop();
      release();
      chunks.length = 0;
    },
  };
}
