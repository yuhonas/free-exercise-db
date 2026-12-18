## ROADMAP

Order: do 1 now → 2 + 3 + 4 make up the v2 release → 5 and 6 in parallel → 7 (launch) once, after v2 is out.

## 1. Image provenance honesty (now)
- [x] Update the README: Unlicense covers the JSON only. Say the images come from upstream, which states they were "scrapped off the internet" and advises against commercial use ([wrkout CONTRIBUTING.md](https://github.com/wrkout/exercises.json/blob/master/CONTRIBUTING.md))

## 2. Genuinely CC0 media (v2 headline)
- [ ] Choose one consistent style (illustrated or 3D mannequin)
- [ ] Build an open, reproducible pipeline in the repo (e.g. a Blender mannequin plus a render script) so contributors can add exercises in the same style
- [ ] Replace all existing images

## 3. Motion as data (v2)
- [ ] CC0 keyframe/pose JSON per exercise (joint angles per frame)
- [ ] Small reference renderer (SVG / Lottie / three.js), recolourable and resizable

## 4. Substitution & progression graph (v2)
- [ ] New schema fields: `movementPattern` (squat/hinge/push/pull/carry/lunge), `unilateral`, `aliases`, `variations`, `progressions`, `regressions`
- [x] Derive substitutions: same primary muscles, different equipment (`find_substitutes` in the MCP server; not stored in the dataset)
- [ ] LLM-assisted first draft, then human review

## 5. Distribution
- [ ] npm package with TS types generated from `schema.json`
- [ ] PyPI package
- [x] SQLite / CSV / Parquet attached to releases
- [ ] Hugging Face dataset (Kaggle already done)
- [x] MCP server ("exercise data for agents"), listed in MCP directories (server in `mcp/`; still to publish on npm and list in MCP directories)

## 6. Multilingual instructions
- [ ] Add a `translations` field to the schema
- [ ] Machine-translate into the top 6–10 languages
- [ ] Community review PRs per locale

## 7. v2 launch (only after 2–4 exist)
- [ ] README hero: GIF of the renderer, honest comparison table vs competitors, "Used by" section
- [ ] Show HN, r/fitnessapps, r/opensource, Product Hunt, awesome-lists
- [ ] Ask MoveKit to update the [HF comparison](https://huggingface.co/blog/movekit/exercise-animation-libraries-compared)

## Don't do
- Hosted API with keys (ops burden; jsDelivr already does the job)
- Chasing raw exercise count
