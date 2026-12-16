.PHONY: lint check_dupes check_missing_images spellcheck install formats

sources := $(sort $(wildcard ./exercises/**.json))

lint:
		check-jsonschema --schemafile ./schema.json $(sources)
check_dupes:
		# check for duplicate id's, if there's ID's listed here
		# we've got duplicate id's that need to be resolved
		jq -s ".[]" $(sources) | jq '.id' | sort | uniq -d
# list exercise JSON files with an empty images array
check_missing_images:
		@jq -r 'select(.images | length == 0) | input_filename' $(sources)
# spellcheck exercise names & instructions, prints <file>: <word>
# requires hunspell + an en_US dictionary
# brew install hunspell (macos, dictionary from https://github.com/LibreOffice/dictionaries)
# apt-get install hunspell hunspell-en-us (ubuntu)
# accepted fitness jargon lives in .hunspell_wordlist (lowercase, one per line)
spellcheck:
		@out=$$(for f in $(sources); do \
			jq -r '.name, .instructions[]' $$f | hunspell -d en_US -p .hunspell_wordlist -l | sort -u | sed "s|^|$$f: |"; \
		done); echo "$$out"; test -z "$$out"
install:
		pip install check-jsonschema duckdb
dist/exercises.json: $(sources)
		# requires jq
		# brew install jq (for macos)
		jq -s '.' $^ > $@
dist/exercises.nd.json: $(sources)
		# output to new line delimited JSON
		# for use to import into PostgreSQL via the COPY command
		#
	  # https://konbert.com/blog/import-json-into-postgres-using-copy
		# https://www.postgresql.org/docs/current/sql-copy.html
		jq -s '.[]' $^ > $@
# CSV and SQLite keep the list fields as JSON text, Parquet as native lists
# Parquet requires duckdb (make install)
dist/exercises.csv dist/exercises.sqlite dist/exercises.parquet: dist/exercises.json scripts/export_formats.py
		python3 scripts/export_formats.py $< $@
# every file attached to a release
formats: dist/exercises.nd.json dist/exercises.csv dist/exercises.sqlite dist/exercises.parquet
