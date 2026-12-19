"""Inspect G6 with Chrome's native OfflineAudioContext, without opening audio devices."""
import argparse
import base64
import json
import wave
from pathlib import Path

from playwright.sync_api import sync_playwright

RENDER = r"""async rate => {
  const { travelMusic, bellMeters } = await import('./geo-music.mjs');
  const { KEEPSAKES } = await import('../world.mjs');
  const frames = Math.ceil(rate * 5322.36 / 94);
  let ctx, starts = 0, buffers = 0, length = frames;
  // Only the hardware clock and permission are substituted. Use native nodes and automation.
  window.AudioContext = class {
    constructor() {
      ctx = new OfflineAudioContext(2, length, rate);
      this.destination = ctx.destination;
      this.state = 'suspended';
    }
    get currentTime() { return ctx.currentTime; }
    createBuffer(...a) { ++buffers; return ctx.createBuffer(...a); }
    createBufferSource() { ++starts; return ctx.createBufferSource(); }
    createGain() { return ctx.createGain(); }
    async resume() { this.state = 'running'; }
    async suspend() { this.state = 'suspended'; }
    async close() { this.state = 'closed'; }
  };
  const check = (ok, why) => { if (!ok) throw Error(why); };
  const music = travelMusic();
  check(!ctx, 'premature context');
  const start = performance.now();
  let last = start, worst = 0;
  const heartbeat = setInterval(() => {
    const now = performance.now();
    worst = Math.max(worst, now - last);
    last = now;
  }, 5);
  await music.enable(true);
  clearInterval(heartbeat);
  worst = Math.max(worst, performance.now() - last);
  const prepareMs = performance.now() - start;
  check(starts === 0 && buffers === 1, 'unlock scheduled sound');
  music.update(0, true, 'route');
  const track = await ctx.startRendering();
  music.dispose();
  const [l, r] = [0, 1].map(n => track.getChannelData(n));
  const db = x => Math.round(100 * Math.log10(x)) / 10;
  let peak = 0, power = 0, side = 0, clips = 0;
  const sections = [];
  for (let i = 0; i < frames; ++i) {
    peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
    power += (l[i] ** 2 + r[i] ** 2) / 2;
    side += (l[i] - r[i]) ** 2;
    clips += Math.abs(l[i]) >= 1 || Math.abs(r[i]) >= 1;
  }
  function rms(channel, from, seconds) {
    let v = 0;
    const n = Math.round(seconds * rate), begin = Math.round(from * rate);
    for (let i = begin; i < begin + n; ++i) v += channel[i] ** 2;
    return Math.sqrt(v / n);
  }
  for (let i = 0; i < 24; ++i) {
    sections.push(db(rms(l, i * 5322.36 / 94 / 24, 2.3) ** 2));
  }
  const bells = bellMeters.map((m, i) => {
    const f = 440 * 2 ** ((KEEPSAKES[i].pitch - 69) / 12);
    let re = 0, im = 0;
    for (let j = 0; j < rate * .18; ++j) {
      const at = Math.round(rate * (m / 94 + .035)) + j;
      const phase = j / rate * f * Math.PI * 2;
      re += (l[at] + r[at]) * Math.cos(phase);
      im += (l[at] + r[at]) * Math.sin(phase);
    }
    return Math.round(Math.hypot(re, im) / (rate * .18) * 1000) / 1000;
  });
  check(peak < .88 && peak > .22 && clips === 0, 'headroom');
  check(side / power > .02 && side / power < 1, 'stereo image');
  check(l[0] === 0 && Math.abs(l[frames-1]) < .0001, 'end click');
  check(sections.every(x => x > -34 && x < -13), 'bar energy');
  check(bells.every(x => x > .015), 'missing keepsake');
  window.pcm = track;

  length = rate * 2;
  const run = travelMusic();
  await run.enable(true);
  run.update(0, true, 'route');
  const pause = ctx.suspend(.5), jump = ctx.suspend(1), stop = ctx.suspend(1.63);
  const render = ctx.startRendering();
  await pause;
  run.update(.01, false, 'village');
  for (let i = 0; i < 500; ++i) run.update(i / 500, false, 'route');
  await ctx.resume();
  await jump;
  const jumpTime = ctx.currentTime;
  run.update(.5, true, 'route');
  await ctx.resume();
  await stop;
  run.update(1, false, 'town');
  await ctx.resume();
  const second = (await render).getChannelData(0);
  run.dispose();
  check(starts === 3 && buffers === 2, 'extra voices while paused');
  check(rms(second, .09, .3) > .01 && rms(second, 1.2, .22) > .01, 'silent resume');
  check(rms(second, .57, .39) === 0 && rms(second, 1.7, .27) === 0, 'tail after pause');
  let diff = 0, n = 0;
  const offset = Math.round(5322.36 / 94 * rate / 2);
  for (let i = 2400; i < 12200; ++i) {
    diff += (second[Math.round(jumpTime * rate) + i] - l[offset + i]) ** 2;
    ++n;
  }
  const seekError = Math.sqrt(diff / n);
  check(seekError < .01, 'wrong seek offset ' + seekError);
  return { rate, frames, peak, clips, rmsDb: db(power / frames), sideDb: db(side / frames),
    sections, bells, starts, buffers, seekError, prepareMs, longestHeartbeatMs: worst };
}"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:5173')
    parser.add_argument('--rate', type=int, default=24000, choices=[24000, 44100, 48000])
    parser.add_argument('--cpu', type=int, default=1, choices=[1, 2, 4],
                        help='Chrome CPU slowdown factor for an isolated timing probe.')
    parser.add_argument('--sample', type=Path, help='Optional local stereo WAV for listening or metering.')
    args = parser.parse_args()
    base = args.base.rstrip('/') + '/apps/xilizhuang-koutou/'
    stub = base + 'fair/music-probe.html'
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', args=['--no-proxy-server'])
        page = browser.new_page()
        errors = []
        page.on('pageerror', lambda exc: errors.append(str(exc)))

        def serve(route):
            url = route.request.url
            if url == stub:
                route.fulfill(content_type='text/html', body='<!doctype html><title>G6</title>')
            elif url.startswith(base) and url.endswith('.mjs'):
                route.continue_()
            else:
                errors.append('Unexpected network request ' + url)
                route.abort()

        page.route('**/*', serve)
        page.goto(stub)
        if args.cpu > 1:
            cdp = page.context.new_cdp_session(page)
            cdp.send('Emulation.setCPUThrottlingRate', {'rate': args.cpu})
        result = page.evaluate(RENDER, args.rate)
        result['cpuSlowdown'] = args.cpu
        result['chrome'] = browser.version
        print(json.dumps(result, indent=2))
        if args.sample:
            args.sample.parent.mkdir(parents=True, exist_ok=True)
            with wave.open(str(args.sample), 'wb') as out:
                out.setparams((2, 2, result['rate'], 0, 'NONE', 'NONE'))
                for start in range(0, result['frames'], 12000):
                    data = page.evaluate("""start => {
                      const stop = Math.min(start + 12000, pcm.length);
                      const raw = new DataView(new ArrayBuffer((stop - start) * 4));
                      for (let ch = 0; ch <= 1; ++ch) {
                        const samples = pcm.getChannelData(ch);
                        for (let i = start; i < stop; ++i)
                          raw.setInt16((i - start) * 4 + 2 * ch, Math.round(samples[i] * 32767), true);
                      }
                      return btoa(String.fromCharCode(...new Uint8Array(raw.buffer)));
                    }""", start)
                    out.writeframesraw(base64.b64decode(data))
        browser.close()
        assert not errors, errors


if __name__ == '__main__':
    main()
