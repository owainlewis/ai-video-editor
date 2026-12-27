#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
cache=.cache/reel
mkdir -p "$cache"
for tool in cargo uv ffmpeg ffprobe; do
  command -v "$tool" >/dev/null || { echo "Install $tool first" >&2; exit 1; }
done
npm ci --prefix fframes/reel --ignore-scripts
node fframes/reel/prepare.mjs
if [[ ! -x "$cache/voice/bin/python" ]]; then
  uv venv --python 3.12 "$cache/voice"
fi
uv pip install --python "$cache/voice/bin/python" kokoro-onnx==0.4.9 num2words==0.5.14

fetch_model() {
  local dest="$1" url="$2" hash="$3"
  mkdir -p "$(dirname "$dest")"
  if [[ -f "$dest" ]]; then
    echo "$hash  $dest" | shasum -a 256 -c -
    return
  fi
  curl -fL --retry 2 -o "$dest.part" "$url"
  echo "$hash  $dest.part" | shasum -a 256 -c -
  mv "$dest.part" "$dest"
}
base=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
fetch_model "$cache/kokoro-v1.0.int8.onnx" "$base/kokoro-v1.0.int8.onnx" 6e742170d309016e5891a994e1ce1559c702a2ccd0075e67ef7157974f6406cb
fetch_model "$cache/voices-v1.0.bin" "$base/voices-v1.0.bin" bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d
if ! command -v whisper-cli >/dev/null; then
  echo "For A-roll install whisper-cpp and run setup again." >&2
elif [[ -z "${STUDIO_WHISPER_MODEL:-}" ]]; then
  fetch_model "$HOME/.cache/whisper-cpp/ggml-small.en.bin" https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.en.bin c6138d6d58ecc8322097e0f987c32f1be8bb0a18532a3f88f734d1bbf9c41e5d
fi

cargo build --manifest-path fframes/reel/Cargo.toml --release --locked
cp "${CARGO_TARGET_DIR:-fframes/reel/target}/release/studio-reel" "$cache/studio-reel.next"
mv "$cache/studio-reel.next" "$cache/studio-reel"
# The optional grammar helper uses only the system English tagger.
if command -v swiftc >/dev/null; then
  if swiftc fframes/reel/Parse.swift -o "$cache/parse.next" 2>"$cache/parse.log" ||
    ( [[ -d /Applications/Xcode.app/Contents/Developer ]] &&
      DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer xcrun swiftc fframes/reel/Parse.swift -o "$cache/parse.next" 2>>"$cache/parse.log" ); then
    mv "$cache/parse.next" "$cache/parse"
  else
    echo "Local grammar unavailable. Check .cache/reel/parse.log and SDKROOT."
  fi
fi
# Optional on-device focus selection. The planner also runs without Apple Intelligence.
if command -v swiftc >/dev/null && swiftc -parse-as-library fframes/reel/Highlights.swift -o "$cache/highlights.next" 2>"$cache/highlights.log"; then
  mv "$cache/highlights.next" "$cache/highlights"
else
  echo "Local phrase selection unavailable. Using the built-in script planner."
fi
touch "$cache/detail-v6"
touch "$cache/editorial-v5"
touch "$cache/detail-v1" "$cache/detail-v2" "$cache/detail-v3" "$cache/detail-v4" "$cache/detail-v5"
