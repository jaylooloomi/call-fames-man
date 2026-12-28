#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p models/{asr,tts}
base=https://github.com/k2-fsa/sherpa-onnx/releases/download
fetch_archive(){
 local kind=$1 folder=$2 name=$3
 shift 3
 curl -fsSL --retry 2 "$base/$kind-models/$name.tar.bz2" | tar xj -C "models/$folder" --strip-components=1 "$@"
}
asr=sherpa-onnx-paraformer-zh-small-2024-03-09
tts=vits-icefall-zh-aishell3
fetch_archive asr asr "$asr" "$asr/model.int8.onnx" "$asr/tokens.txt" "$asr/test_wavs/0.wav"
fetch_archive tts tts "$tts" "$tts/model.onnx" "$tts/tokens.txt" "$tts/lexicon.txt"
curl -fsSL --retry 2 https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf -o models/qwen.gguf
sha256sum -c scripts/voice-models.sha256
