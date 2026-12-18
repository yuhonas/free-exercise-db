"""Convert dist/exercises.json into another format, chosen by the output file's suffix.

Usage: python3 scripts/export_formats.py dist/exercises.json dist/exercises.<csv|sqlite|parquet>

CSV and SQLite store the list fields as JSON text (query SQLite with json_each).
Parquet keeps them as native lists and needs the duckdb package.
"""

import csv
import json
import sqlite3
import sys
from pathlib import Path

COLUMNS = [
    "id",
    "name",
    "force",
    "level",
    "mechanic",
    "equipment",
    "primaryMuscles",
    "secondaryMuscles",
    "instructions",
    "category",
    "images",
]
LIST_COLUMNS = {"primaryMuscles", "secondaryMuscles", "instructions", "images"}


def flat_rows(exercises):
    for exercise in exercises:
        yield [
            json.dumps(exercise[c], ensure_ascii=False) if c in LIST_COLUMNS else exercise[c]
            for c in COLUMNS
        ]


def write_csv(exercises, out):
    with out.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(COLUMNS)
        writer.writerows(flat_rows(exercises))


def write_sqlite(exercises, out):
    out.unlink(missing_ok=True)
    columns = ", ".join(
        f'"{c}" TEXT PRIMARY KEY' if c == "id" else f'"{c}" TEXT NOT NULL' for c in COLUMNS
    )
    placeholders = ", ".join("?" for _ in COLUMNS)
    with sqlite3.connect(out) as db:
        db.execute(f"CREATE TABLE exercises ({columns})")
        db.executemany(f"INSERT INTO exercises VALUES ({placeholders})", flat_rows(exercises))
    db.close()


def write_parquet(source, out):
    import duckdb

    types = {c: "VARCHAR[]" if c in LIST_COLUMNS else "VARCHAR" for c in COLUMNS}
    duckdb.execute(
        "COPY (SELECT * FROM read_json(?, format = 'array', columns = ?)) TO ? (FORMAT parquet)",
        [str(source), types, str(out)],
    )


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    source, out = Path(sys.argv[1]), Path(sys.argv[2])
    exercises = json.loads(source.read_text(encoding="utf-8"))

    if out.suffix == ".csv":
        write_csv(exercises, out)
    elif out.suffix == ".sqlite":
        write_sqlite(exercises, out)
    elif out.suffix == ".parquet":
        write_parquet(source, out)
    else:
        sys.exit(f"unknown output format: {out.suffix}")


if __name__ == "__main__":
    main()
