#!/usr/bin/env bash
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
export XDG_DATA_HOME="$tmp/Local data"
export HOME="$tmp"
export PATH="$tmp:$PATH"
uuid=gnotify-island@rtosta.com
target="$XDG_DATA_HOME/gnome-shell/extensions/$uuid"
cd "$tmp"
printf '%s\n' '#!/bin/sh' 'echo "GNOME Shell $VERSION"' >gnome-shell
printf '%s\n' '#!/bin/sh' 'echo "$*" > "$HOME/calls"' >gnome-extensions
chmod +x gnome-shell gnome-extensions

run() { bash "$root/gnotify.sh" "$@"; }
if VERSION=49.0 run instalar; then exit 1; fi
[[ ! -e $target ]]
for version in 50.5 51.2; do
    VERSION=$version run instalar
    for file in metadata.json extension.js stylesheet.css LICENSE; do
        cmp "$root/$file" "$target/$file"
    done
    run remover
    [[ ! -e $target && $(cat calls) == "disable $uuid" ]]
done
run remover
VERSION=51 run instalar
touch "$target/other" "$target/island.js" "$target"/stylesheet-{light,dark}.css "$target"/island-{light,dark}.svg
VERSION=51.1 run instalar
[[ ! -e $target/island.js && -f $target/other && -f $target/stylesheet.css ]]
for variant in dark light; do
    [[ ! -e $target/stylesheet-$variant.css && ! -e $target/island-$variant.svg ]]
done
run remover
[[ -f $target/other && ! -e $target/extension.js ]]
printf '%s\n' '{"uuid":"other"}' > "$target/metadata.json"
if run remover; then exit 1; fi
[[ -f $target/other && -f $target/metadata.json ]]
echo 'OK'
