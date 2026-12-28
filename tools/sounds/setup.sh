#!/usr/bin/env bash
# Gets what is needed to make and check sounds: about 1 GB, into work/, which is not kept in git. Safe to run again.
set -euo pipefail
cd "$(dirname "$0")"
command -v ffmpeg >/dev/null || { echo "Install ffmpeg first."; exit 1; }
mkdir -p work && cd work

[ -x venv/bin/python ] || python3 -m venv venv
venv/bin/pip install -q kokoro-onnx soundfile numpy pyworld 'setuptools<81' sherpa-onnx cmudict

get() { [ -f "$1" ] || { echo "Getting $1"; curl -fsSL -o "$1.part" "$2" && mv "$1.part" "$1"; }; }
VOICE=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
get kokoro-v1.0.onnx "$VOICE/kokoro-v1.0.onnx"
get voices-v1.0.bin "$VOICE/voices-v1.0.bin"

EAR=sherpa-onnx-whisper-small.en
if [ ! -f "$EAR/small.en-tokens.txt" ]; then
  get "$EAR.tar.bz2" "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/$EAR.tar.bz2"
  tar xjf "$EAR.tar.bz2" "$EAR/small.en-encoder.int8.onnx" "$EAR/small.en-decoder.int8.onnx" "$EAR/small.en-tokens.txt"
  rm "$EAR.tar.bz2"
fi
echo "Ready."
