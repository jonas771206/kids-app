# Making sounds

The voice is [Kokoro](https://github.com/thewh1teagle/kokoro-onnx), a free computer voice, using `af_heart`.

1. `./setup.sh` gets the voice, and the speech recognizer that checks it. You also need `ffmpeg`.
2. `work/venv/bin/python make.py stops re hu du tu`
3. `npm run check -- --quick` from the top folder. It lists the sounds that are probably wrong.
4. A parent listens to every new sound, in `report/listen.html`.
5. `node scripts/approve.mjs --answer FILE` from the top folder, with the answers the parent copied from that page. A sound that changes later has to be approved again. That goes for the first six words and their starts too: the script has improved since they were made, so making them again changes them.

`make.py letters a s` makes a letter's own sound from the recipe listed for it in the script. The first eight (b d e g h r t u) were cut by hand before that, so they have no recipe there.

A recording by a parent or teacher can replace any sound: save it under the same name and approve it.
