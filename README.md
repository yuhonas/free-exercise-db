## Free Exercise DB 💪  &nbsp; [![Test, Lint & Deploy Site to Github Pages](https://github.com/yuhonas/free-exercise-db/actions/workflows/ci.yaml/badge.svg)](https://github.com/yuhonas/free-exercise-db/actions/workflows/ci.yaml) [![License: Unlicense](https://img.shields.io/badge/license-Unlicense-blue.svg)](http://unlicense.org/) [![GitHub stars](https://img.shields.io/github/stars/yuhonas/free-exercise-db?style=social)](https://github.com/yuhonas/free-exercise-db)

Open Public Domain Exercise Dataset in `JSON` format, 800+ exercises with a browsable public searchable frontend

### License & Attribution

* **Exercise Data (JSON):** Released into the public domain under [The Unlicense](LICENSE), adapted and re-worked from the upstream project [wrkout/exercises.json](https://github.com/wrkout/exercises.json).
* **Exercise Images:** These images were originally sourced from an upstream project Do not assume they are public domain; review copyright ownership before using them in commercial or public-facing projects, for more context or to contribute see the open issue at https://github.com/yuhonas/free-exercise-db/issues/13

### Why?

I started building another fitness related app and was looking for free/open source exercise lists and I stumbled upon
[exercises.json](https://github.com/wrkout/exercises.json) which was amazing though the data wasn't structured the way I wanted it and I also wanted a browsable/searchable frontend to the data inspired by [this issue](https://github.com/wrkout/exercises.json/issues/5) so I restructured the data and built a simple frontend to it :)

### What do they look like?

All exercises are stored as seperate `JSON` documents and conform to the following [JSON Schema](./schema.json) eg.

```json
{
  "id": "Alternate_Incline_Dumbbell_Curl",
  "name": "Alternate Incline Dumbbell Curl",
  "force": "pull",
  "level": "beginner",
  "mechanic": "isolation",
  "equipment": "dumbbell",
  "primaryMuscles": [
    "biceps"
  ],
  "secondaryMuscles": [
    "forearms"
  ],
  "instructions": [
    "Sit down on an incline bench with a dumbbell in each hand being held at arms length. Tip: Keep the elbows close to the torso.This will be your starting position.",
  ],
  "category": "strength",
  "images": [
    "Alternate_Incline_Dumbbell_Curl/0.jpg",
    "Alternate_Incline_Dumbbell_Curl/1.jpg"
  ]
}
```
See [Alternate_Incline_Dumbbell_Curl.json](./exercises/Alternate_Incline_Dumbbell_Curl.json)

To further explore the data, you can use [lite.datasette.io](https://lite.datasette.io/?json=https://github.com/yuhonas/free-exercise-db/blob/main/dist/exercises.json#/data/exercises?_facet_array=primaryMuscles&_facet=force&_facet=level&_facet=equipment)

### How do I use them?

You can check the repo out and use the `JSON` files and images locally

#### Releases

Versioned builds of `exercises.json` and `exercises.nd.json` are attached to each [GitHub release](https://github.com/yuhonas/free-exercise-db/releases), so you can pin to a fixed version of the data

Each release also attaches the data in other formats, built with [flatterer](https://flatterer.opendata.coop):

| File | Contents |
|---|---|
| `exercises.sqlite` | SQLite database |
| `exercises.xlsx` | Excel workbook, one sheet per table |
| `exercises-datapackage.zip` | CSV and Parquet files plus a [Frictionless](https://frictionlessdata.io/) `datapackage.json` describing every table and field |

Every format has an `exercises` table plus one table per list field (`primaryMuscles`, `secondaryMuscles`, `instructions`, `images`), linked back by `exercises_id`. Rows keep the original list order, e.g. in SQLite:

```sql
SELECT value FROM instructions WHERE exercises_id = 'Barbell_Deadlift' ORDER BY rowid;
```

To build them locally run `make install` then `make formats`

Each release can also be served from the [jsDelivr](https://www.jsdelivr.com/) CDN (amongst others), for production (swap `v1.0.0` for any release tag), e.g. [https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@v1.0.0/dist/exercises.json](https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@v1.0.0/dist/exercises.json)

#### Alternatively (for development)

You can use GitHub's raw hosting (note: it can be rate limited). Access the single or combined [exercises.json](https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json) and prefix any of the image paths contained in the `JSON` with `https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/` to get a hosted version of the image eg. [Air_Bike/0.jpg](https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Air_Bike/0.jpg) or leverage something like [imagekit.io](https://imagekit.io/) for dynamic image resizing which is utilized on the example frontend [ example site ](https://github.com/yuhonas/free-exercise-db/blob/main/site/src/components/PhotoGallery.vue#L44-L54)

### Build tasks
There are a number of helpful [Makefile](./Makefile) tasks that you can utilize

#### Linting
To lint all the `JSON` files against the [schema.json](./schema.json) use

```
make lint
```

#### Combining into a single JSON file
If you make changes to any of the exercises or add new ones, to recombine all single `JSON` files into a single `JSON` containing an array of objects using the following make task

```sh
make dist/exercises.json
```
_Note: requires [jq](https://stedolan.github.io/jq/)_

#### Importing into PostgreSQL
To combine all `JSON` files into [Newline Delimeted JSON](https://en.wikipedia.org/wiki/JSON_streaming#Newline-delimited_JSON) suitable for import into PostgreSQL use the following make task

```sh
make dist/exercises.nd.json
```
_Note: requires [jq](https://stedolan.github.io/jq/)_

Each line is one exercise. Load it with `COPY` in CSV mode, using quote and delimiter characters that never appear in the data, so the backslash escapes inside the JSON (eg. `\"`) reach PostgreSQL unchanged; plain text-format `COPY` strips them and fails

```sql
CREATE TABLE exercises (data jsonb);
\copy exercises FROM 'dist/exercises.nd.json' CSV QUOTE e'\x01' DELIMITER e'\x02'
```

See also [Importing JSON into PostgreSQL using COPY](https://konbert.com/blog/import-json-into-postgres-using-copy)

### Browsable frontend

<img src="./site/public/screenshot.png" alt="Screenshot of browsable frontend" width="500">

There is a simple searchable/browsable frontend to the data written in [Vue.js](https://vuejs.org/)  available at [yuhonas.github.io/free-exercise-db](https://yuhonas.github.io/free-exercise-db/) all related code is in the [site](./site) directory


#### Setup

```sh
npm install
```

#### Compile and Hot-Reload for Development

```sh
npm run dev
```

#### Compile and Minify for Production

```sh
npm run build
```

#### Run Unit Tests with [Vitest](https://vitest.dev/)

```sh
npm run test:unit
```

#### Run End-to-End Tests with [Cypress](https://www.cypress.io/)

```sh
npm run test:e2e:dev
```

This runs the end-to-end tests against the Vite development server.
It is much faster than the production build.

But it's still recommended to test the production build with `test:e2e` before deploying (e.g. in CI environments):

```sh
npm run build
npm run test:e2e
```

#### Lint with [ESLint](https://eslint.org/)

```sh
npm run lint
```

### TODO

#### Images

There are a small number of duplicate images eg.

```sh
jdupes --summarize --recurse .

Scanning: 2620 files, 874 items (in 1 specified)
25 duplicate files (in 22 sets), occupying 809 KB
```

### Contributors

<a href="https://github.com/yuhonas/free-exercise-db/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=yuhonas/free-exercise-db" />
</a>

Made with [contrib.rocks](https://contrib.rocks).

Contributions are always welcome! Please read the contribution guidelines first.

### Special Thanks 🙇
* [Ollie Jennings](https://github.com/OllieJennings) for the original dataset at [exercises.json](https://github.com/wrkout/exercises.json)
* flaticon for the favicon see [Sports-and-competition icons created by Dragon Icons - Flaticon](https://www.flaticon.com/free-icons/sports-and-competition)
