# Free Exercise DB MCP server

An [MCP](https://modelcontextprotocol.io) server that lets AI assistants search the Free Exercise DB: 800+ exercises with muscles, equipment, level, category and step-by-step instructions.

It runs locally over stdio (Claude Code, Claude Desktop and other MCP clients) or as a Streamable HTTP server. The data ships inside the package (a copy of `dist/exercises.json` taken at build time), so it works offline; only image URLs point to the web.

## Tools

| Tool | What it does |
|---|---|
| `search_exercises` | Fuzzy search by name, plus filters: `muscle` (primary or secondary), `primaryMuscle`, `equipment` (any of a list), `level`, `category`, `force`, `mechanic`. Paged with `limit`/`offset`; returns a total and compact summaries. |
| `get_exercises` | Full records for up to 20 ids, with instructions and absolute image URLs. Unknown ids come back in `notFound`. |
| `list_filters` | The valid value of every filter (from `schema.json`) with how many exercises have it. |
| `find_substitutes` | Exercises that work the same primary muscles with different equipment, best matches first; optionally only the equipment the athlete has. |

Every tool is read-only and returns structured content plus the same JSON as text.

## Build

Requires Node 20+. From this directory:

```sh
npm install
npm run build   # copies ../dist/exercises.json and ../schema.json into data/, then compiles to dist/
npm test        # unit tests plus end-to-end over memory, HTTP and stdio (needs a build first)
```

## Use it

### Claude Code

```sh
claude mcp add free-exercise-db -- node /absolute/path/to/free-exercise-db/mcp/dist/index.js
```

### Claude Desktop and other stdio clients

```json
{
  "mcpServers": {
    "free-exercise-db": {
      "command": "node",
      "args": ["/absolute/path/to/free-exercise-db/mcp/dist/index.js"]
    }
  }
}
```

### Streamable HTTP

```sh
npm run start:http   # http://127.0.0.1:3000/mcp
```

The endpoint is stateless and answers only at `/mcp`. On loopback it rejects foreign `Host` and `Origin` headers (DNS rebinding protection). To serve it publicly, set `HOST=0.0.0.0` and `ALLOWED_HOSTS` to the public host name(s); it refuses to start on a non-loopback host without them. Put it behind a TLS-terminating proxy.

`GET /health` answers `200 ok` for health checks, before the Host checks.

### Docker

Build from the repository root (the image bundles `dist/exercises.json` and `schema.json`):

```sh
docker build -f mcp/Dockerfile -t free-exercise-db-mcp .
docker run -p 3000:3000 -e ALLOWED_HOSTS=your.domain free-exercise-db-mcp
```

The image listens on port 3000 on every interface, IPv4 and IPv6 (`HOST=::`, so health checks against `localhost` work), in HTTP mode, so `ALLOWED_HOSTS` is required. It has a `HEALTHCHECK` on `/health`. The root `.dockerignore` sends only what this image needs.

On Coolify, also set `HOST=::` in the application's environment variables: Coolify passes `HOST=0.0.0.0` by default, which overrides the image's value, and its health check on `http://localhost:3000/health` is then refused (Alpine resolves `localhost` to `::1`).

### Environment

| Variable | Default | |
|---|---|---|
| `EXERCISE_IMAGE_BASE_URL` | `https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/` | Prefix for image paths; pin a release with `@v1.1.0` |
| `PORT` | `3000` | HTTP mode |
| `HOST` | `127.0.0.1` | HTTP mode |
| `ALLOWED_HOSTS` | | HTTP mode on a non-loopback host: comma-separated host names |

## Licensing

The exercise data is public domain (Unlicense). The images are not: see the main [README](../README.md#license--attribution). The server's instructions tell the assistant so.
