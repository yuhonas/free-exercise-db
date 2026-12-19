#!/usr/bin/env bash
# Work out the minimum semver bump between two versions of the dataset, judged
# from the side of someone reading the data. Prints one "  - reason" line per
# change found, then the bump (none|patch|minor|major) as the last line.
#
#   usage: semver_bump.sh OLD_DATA NEW_DATA OLD_SCHEMA NEW_SCHEMA
#
# major: an exercise id removed or renamed, a field dropped from every record,
#        a field's type changed or widened, an allowed value removed that the
#        old data used
# minor: exercise ids added, schema properties added, allowed values added
# patch: any other data change, and schema tightening that can't break a
#        reader (null no longer allowed, a field made required, an allowed
#        value removed that no exercise used); v1.1.0 did exactly this
set -euo pipefail

jq -n -r \
  --slurpfile od "$1" --slurpfile nd "$2" \
  --slurpfile os "$3" --slurpfile ns "$4" '
  $od[0] as $old | $nd[0] as $new | ($os[0].properties // {}) as $op | ($ns[0].properties // {}) as $np
  | def types: if type == "array" then . elif . == null then [] else [.] end;
    # allowed values for a property, whether it is a plain field or a list
    def allowed($p): ($p.enum // $p.items.enum // []);
    ($old | map(.id)) as $oid | ($new | map(.id)) as $nid
  | [
      ($oid - $nid | .[] | {level: 3, why: "exercise id removed: \(.)"}),
      (([$old[] | keys[]] | unique) - ([$new[] | keys[]] | unique) | .[]
        | {level: 3, why: "field no longer in any exercise: \(.)"}),
      ($op | keys - ($np | keys) | .[] | {level: 3, why: "schema property removed: \(.)"}),
      ($op | to_entries[] | select($np[.key]) | .key as $k
        | (($np[$k].type | types) - (.value.type | types)) as $wider
        | if ($wider | length) > 0 then {level: 3, why: "type of \($k) changed or widened to include \($wider | join(", "))"}
          elif (.value.type | types) != ($np[$k].type | types) then {level: 1, why: "type of \($k) narrowed"}
          else empty end),
      ($op | to_entries[] | select($np[.key]) | .key as $k
        | ([$old[] | .[$k]] | flatten | unique) as $used
        | allowed(.value) - allowed($np[$k]) | .[]
        | if . == null then {level: 1, why: "null no longer allowed for \($k)"}
          elif . as $v | $used | index([$v]) then {level: 3, why: "allowed value removed from \($k) that exercises used: \(.)"}
          else {level: 1, why: "unused allowed value removed from \($k): \(.)"} end),
      (($ns[0].required // []) - ($os[0].required // []) | .[]
        | {level: 1, why: "field now required: \(.)"}),
      ($nid - $oid | .[] | {level: 2, why: "exercise id added: \(.)"}),
      ($np | keys - ($op | keys) | .[] | {level: 2, why: "schema property added: \(.)"}),
      ($np | to_entries[] | select($op[.key]) | .key as $k
        | allowed(.value) - allowed($op[$k]) | .[]
        | {level: 2, why: "allowed value added to \($k): \(.)"}),
      (if ($old | sort_by(.id)) != ($new | sort_by(.id))
       then {level: 1, why: "exercise data changed"} else empty end)
    ]
  | (.[] | "  - " + .why),
    (["none", "patch", "minor", "major"][map(.level) | max // 0])
'
