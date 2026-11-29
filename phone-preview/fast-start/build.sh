#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
out=phone-preview/fast-start/public
mkdir -p "$out"
cp phone-preview/fast-start/index.html phone-preview/fast-start/start.js "$out/"
cp phone-preview/dist/mealday-welcome-chef.webp "$out/chef.webp"
cp phone-preview/dist/fonts/exo-2-latin.woff2 phone-preview/dist/fonts/exo-2-OFL.txt "$out/"
