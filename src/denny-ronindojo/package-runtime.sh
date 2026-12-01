#!/bin/sh
set -eu

project=$(CDPATH= cd -- "${1:?Usage: package-runtime.sh BUILT_PROJECT OUTPUT_DIR}" && pwd)
mkdir -p "${2:?Missing output directory}"
output=$(CDPATH= cd -- "$2" && pwd)
recipe=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT

test -s "$project/.output/public/source.tgz"
mkdir "$stage/app"
cp -R "$project/.output" "$stage/app/.output"
node "$recipe/runtime-modules.mjs" "$project" "$stage/app"
cp "$recipe/LICENSE" "$stage/app/LICENSE"
# Nitro asset ETags already identify file contents. Drop build-time modification
# dates so identical releases have the same bytes and caches use the content ETag.
node --input-type=module - "$stage/app/.output" <<'JS'
import fs from 'node:fs'
import path from 'node:path'
const out = process.argv[2]
const epoch = '1970-01-01T00:00:00.000Z'
const entry = path.join(out, 'server/index.mjs')
const code = fs.readFileSync(entry, 'utf8')
const declaration = /^var public_assets_data_default = (\{[\s\S]*?\n\});$/m
const match = declaration.exec(code)
if (!match) throw new Error('Nitro static asset index was not found')
const assets = JSON.parse(match[1])
if (!assets['/source.tgz']) throw new Error('The corresponding source is missing')
const ordered = {}
for (const key of Object.keys(assets).sort()) {
  const {mtime, ...asset} = assets[key]
  ordered[key] = asset
}
const index = 'var public_assets_data_default = ' + JSON.stringify(ordered, null, 2) + ';'
fs.writeFileSync(entry, code.slice(0, match.index) + index + code.slice(match.index + match[0].length))
const record = path.join(out, 'nitro.json')
const metadata = JSON.parse(fs.readFileSync(record, 'utf8'))
metadata.date = epoch
fs.writeFileSync(record, JSON.stringify(metadata, null, 2))
JS
tar -C "$stage/app" --dereference --hard-dereference --sort=name --mtime=@0 --owner=0 --group=0 --numeric-owner \
  -cf "$stage/roninui.tar" .output LICENSE node_modules
gzip -n -9 -c "$stage/roninui.tar" > "$stage/roninui.tgz"
install -m 0644 "$stage/roninui.tgz" "$output/roninui.tgz"
install -m 0755 "$recipe/runtime-launch.sh" "$output/launch"
(cd "$output" && sha256sum roninui.tgz > sha256)
