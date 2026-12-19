#!/usr/bin/env bash
# Self-check for semver_bump.sh: mutate the current dataset/schema in each
# way the rules cover and assert the bump it reports.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
fail=0

# expect <level> <name> <jq filter on new data> [filter on new schema] [filter on old schema]
expect() {
  jq "$3" dist/exercises.json > "$tmp/d.json"
  jq "${4:-.}" schema.json > "$tmp/s.json"
  jq "${5:-.}" schema.json > "$tmp/old_s.json"
  got=$(scripts/semver_bump.sh dist/exercises.json "$tmp/d.json" "$tmp/old_s.json" "$tmp/s.json" | tail -n 1)
  if [ "$got" = "$1" ]; then echo "ok   $2 -> $got"; else echo "FAIL $2: expected $1, got $got"; fail=1; fi
}

expect none  "no change"                '.'
expect none  "reordered exercises"      'reverse'
expect patch "name changed"             '.[0].name = "Renamed"'
expect patch "category corrected"       '.[0].category = "plyometrics"'
expect patch "muscle added"             '.[0].secondaryMuscles += ["neck"]'
expect patch "field made required"      '.' '.required += ["videoUrl"]'
expect patch "null no longer allowed"   '.' '.' '.properties.force.type = ["string", "null"] | .properties.force.enum += [null]'
expect patch "unused value removed"     '.' '.' '.properties.category.enum += ["yoga"]'
expect minor "exercise added"           '. + [.[0] | .id = "New_Exercise"]'
expect minor "allowed value added"      '.' '.properties.category.enum += ["yoga"]'
expect minor "property added"           '.' '.properties.videoUrl = {"type": "string"}'
expect major "exercise removed"         '.[1:]'
expect major "id renamed"               '.[0].id = "Renamed_Id"'
expect major "field dropped"            'map(del(.mechanic))' 'del(.properties.mechanic) | .required -= ["mechanic"]'
expect major "used value removed"       '.' '.properties.category.enum -= ["strongman"]'
expect major "used list value removed"  '.' '.properties.primaryMuscles.items.enum -= ["chest"]'
expect major "type changed"             '.' '.properties.level.type = "integer"'

exit $fail
