#!/bin/sh
# Build once per recipe-photo layer. Keep the original for detail and poster views.
set -eu
mkdir -p dist/thumbs
export MAGICK_THREAD_LIMIT=1
find dist/recipes -maxdepth 1 -name '*.webp' -print0 | xargs -0 -P 2 -n 1 sh -c '
  out=dist/thumbs/${1##*/}
  convert "$1" -thumbnail "224x224>" -strip -quality 68 "$out" || { rm -f "$out"; exit 0; }
  if [ "$(wc -c < "$out")" -ge "$(wc -c < "$1")" ]; then rm "$out"; fi
' thumb
