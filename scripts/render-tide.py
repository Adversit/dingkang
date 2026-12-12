"""Record the live show locally, or check the public standard cut with --check."""
import argparse
from pathlib import Path
import base64
import subprocess

from imageio_ffmpeg import get_ffmpeg_exe

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'outputs/v6/film'
ASSETS = ROOT / 'public/assets/hub'


def capture():
    from playwright.sync_api import sync_playwright

    OUT.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome', args=['--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 1380, 'height': 1260}, reduced_motion='reduce')
        page.goto('http://127.0.0.1:5173/?space=play&demo=tide')
        studio = page.locator('section[aria-label="潮汐剧场"]')
        studio.locator('canvas').wait_for()
        page.add_style_tag(content='section[aria-label="潮汐剧场"] div:has(>canvas){width:1280px!important;height:720px!important;max-height:none!important}')
        page.wait_for_function('document.querySelector(\'section[aria-label="潮汐剧场"] canvas\').width === 1280')
        for i in range(432):
            encoded = studio.evaluate("""(studio,i)=>{
                const input=studio.querySelector('input[aria-label="时间"]');
                Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,((i/18+16.5)%24).toFixed(2));
                input.dispatchEvent(new Event('input',{bubbles:true}));
                return studio.querySelector('canvas').toDataURL('image/jpeg',.965).split(',')[1]
            }""", i)
            (OUT / f'{i:04}.jpg').write_bytes(base64.b64decode(encoded))
        browser.close()


def encode(inputs, options, file):
    subprocess.run([get_ffmpeg_exe(), '-loglevel', 'error', '-y', *inputs, *options, OUT / file], check=True)


def film():
    frames = ['-framerate', '24', '-i', OUT / '%04d.jpg']
    encode([*frames, '-i', ROOT / 'public/assets/lantern/harbor.mp3'],
           ['-t', '18', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p',
            '-c:a', 'aac', '-b:a', '128k', '-af', 'afade=t=in:d=0.4,afade=t=out:st=16.5:d=1.5',
            '-movflags', '+faststart'], 'tide.mp4')
    encode(['-i', OUT / '0063.jpg'], ['-quality', '92'], 'tide.webp')
    encode(frames, ['-vf', 'fps=10,scale=384:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4', '-loop', '0'], 'tide.gif')


def check(directory):
    """Decode every frame and require the soundtrack in the MP4."""
    for name, expected in [('tide.mp4', 432), ('tide.gif', 180), ('tide.webp', 1)]:
        streams = ['-map', '0:v:0']
        if name.endswith('.mp4'):
            streams.extend(['-map', '0:a:0'])
        decoded = subprocess.run([
            get_ffmpeg_exe(), '-loglevel', 'error', '-xerror', '-nostdin', '-threads', '2',
            '-i', directory / name, *streams, '-progress', 'pipe:1', '-f', 'null', '-',
        ], capture_output=True, text=True, encoding='utf-8', errors='replace')
        if decoded.returncode:
            raise RuntimeError(f'{name}: {decoded.stderr.strip()}')
        progress = dict(line.split('=', 1) for line in decoded.stdout.splitlines())
        frames = int(progress['frame'])
        if frames != expected:
            raise ValueError(f'{name}: expected {expected} frames, decoded {frames}')
        print(f'{name}: {frames} frames decoded')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='only decode public media, without Chrome')
    if parser.parse_args().check:
        check(ASSETS)
    else:
        capture()
        film()
        check(OUT)
        print(OUT)
