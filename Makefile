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
		pip install check-jsonschema flatterer==0.25.0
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
		jq -c '.' $^ > $@
# CSV, Parquet, SQLite and XLSX for releases, built by flatterer (https://flatterer.opendata.coop, make install)
# each list field becomes its own table: exercises_id links rows back, _link keeps item order
# --arrays-new-table is required, otherwise flatterer comma-joins lists and instructions contain commas
formats: dist/exercises.nd.json dist/exercises.json schema.json
		flatterer --force --xlsx --sqlite --parquet --arrays-new-table --pushdown id \
			--main-table-name exercises --schema schema.json dist/exercises.json dist/flat
		cp dist/flat/sqlite.db dist/exercises.sqlite
		cp dist/flat/output.xlsx dist/exercises.xlsx
		rm -f dist/exercises-datapackage.zip
		cd dist/flat && zip -qr ../exercises-datapackage.zip datapackage.json csv parquet
