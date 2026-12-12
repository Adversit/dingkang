"""Render the original Tide Harbor score and cues. Requires numpy and imageio-ffmpeg."""
from pathlib import Path
import subprocess
import numpy as np
from imageio_ffmpeg import get_ffmpeg_exe

RATE = 44100
OUT = Path(__file__).resolve().parents[1] / 'public/assets/lantern'
OUT.mkdir(parents=True, exist_ok=True)
BEAT = .75


def render(notes, duration, path, loop=False):
    audio = np.zeros((int(RATE * duration), 2))
    for start, pitch, length, velocity, pan, kind in notes:
        t = np.arange(round(RATE * length)) / RATE
        phase = 2 * np.pi * 440 * 2 ** ((pitch - 69) / 12) * t
        if kind == 'bell':
            signal = np.sin(phase) + .27 * np.sin(2.007 * phase) + .1 * np.sin(3.012 * phase)
            env = (1 - np.exp(-180 * t)) * np.exp(-5 * t / length)
        elif kind == 'pad':
            signal = .5 * (np.sin(phase) + np.sin(phase * 1.003)) + .1 * np.sin(2 * phase)
            env = np.sin(np.pi * t / length) ** 1.4
        else:
            signal = np.sin(phase + .55 * np.exp(-18 * t) * np.sin(phase * 2)) + .2 * np.sin(2 * phase)
            env = (1 - np.exp(-95 * t)) * np.exp(-4 * t / length)
        fade = np.clip((length - t) * 32, 0, 1)
        sound = velocity * signal * env * fade
        stereo = sound[:, None] * np.array([1 - pan, 1 + pan])
        position = round(start * RATE)
        n = min(len(stereo), len(audio) - position)
        audio[position:position + n] += stereo[:n]
        if loop and n < len(stereo):
            audio[:len(stereo) - n] += stereo[n:]
    for delay, gain in [(.113,.08),(.225,.055),(.375,.12),(.5625,.062)]:
        frames = round(delay * RATE)
        echo = np.roll(audio[:, ::-1], frames, axis=0)
        if not loop:
            echo[:frames] = 0
        audio += gain * echo
    audio *= (.54 if loop else .42) / abs(audio).max()
    subprocess.run([get_ffmpeg_exe(), '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(RATE),
                    '-ac', '2', '-i', '-', '-b:a', '96k', str(OUT / path)],
                   input=audio.astype('<f4').tobytes(), check=True)


def harbor():
    chords = [(38, 57, 62, 66, 76), (35, 54, 59, 62, 69), (31, 55, 59, 62, 69),
              (33, 52, 57, 62, 71), (35, 54, 57, 62, 73), (31, 55, 59, 62, 69),
              (40, 55, 59, 62, 66), (33, 52, 57, 61, 71)]
    melody = [(0, 74), (1.5, 76), (2.5, 78), (4, 81), (6, 78), (7, 76),
              (8.5, 74), (10, 71), (12, 69), (14.5, 73), (15.5, 74),
              (16, 78), (18, 81), (19.5, 83), (21, 86), (22, 81),
              (24.5, 79), (26, 76), (27, 74), (28.5, 73), (30, 69)]
    notes = []
    for bar in range(24):
        root, *chord = chords[bar % 8]
        offset = 4 * bar * BEAT
        notes.append((offset, root, 3.4, .44, 0, 'bass'))
        for j, key in enumerate(chord):
            notes.append((offset + .12*j, key, 4.1, .13, .14*(-1)**j, 'pad'))
        for j, which in enumerate([0,1,2,3,2,1]):
            notes.append((offset + (.5 + j*.5)*BEAT, chord[which], 1.35, .18, .26*(-1)**j, 'bass'))
    for section in range(3):
        for index, (beat, key) in enumerate(melody):
            if section == 2 and index % 3 == 1:
                continue
            notes.append(((section*32+beat)*BEAT, key - (12 if section==1 else 0), 2.1, .38, .10, 'bell'))
            if section == 1:
                notes.append(((section*32+beat+.25)*BEAT, key, 1.4, .16, -.22, 'bell'))
    render(notes, 72, 'harbor.mp3', True)


if __name__ == '__main__':
    harbor()
    for name, pitches, step, duration in [('turn',[66],0,.14),('light',[74,81],.067,.5),('win',[62,69,74,78,81,86],.135,1.8)]:
        render([(i*step, p, duration-i*step, 1, 0, 'bell') for i,p in enumerate(pitches)], duration, name+'.mp3')
