# Planka MCP setup instructions for AI agents

Connect the user's app to Planka v2.x and verify access by listing projects.
Assume the user is new to MCP. Handle configuration and troubleshooting yourself
where possible. Ask for input only when needed and explain each requested step
in plain language.

## Identify the connection

If the user needs Planka itself, follow the
[Docker Compose quick start](https://github.com/goldpulpy/planka-v2-mcp#start-planka-and-mcp-with-docker-compose).
The default MCP address is `http://127.0.0.1:3001/sse`. Explain that the local stack starts
with a development administrator account and help the user set up a dedicated
account for ongoing use.

Ask for the sign-in address only when setting up a new server and the URL is
unknown. If the user supplies a board link, extract the instance root and
preserve any deployment path. For an existing MCP address, use the supplied
endpoint and ask only for any missing connection details.

Identify the current client and check its supported transports. Follow the user's
choice or reuse an existing Planka connection. If the user has no preference,
choose stdio for a local setup or SSE for an existing server. Explain the choice
briefly. With stdio, the app starts the server when needed. With SSE, the app
connects to a server that runs separately.
If the client supports only Streamable HTTP for network connections, use the
server's `/mcp` endpoint with the same authentication as SSE.

Check prerequisites yourself where possible. If Node.js is missing for a local
setup, help the user install a supported version for their operating system.
If you lack access to the client's settings, give exact steps for that app.
For each secret, name the field and show where to enter it privately. Use
placeholders in examples and ask the user to confirm when they have saved it.

Update the existing Planka entry or add `planka-mcp` in the user's client settings.
Preserve other settings. Use the [client examples](https://github.com/goldpulpy/planka-v2-mcp#client-configuration-examples)
for file locations and formats. Keep secrets out of chat, logs, command arguments,
and tracked files.

### Configure stdio

1. Run `node --version` and `npx --version` where the client launches servers.
   Use Node.js 18 or newer. If the client cannot find `npx`, use its absolute path.
2. For clients with JSON settings, merge this entry into `mcpServers`. Replace
   the example URL with the Planka instance root, including any deployment path,
   without a board path or `/api` suffix.

   ```json
   {
     "mcpServers": {
       "planka-mcp": {
         "command": "npx",
         "args": ["-y", "@goldpulpy/planka-v2-mcp@latest"],
         "env": {
           "PLANKA_BASE_URL": "https://planka.example.com"
         }
       }
     }
   }
   ```

3. Pass the [Planka credentials](#planka-credentials) through the client's secret
   store or environment forwarding. The npm server reads its process environment.
   A repository `.env` file alone won't configure it.

### Configure SSE

1. Reuse the user's MCP server if available. To start a local server, set
   `PLANKA_BASE_URL` to the Planka instance root and supply the
   [Planka credentials](#planka-credentials) in the server's environment.
   Run this command with Node.js 18 or newer in a terminal or service that
   stays running while the client connects.

   ```sh
   npx -y @goldpulpy/planka-v2-mcp@latest --http
   ```

2. Select SSE in the client and enter the MCP server URL. The command above
   defaults to `http://127.0.0.1:3000/sse`. If port 3000 is busy, set
   `MCP_PORT` to a free port before starting the server and use that port in
   the URL. For a remote server, use its HTTPS URL. The client discovers
   `/messages` automatically.
3. If the server uses `MCP_AUTH_TOKEN`, configure the client to send
   `Authorization: Bearer <token>` on every request, including message posts.
   Use the client's private header settings. This token is optional for a
   loopback server and required for Docker Compose or a non-loopback bind.
   For a new server that needs a token, generate one with `openssl rand -hex 32`
   and store it privately. The server holds the Planka API key.

### Planka credentials

Reuse an existing credential for this instance or ask the user to enter
`PLANKA_API_KEY` privately. If the user needs a key, guide them to **Administration → Users**
in Planka. Have them edit the dedicated account, open **API Key**, create a key,
and copy it when displayed. If they lack administrator access, ask them to
request a dedicated account with access to the relevant projects from their
Planka administrator.

For Planka 2.0.0-rc.2 through rc.4, use
`PLANKA_AGENT_EMAIL` and `PLANKA_AGENT_PASSWORD` with `PLANKA_API_KEY` unset.
Password login can automatically accept current or updated Planka terms on the
account's behalf. Confirm the user's authorization for that acceptance before
using password login.

### Verify either connection

Reload the client's MCP configuration or restart the client. Call
`mcp_kanban_project_board_manager` with `{"action":"get_projects"}`. A successful
response, including an empty project list, confirms the connection. Report the
client, transport, server name, and result. If the user expected projects
but the list is empty, help them check the connected account's project access.
If you cannot restart the app yourself, ask the user to restart it and say
“List my Planka projects.” Mark verification as pending until the call succeeds.

If the tool is missing, check the client's logs for stdio startup errors or
verify that the SSE server is running at the configured URL. For an HTTP 401
from the MCP server, check the bearer token. For a Planka login error, check
the instance URL and server credentials. An API key takes precedence over email
and password.
