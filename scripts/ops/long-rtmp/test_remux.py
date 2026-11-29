import importlib.util
from pathlib import Path
import subprocess
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('remux', Path(__file__).with_name('remux.py'))
remux = importlib.util.module_from_spec(spec)
spec.loader.exec_module(remux)


class RecoveryTests(unittest.TestCase):
    def test_rejects_unfinished_missing_and_escape(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory).resolve()
            playlist = root / 'video.m3u8'
            for content in [
                '#EXTM3U\n#EXTINF:2,\npart.ts\n',
                '#EXTM3U\n#EXTINF:2,\nmissing.ts\n#EXT-X-ENDLIST\n',
                '#EXTM3U\n#EXTINF:2,\nhttps://example.com/a.ts\n#EXT-X-ENDLIST\n',
                '#EXTM3U\n#EXTINF:2,\n../escape.ts\n#EXT-X-ENDLIST\n',
            ]:
                playlist.write_text(content)
                with self.assertRaises((ValueError, FileNotFoundError)):
                    remux.inspect_playlist(playlist, root)

    def test_real_ffmpeg_muxed_and_silent_video(self):
        for audio in [True, False]:
            with self.subTest(audio=audio), tempfile.TemporaryDirectory() as directory:
                root = Path(directory)
                cmd = ['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=10']
                if audio:
                    cmd += ['-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000']
                cmd += ['-t', '3', '-c:v', 'libx264', '-g', '10', '-c:a', 'aac',
                        '-f', 'hls', '-hls_time', '1', '-hls_list_size', '0', str(root / 'video.m3u8')]
                subprocess.run(cmd, check=True)
                proof = remux.run(root, 'video.m3u8')
                self.assertTrue(proof['fullDecode'])
                self.assertEqual(proof['sha256'], remux.digest(root / 'recovered.mp4'))
                self.assertLess(abs(proof['durationSeconds'] - 3), 0.2)
                with self.assertRaises(ValueError):
                    remux.run(root, 'video.m3u8')


if __name__ == '__main__':
    unittest.main()
