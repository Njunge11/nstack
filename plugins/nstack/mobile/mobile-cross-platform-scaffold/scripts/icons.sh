#!/bin/sh
# Makes a component of each SVG of the design system, and the index of all of them: bun run icons
set -e
out=src/components/icons
rm -rf "$out"
svgr --silent --native --typescript --out-dir "$out" ../design-system/assets
for dir in "$out"/*/; do echo "export * from \"./$(basename "$dir")\""; done > "$out/index.ts"
