# Making sounds

The voice is [Kokoro](https://github.com/thewh1teagle/kokoro-onnx), a free computer voice, using `af_heart`.

1. `python3 -m venv work/venv && work/venv/bin/pip install kokoro-onnx soundfile numpy pyworld 'setuptools<81'`. You also need `ffmpeg`.
2. Download `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the project's `model-files-v1.0` release into `work/`.
3. `work/venv/bin/python make.py stops re hu du tu`
4. A parent listens to every new sound.
5. `node scripts/approve.mjs stops/re.mp3 …` from the top folder. A sound that changes later has to be approved again. That goes for the first six words and their starts too: the script has improved since they were made, so making them again changes them.

`make.py letters a s` makes a letter's own sound from the recipe listed for it in the script. The first eight (b d e g h r t u) were cut by hand before that, so they have no recipe there.

A recording by a parent or teacher can replace any sound: save it under the same name and approve it.
