import { once } from "node:events";
import type { Server } from "node:http";
import { afterAll, beforeAll, expect, jest, test } from "@jest/globals";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { startHttpServer } from "../http.js";

const requestInit = { headers: { Authorization: "Bearer test-token" } };
let listener: Server;
let base: string;

function createServer() {
  const server = new McpServer({ name: "test", version: "1.0.0" });
  server.registerTool("ping", {}, () => ({ content: [{ type: "text", text: "pong" }] }));
  return server;
}

beforeAll(async () => {
  jest.replaceProperty(process, "env", {
    ...process.env,
    MCP_HOST: "127.0.0.1",
    MCP_PORT: "0",
    MCP_AUTH_TOKEN: "test-token",
  });
  listener = await startHttpServer(createServer);
  const address = listener.address();
  if (!address || typeof address === "string") throw new Error("Missing HTTP address");
  base = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  jest.restoreAllMocks();
  if (!listener) return;
  listener.close();
  listener.closeAllConnections();
  await once(listener, "close");
});

test("isolates concurrent Streamable HTTP and SSE clients", async () => {
  const clients = [
    new StreamableHTTPClientTransport(new URL("/mcp", base), { requestInit }),
    new SSEClientTransport(new URL("/sse", base), { requestInit }),
    new SSEClientTransport(new URL("/sse", base), { requestInit }),
  ];
  await Promise.all(
    clients.map(async (transport) => {
      const client = new Client({ name: "agent", version: "1.0.0" });
      try {
        await client.connect(transport);
        expect((await client.listTools()).tools[0]?.name).toBe("ping");
        expect(await client.callTool({ name: "ping" })).toMatchObject({
          content: [{ type: "text", text: "pong" }],
        });
      } finally {
        await client.close();
      }
    }),
  );
});

test("requires authentication on every route and rejects unknown sessions", async () => {
  expect((await fetch(`${base}/mcp`, { method: "POST" })).status).toBe(401);
  expect((await fetch(`${base}/sse`, { headers: { Authorization: "Bearer wrong" } })).status).toBe(
    401,
  );
  const url = `${base}/messages?sessionId=missing`;
  expect((await fetch(url, { method: "POST" })).status).toBe(401);
  expect((await fetch(url, { method: "POST", ...requestInit })).status).toBe(404);
});

test("rejects browser origins even with a valid token", async () => {
  const headers = { ...requestInit.headers, Origin: "https://example.org" };
  expect((await fetch(`${base}/sse`, { headers })).status).toBe(403);
});
