"""Verify this Lantern mobile handoff offline. No JS execution or SDK is required."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import stat
import sys
from zipfile import BadZipFile, ZipFile

AUDIO = {f'audio/{key}.mp3' for key in ('harbor', 'turn', 'light', 'win')}
PROJECTS = {'douyin': 20_000_000, 'kuaishou': 6_000_000}
FILES = {'README.md', 'check.py', 'douyin.zip', 'kuaishou.zip'}


def check_game(archive, platform):
    expected = {'game.js', 'game.json'} | AUDIO
    if platform == 'douyin':
        expected.add('project.config.json')
    with ZipFile(io.BytesIO(archive)) as game:
        names = game.namelist()
        if len(names) != len(expected) or set(names) != expected:
            raise ValueError(f'{platform}: unexpected, duplicate or missing paths')
        entries = game.infolist()
        size = sum(item.file_size for item in entries)
        if size > PROJECTS[platform] or any(
            not item.file_size or stat.S_ISLNK(item.external_attr >> 16) for item in entries
        ):
            raise ValueError(f'{platform}: size, empty file or link')
        # Full reads also verify the CRC of each file.
        contents = {name: game.read(name) for name in names}
    if json.loads(contents['game.json']) != {'deviceOrientation': 'portrait'}:
        raise ValueError(f'{platform}: orientation')
    if platform == 'douyin' and json.loads(contents['project.config.json']) != {
        'description': '潮汐灯港', 'setting': {'es6': True}
    }:
        raise ValueError('douyin: project configuration')
    code = contents['game.js'].decode('utf-8')
    if any(marker in code for marker in ('createRewardedVideoAd', 'adUnitId', '__AD_UNIT__')):
        raise ValueError(f'{platform}: unexpected ad branch')
    if 'dingkang.lantern.v1' not in code or 'shareAppMessage' not in code:
        raise ValueError(f'{platform}: missing game entry')
    print(f'{platform}: {len(contents)} files, {size} bytes, OK')
    return contents


def verify(root):
    lines = (root/'SHA256SUMS.txt').read_text(encoding='ascii').splitlines()
    sums = {name: digest for digest, name in (line.split('  ', 1) for line in lines)}
    if len(lines) != len(FILES) or set(sums) != FILES:
        raise ValueError('manifest entries')
    games = {}
    for name in sorted(FILES):
        data = (root/name).read_bytes()
        if hashlib.sha256(data).hexdigest() != sums[name]:
            raise ValueError(f'{name}: SHA-256 mismatch')
        if name.endswith('.zip'):
            games[name[:-4]] = check_game(data, name[:-4])
    return games


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--extract', type=Path, help='create both projects in a NEW directory')
    args = parser.parse_args()
    games = verify(Path(__file__).resolve().parent)
    if args.extract:
        # Never follow a pre-existing project directory or overwrite an IDE edit.
        args.extract.mkdir()
        for platform, contents in games.items():
            project = args.extract / platform
            project.mkdir()
            (project/'audio').mkdir()
            for name, data in contents.items():
                path = project / name
                with path.open('xb') as target:
                    target.write(data)
                if path.read_bytes() != data:
                    raise ValueError(f'{name}: extracted file mismatch')
        print('Projects:', args.extract.resolve())
    print('Offline checks passed. SDK import, real devices and platform review remain separate.')


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, BadZipFile, RuntimeError) as error:
        sys.exit(f'Check failed: {error}')
