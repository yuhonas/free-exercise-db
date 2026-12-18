#!/usr/bin/env node
// Entry point. No arguments: stdio. --http: Streamable HTTP at /mcp (stateless).
//
// Environment:
//   EXERCISE_IMAGE_BASE_URL  prefix for image paths (default: jsDelivr, main branch)
//   PORT, HOST               HTTP mode only (default 3000 on 127.0.0.1)
//   ALLOWED_HOSTS            HTTP mode on a non-loopback HOST: comma-separated Host header
//                            names to accept, e.g. exercises.example.com
import { realpathSync } from 'node:fs';
import {
  createServer as createHttpServer,
  type IncomingMessage,
  type Server as HttpServer,
  type ServerResponse
} from 'node:http';
import { fileURLToPath } from 'node:url';
import {
  hostHeaderValidation,
  localhostHostValidation,
  localhostOriginValidation,
  NodeStreamableHTTPServerTransport
} from '@modelcontextprotocol/node';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { Catalog } from './catalog.js';
import { createServer } from './server.js';

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '::1']);

export async function startStdio(catalog: Catalog): Promise<void> {
  await createServer(catalog).connect(new StdioServerTransport());
}

export function startHttp(catalog: Catalog, port: number, host: string): HttpServer {
  let guards: Array<(req: IncomingMessage, res: ServerResponse) => boolean>;
  if (LOOPBACK.has(host)) {
    // DNS rebinding protection for a server on the user's own machine
    guards = [localhostHostValidation(), localhostOriginValidation()];
  } else {
    const allowed = (process.env.ALLOWED_HOSTS ?? '')
      .split(',')
      .map((h) => h.trim())
      .filter(Boolean);
    if (allowed.length === 0) {
      throw new Error(`HOST=${host} is not loopback: set ALLOWED_HOSTS to the public host name(s)`);
    }
    guards = [hostHeaderValidation(allowed)];
  }

  const http = createHttpServer(async (req, res) => {
    const path = new URL(req.url ?? '/', 'http://localhost').pathname;
    // Liveness probe for container health checks: before the Host guards, since the probe
    // comes from inside the container with a Host that is not the public name
    if (path === '/health' && (req.method === 'GET' || req.method === 'HEAD')) {
      res.writeHead(200, { 'content-type': 'text/plain' }).end('ok\n');
      return;
    }
    if (path !== '/mcp') {
      res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found: the MCP endpoint is /mcp\n');
      return;
    }
    // Each guard answers 403 itself when it rejects
    if (!guards.every((guard) => guard(req, res))) return;

    try {
      // Stateless: a fresh server and transport per request
      const server = createServer(catalog);
      const transport = new NodeStreamableHTTPServerTransport({ sessionIdGenerator: undefined });
      res.on('close', () => {
        void transport.close();
        void server.close();
      });
      await server.connect(transport);
      await transport.handleRequest(req, res);
    } catch (error) {
      console.error('MCP request failed:', error);
      if (!res.headersSent) res.writeHead(500, { 'content-type': 'text/plain' }).end('Internal error\n');
    }
  });
  return http.listen(port, host);
}

async function main(): Promise<void> {
  const catalog = Catalog.load(process.env.EXERCISE_IMAGE_BASE_URL);
  if (process.argv.includes('--http')) {
    const port = Number(process.env.PORT ?? 3000);
    const host = process.env.HOST ?? '127.0.0.1';
    const http = startHttp(catalog, port, host);
    http.on('listening', () => console.error(`free-exercise-db MCP server on http://${host}:${port}/mcp`));
  } else {
    // stdout carries the protocol: log only to stderr
    await startStdio(catalog);
  }
}

// Run only when executed directly (also through the npm bin symlink), not when imported by tests
if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
