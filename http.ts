import { createHash, timingSafeEqual, webcrypto } from "node:crypto";
import { once } from "node:events";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

export async function startHttpServer(createMcpServer: () => McpServer) {
  // The SDK uses global crypto.randomUUID() for stream IDs. Node 18 may lack that global.
  if (!globalThis.crypto) {
    Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true });
  }

  const host = process.env.MCP_HOST ?? "127.0.0.1";
  const port = Number(process.env.MCP_PORT ?? "3000");
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error("MCP_PORT must be an integer between 0 and 65535");
  }
  const local = host === "127.0.0.1" || host === "::1";
  const token = process.env.MCP_AUTH_TOKEN;
  if (!token?.trim() && (!local || token !== undefined)) {
    throw new Error("Set MCP_AUTH_TOKEN for network access");
  }
  const authorization = token && digest(`Bearer ${token}`);
  const sessions = new Map<string, SSEServerTransport>();

  async function handle(req: IncomingMessage, res: ServerResponse) {
    // Only native clients are supported. Reject browser requests and loopback DNS rebinding.
    const hostname = req.headers.host?.replace(/:\d+$/, "");
    if (
      req.headers.origin ||
      (local && !["localhost", "127.0.0.1", "[::1]"].includes(hostname ?? ""))
    ) {
      res.writeHead(403).end();
      return;
    }
    if (authorization && !timingSafeEqual(authorization, digest(req.headers.authorization ?? ""))) {
      res.writeHead(401, { "WWW-Authenticate": "Bearer" }).end();
      return;
    }

    const url = new URL(req.url ?? "/", "http://localhost");
    if (url.pathname === "/mcp") {
      // Planka tools need no protocol state between requests.
      const transport = new StreamableHTTPServerTransport();
      const server = createMcpServer();
      res.once("close", () => void server.close());
      await server.connect(transport);
      await transport.handleRequest(req, res);
      return;
    }
    if (url.pathname === "/sse" && req.method === "GET") {
      const transport = new SSEServerTransport("/messages", res);
      sessions.set(transport.sessionId, transport);
      transport.onclose = () => sessions.delete(transport.sessionId);
      await createMcpServer().connect(transport);
      return;
    }
    if (url.pathname === "/messages" && req.method === "POST") {
      const transport = sessions.get(url.searchParams.get("sessionId") ?? "");
      if (!transport) {
        res.writeHead(404).end("Unknown SSE session");
        return;
      }
      await transport.handlePostMessage(req, res);
      return;
    }
    res.writeHead(404).end();
  }

  const listener = createServer((req, res) => {
    handle(req, res).catch(() => {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
  });
  listener.listen(port, host);
  await once(listener, "listening");
  const address = listener.address();
  if (address && typeof address !== "string") {
    console.error(`MCP listening on ${host}:${address.port} (/mcp and /sse)`);
  }
  return listener;
}
