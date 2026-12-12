"""Render the public Three.js timeline. Requires Playwright, Chrome and imageio-ffmpeg."""
from pathlib import Path
import base64
import subprocess

from imageio_ffmpeg import get_ffmpeg_exe
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'outputs/v5/film'
ASSETS = ROOT / 'public/assets/hub'


def capture():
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
                const input=studio.querySelector('input[type=range]');
                Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,((i/18+16.5)%24).toFixed(2));
                input.dispatchEvent(new Event('input',{bubbles:true}));
                return studio.querySelector('canvas').toDataURL('image/jpeg',.965).split(',')[1]
            }""", i)
            (OUT / f'{i:04}.jpg').write_bytes(base64.b64decode(encoded))
        browser.close()


def encode(inputs, options, file):
    subprocess.run([get_ffmpeg_exe(), '-loglevel', 'error', '-y', *inputs, *options, ASSETS / file], check=True)


def film():
    frames = ['-framerate', '24', '-i', OUT / '%04d.jpg']
    encode([*frames, '-i', ROOT / 'public/assets/lantern/harbor.mp3'],
           ['-t', '18', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p',
            '-c:a', 'aac', '-b:a', '128k', '-af', 'afade=t=in:d=0.4,afade=t=out:st=16.5:d=1.5',
            '-movflags', '+faststart'], 'tide.mp4')
    encode(['-i', OUT / '0026.jpg'], ['-quality', '92'], 'tide.webp')
    encode(frames, ['-vf', 'fps=10,scale=384:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4', '-loop', '0'], 'tide.gif')


if __name__ == '__main__':
    capture()
    film()
