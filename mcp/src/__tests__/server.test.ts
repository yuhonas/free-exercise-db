import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { Catalog } from '../catalog.js';
import { startHttp } from '../index.js';
import { createServer } from '../server.js';

const catalog = Catalog.load();
const TOOLS = ['find_substitutes', 'get_exercises', 'list_filters', 'search_exercises'];

async function exercise(client: Client) {
  const { tools } = await client.listTools();
  expect(tools.map((t) => t.name).sort()).toEqual(TOOLS);

  const search = await client.callTool({ name: 'search_exercises', arguments: { query: 'bench press chains', limit: 1 } });
  expect((search.structuredContent as any).results[0].id).toBe('Bench_Press_with_Chains');
}

describe('MCP server in memory', () => {
  const client = new Client({ name: 'test', version: '0' });

  beforeAll(async () => {
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await createServer(catalog).connect(serverTransport);
    await client.connect(clientTransport);
  });
  afterAll(() => client.close());

  it('lists the tools and searches', () => exercise(client));

  it('gets exercises', async () => {
    const r = await client.callTool({ name: 'get_exercises', arguments: { ids: ['Barbell_Curl', 'Nope'] } });
    const out = r.structuredContent as any;
    expect(out.exercises[0].name).toBe('Barbell Curl');
    expect(out.notFound).toEqual(['Nope']);
    // the same payload as text, for clients that only read text
    expect(JSON.parse((r.content[0] as any).text)).toEqual(out);
  });

  it('lists filters', async () => {
    const r = await client.callTool({ name: 'list_filters', arguments: {} });
    expect((r.structuredContent as any).totalExercises).toBe(catalog.exercises.length);
  });

  it('finds substitutes and reports an unknown id as a tool error', async () => {
    const ok = await client.callTool({ name: 'find_substitutes', arguments: { id: 'Barbell_Curl', equipment: ['dumbbell'], limit: 3 } });
    expect((ok.structuredContent as any).substitutes).toHaveLength(3);
    const bad = await client.callTool({ name: 'find_substitutes', arguments: { id: 'Nope' } });
    expect(bad.isError).toBe(true);
  });

  it('rejects a filter value outside the schema', async () => {
    const r = await client.callTool({ name: 'search_exercises', arguments: { equipment: ['rope'] } }).catch((e) => e);
    expect(r instanceof Error || (r as any).isError).toBe(true);
  });
});

describe('MCP server over HTTP', () => {
  const http = startHttp(catalog, 0, '127.0.0.1');
  let url: URL;
  const client = new Client({ name: 'test', version: '0' });

  beforeAll(async () => {
    if (!http.listening) await new Promise((resolve) => http.once('listening', resolve));
    url = new URL(`http://127.0.0.1:${(http.address() as AddressInfo).port}/mcp`);
    await client.connect(new StreamableHTTPClientTransport(url));
  });
  afterAll(async () => {
    await client.close();
    http.close();
  });

  it('lists the tools and searches', () => exercise(client));

  it('answers /health with 200', async () => {
    const res = await fetch(new URL('/health', url));
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('ok\n');
  });

  it('answers 404 outside /mcp and 403 to a foreign Host header', async () => {
    expect((await fetch(new URL('/', url))).status).toBe(404);
    // fetch drops a custom Host header, so use node:http for this one
    const status = await new Promise<number | undefined>((resolve, reject) => {
      const req = request(url, { method: 'POST', headers: { host: 'evil.example' } }, (res) => {
        res.resume();
        resolve(res.statusCode);
      });
      req.on('error', reject);
      req.end();
    });
    expect(status).toBe(403);
  });
});

describe('MCP server over stdio (built dist/index.js)', () => {
  const client = new Client({ name: 'test', version: '0' });

  beforeAll(async () => {
    const entry = fileURLToPath(new URL('../../dist/index.js', import.meta.url));
    await client.connect(new StdioClientTransport({ command: process.execPath, args: [entry] }));
  });
  afterAll(() => client.close());

  it('lists the tools and searches', () => exercise(client));
});
