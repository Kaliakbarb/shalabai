#!/usr/bin/env python3
"""Builds the demo MP4 from scripts/demo/out/timeline.json:
frames (CDP screencast, variable rate) -> 30 fps video; voiced lines placed at their logged times;
Mixkit music bed ducked under the voice; dead-time ranges between cut markers removed.
   python3 scripts/demo/assemble.py ~/Desktop/shalabai-demo.mp4
"""
import json, os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'scripts/demo/out')
MUSIC = os.path.expanduser('~/Desktop/jasa_lab/im-bylo-15-ep2/audio/music/forest.mp3')
dest = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else '~/Desktop/shalabai-demo.mp4')

tl = json.load(open(os.path.join(OUT, 'timeline.json')))
frames, audio, marks = tl['frames'], tl['audio'], tl['marks']
M = {m['name']: m['t'] / 1000 for m in marks}
T0 = frames[0]['ts']
END = M['end']
CUT_END = float(os.environ.get('CUT_END', '0'))  # seconds before the last frame to stop the screen recording
TAIL = os.environ.get('TAIL_IMG')                 # still image appended at the end (end card)
TAIL_DUR = float(os.environ.get('TAIL_DUR', '6.5'))
if CUT_END:
    stop_at = frames[-1]['ts'] - CUT_END
    frames = [f for f in frames if f['ts'] <= stop_at]
    END = stop_at
    audio = [a for a in audio if a['t'] / 1000 <= stop_at]
REC_END = END
if TAIL:
    END = REC_END + TAIL_DUR
total = END - T0


def run(cmd):
    print('$', ' '.join(cmd[:6]), '…')
    subprocess.run(cmd, check=True)


def dur(path):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path]).decode().strip())


# ---------------------------------------------------------------- video
lst = os.path.join(OUT, 'frames.txt')
with open(lst, 'w') as f:
    for i, fr in enumerate(frames):
        nxt = frames[i + 1]['ts'] if i + 1 < len(frames) else REC_END
        d = max(0.001, nxt - fr['ts'])
        f.write(f"file 'frames/{fr['file']}'\nduration {d:.4f}\n")
    last = frames[-1]['file']
    if TAIL:
        f.write(f"file 'frames/{TAIL}'\nduration {TAIL_DUR:.4f}\n")
        last = TAIL
    f.write(f"file 'frames/{last}'\n")
full_v = os.path.join(OUT, 'video_full.mp4')
if os.environ.get('REUSE_VIDEO') != '1' or not os.path.exists(full_v):
  run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lst,
     '-vf', 'fps=30,scale=1920:1080:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', full_v])

# ---------------------------------------------------------------- voice
stops = sorted(a['t'] / 1000 for a in audio if a.get('stop'))
clips = []
for a in audio:
    src = a.get('src')
    if not src or src.startswith('live:'):
        continue
    path = os.path.join(ROOT, 'public', src.lstrip('/'))
    start = a['t'] / 1000
    natural = dur(path)
    stop = next((s for s in stops if s > start + 0.05), None)
    d = natural if stop is None else min(natural, stop - start)
    d = min(d, REC_END - start)
    clips.append((path, start - T0, d))
print(f'{len(clips)} voiced clips')

inputs, filt = [], []
for k, (path, off, d) in enumerate(clips):
    inputs += ['-i', path]
    ms = max(0, int(off * 1000))
    filt.append(f'[{k}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:{d:.3f},afade=t=out:st={max(0, d - 0.04):.3f}:d=0.04,adelay={ms}|{ms}[c{k}]')
n = len(clips)
inputs += ['-stream_loop', '-1', '-i', MUSIC]
filt.append(''.join(f'[c{k}]' for k in range(n)) + f'amix=inputs={n}:normalize=0:duration=longest,apad=whole_dur={total:.3f},atrim=0:{total:.3f},volume=1.6[voice]')
filt.append('[voice]asplit=2[v1][v2]')
filt.append(f'[{n}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:{total:.3f},volume=0.16,'
            f'afade=t=in:st=0:d=2,afade=t=out:st={total - 3.5:.3f}:d=3.5[mus]')
filt.append('[mus][v2]sidechaincompress=threshold=0.02:ratio=6:attack=15:release=450[duck]')
filt.append('[v1][duck]amix=inputs=2:normalize=0,alimiter=limit=0.95[aout]')
full_a = os.path.join(OUT, 'audio_full.wav')
script = os.path.join(OUT, 'mix.filter')
open(script, 'w').write(';\n'.join(filt))
run(['ffmpeg', '-y', '-loglevel', 'error', *inputs, '-/filter_complex', script, '-map', '[aout]', '-t', f'{total:.3f}', full_a])

# ---------------------------------------------------------------- cuts + mux
cuts = []
for name in M:
    if name.startswith('cut') and not name.endswith('-end') and name + '-end' in M:
        a, b = M[name] - T0, M[name + '-end'] - T0
        if b - a > 0.4:
            cuts.append((a, b))
cuts.sort()
keep, cur = [], 0.0
for a, b in cuts:
    keep.append((cur, a))
    cur = b
keep.append((cur, total))
keep = [(a, b) for a, b in keep if b - a > 0.1]
print('keep ranges:', [(round(a, 1), round(b, 1)) for a, b in keep])

parts = []
for i, (a, b) in enumerate(keep):
    parts.append(f'[0:v]trim={a:.3f}:{b:.3f},setpts=PTS-STARTPTS[v{i}]')
    parts.append(f'[1:a]atrim={a:.3f}:{b:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.03,afade=t=out:st={max(0, b - a - 0.05):.3f}:d=0.05[a{i}]')
parts.append(''.join(f'[v{i}][a{i}]' for i in range(len(keep))) + f'concat=n={len(keep)}:v=1:a=1[v][a0]')
parts.append('[a0]loudnorm=I=-16:TP=-1.5:LRA=11[a]')
script2 = os.path.join(OUT, 'cut.filter')
open(script2, 'w').write(';\n'.join(parts))
run(['ffmpeg', '-y', '-loglevel', 'error', '-i', full_v, '-i', full_a, '-/filter_complex', script2,
     '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p',
     '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', dest])
print('wrote', dest, f'{dur(dest):.1f}s')
