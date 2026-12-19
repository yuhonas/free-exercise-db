#!/usr/bin/env bash
# Compare dist/exercises.json and schema.json with the latest v* release tag
# and print the minimum semver bump they need.
#
#   usage: check_semver.sh          report only (used on pull requests)
#          check_semver.sh v1.2.0   also fail if v1.2.0 is too small a bump
#                                   over the previous tag (used on release)
set -euo pipefail

tag=${1:-}
# on release HEAD is the new tag itself, so start the search from its parent
base=$(git describe --tags --abbrev=0 --match 'v*' ${tag:+"$tag^"})

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
git show "$base:dist/exercises.json" > "$tmp/data.json"
git show "$base:schema.json" > "$tmp/schema.json"

echo "Changes since $base:"
"$(dirname "$0")/semver_bump.sh" "$tmp/data.json" dist/exercises.json "$tmp/schema.json" schema.json > "$tmp/out"
sed '$d' "$tmp/out" > "$tmp/why"
required=$(tail -n 1 "$tmp/out")
head -n 50 "$tmp/why"  # cap so a big release can't flood the job summary
n=$(wc -l < "$tmp/why")
if [ "$n" -gt 50 ]; then echo "  - ...and $((n - 50)) more"; fi
echo "Minimum release bump: **$required**"

[ -z "$tag" ] && exit 0

rank() { case $1 in none) echo 0;; patch) echo 1;; minor) echo 2;; major) echo 3;; esac; }
IFS=. read -r bmaj bmin bpat <<<"${base#v}"
IFS=. read -r tmaj tmin tpat <<<"${tag#v}"
if   [ "$tmaj" != "$bmaj" ]; then actual=major
elif [ "$tmin" != "$bmin" ]; then actual=minor
elif [ "$tpat" != "$bpat" ]; then actual=patch
else actual=none; fi

if [ "$(rank "$actual")" -lt "$(rank "$required")" ]; then
  echo "::error::$tag is a $actual bump over $base, but these changes need at least a $required bump"
  exit 1
fi
echo "$tag is a $actual bump over $base: OK"
