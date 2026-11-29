#!/usr/bin/env python3
"""Verify staged, finished HLS and remux without exposing remote URLs to FFmpeg.

No database writes, upload, or source deletion. Input playlists must refer only to
files inside the staging directory. Run after a downloader has staged all media.
"""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import re
import subprocess
import tempfile


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as source:
        for chunk in iter(lambda: source.read(8 * 1024**2), b''):
            h.update(chunk)
    return h.hexdigest()


def inspect_playlist(path, root):
    path = path.resolve(strict=True)
    path.relative_to(root)
    lines = path.read_text().splitlines()
    if not lines or lines[0].strip() != '#EXTM3U' or '#EXT-X-ENDLIST' not in lines:
        raise ValueError('Only finished media playlists are accepted')
    duration, segments, refs = 0.0, 0, []
    for line in lines:
        line = line.strip()
        if line.startswith(('#EXT-X-STREAM-INF', '#EXT-X-KEY', '#EXT-X-BYTERANGE')):
            raise ValueError('Master, encrypted and byte-range playlists require explicit staging')
        if line.startswith('#EXTINF:'):
            seconds = float(line.split(':', 1)[1].split(',')[0])
            if not math.isfinite(seconds) or seconds <= 0:
                raise ValueError('Invalid segment duration')
            duration += seconds
            segments += 1
        uris = re.findall(r'URI="([^"]+)"', line) if line.startswith('#') else ([line] if line else [])
        for uri in uris:
            if ':' in uri or '?' in uri or '#' in uri or Path(uri).is_absolute():
                raise ValueError('Playlist must contain local relative paths only')
            media = (path.parent / uri).resolve(strict=True)
            media.relative_to(root)
            if not media.is_file() or media.stat().st_size == 0:
                raise ValueError('Missing or empty staged media')
            refs.append((str(media.relative_to(root)), digest(media)))
    if not segments or len(refs) < segments:
        raise ValueError('Incomplete media playlist')
    # Bind evidence to playlist content AND staged file contents, not just sizes.
    fingerprint = hashlib.sha256(json.dumps([path.read_text(), refs]).encode()).hexdigest()
    return {'duration': duration, 'segments': segments, 'fingerprint': fingerprint}


def run(root, video, audio=None):
    root = root.resolve(strict=True)
    inputs = [root / video] + ([root / audio] if audio else [])
    before = [inspect_playlist(p, root) for p in inputs]
    if audio and abs(before[0]['duration'] - before[1]['duration']) > 2:
        raise ValueError('Audio/video playlist durations differ')
    output, proof_path = root / 'recovered.mp4', root / 'decode-proof.json'
    if output.exists() or proof_path.exists():
        raise ValueError('Output already exists; verify or use a fresh staging directory')
    fd, temporary = tempfile.mkstemp(suffix='.mp4', prefix='remux-', dir=root)
    os.close(fd)
    try:
        command = ['ffmpeg', '-nostdin', '-hide_banner', '-v', 'error', '-xerror', '-y']
        for path in inputs:
            command += ['-protocol_whitelist', 'file', '-i', str(path)]
        command += ['-map', '0:v:0', '-map', '1:a:0' if audio else '0:a:0?',
                    '-c', 'copy', '-movflags', '+faststart', temporary]
        subprocess.run(command, check=True)
        probe = json.loads(subprocess.check_output([
            'ffprobe', '-v', 'error', '-show_format', '-show_streams', '-of', 'json', temporary]))
        streams = probe.get('streams', [])
        videos = [s for s in streams if s['codec_type'] == 'video']
        audios = [s for s in streams if s['codec_type'] == 'audio']
        if len(videos) != 1 or videos[0]['codec_name'] != 'h264' or len(audios) > 1:
            raise ValueError('Expected one H264 video and at most one audio stream')
        if audio and len(audios) != 1:
            raise ValueError('Audio stream missing')
        if audios and audios[0]['codec_name'] != 'aac':
            raise ValueError('Expected AAC audio')
        duration = float(probe['format']['duration'])
        for value in [duration] + [float(s['duration']) for s in streams]:
            if not math.isfinite(value) or abs(value - before[0]['duration']) > 2:
                raise ValueError('Recovered duration does not match HLS')
        # Matching historical recovery: normalize decoder time bases to avoid
        # false non-monotonic warnings caused by the null muxer, not source loss.
        subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-i', temporary,
                        '-map', '0:v:0', '-map', '0:a:0?', '-vf', 'settb=1/90000',
                        '-af', 'asettb=1/48000', '-f', 'null', '-'], check=True)
        if before != [inspect_playlist(p, root) for p in inputs]:
            raise ValueError('Staged source changed during processing')
        proof = {'fullDecode': True, 'size': Path(temporary).stat().st_size,
                 'sha256': digest(Path(temporary)), 'durationSeconds': duration,
                 'reencoded': False, 'inputs': before}
        os.replace(temporary, output)
        proof_path.write_text(json.dumps(proof, indent=2) + '\n')
        return proof
    finally:
        Path(temporary).unlink(missing_ok=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('--video', default='video-local.m3u8')
    parser.add_argument('--audio')
    args = parser.parse_args()
    print(json.dumps(run(args.directory, args.video, args.audio)))
