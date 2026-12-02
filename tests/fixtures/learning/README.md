These short MP4 and QuickTime MOV files contain synthetic FFmpeg test patterns encoded in H.264 baseline with no audio or personal material. The acceptance run uploads the original files through Admin.

Regenerate each file with FFmpeg and replace `FORMAT` with `mp4` or `mov`.

```sh
ffmpeg -f lavfi -i 'testsrc2=size=96x64:rate=12' -t 1.5 -c:v libx264 -profile:v baseline -pix_fmt yuv420p -preset veryfast -movflags +faststart -map_metadata -1 -an -f FORMAT lesson-h264.FORMAT
```
