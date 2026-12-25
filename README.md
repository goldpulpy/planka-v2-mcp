# Planka v2.x MCP

**Connect Claude, Cursor, Codex, and other MCP clients directly to your Planka v2.x boards.**

Give your AI agents structured, secure access to projects, boards, cards, tasks, comments, labels, and workflows through the Model Context Protocol (MCP).

<p align="center">
  <a href="https://www.npmjs.com/package/@goldpulpy/planka-v2-mcp">
    <img
      alt="npm version"
      src="https://img.shields.io/npm/v/%40goldpulpy%2Fplanka-v2-mcp"
    />
  </a>
  <a href="https://www.npmjs.com/package/@goldpulpy/planka-v2-mcp">
    <img
      alt="npm downloads"
      src="https://img.shields.io/npm/dm/%40goldpulpy%2Fplanka-v2-mcp"
    />
  </a>
  <a href="https://github.com/goldpulpy/planka-v2-mcp/actions/workflows/ci.yml">
    <img
      alt="CI"
      src="https://img.shields.io/github/actions/workflow/status/goldpulpy/planka-v2-mcp/ci.yml?branch=main&label=CI"
    />
  </a>
  <img alt="Node.js" src="https://img.shields.io/badge/node-%3E%3D18-339933" />
  <img
    alt="TypeScript"
    src="https://img.shields.io/badge/TypeScript-5.x-3178C6"
  />
  <a href="./LICENSE">
    <img
      alt="License: MIT"
      src="https://img.shields.io/badge/License-MIT-yellow.svg"
    />
  </a>
  <a href="https://docs.planka.app">
    <img
      alt="Planka v2.x"
      src="https://img.shields.io/badge/Planka-v2.x-blueviolet"
    />
  </a>
  <a href="https://modelcontextprotocol.io">
    <img
      alt="MCP compatible"
      src="https://img.shields.io/badge/MCP-compatible-2ea44f"
    />
  </a>
</p>

> [!IMPORTANT]
> Built specifically for **Planka v2.x**. This MCP is not compatible with Planka v1.x.

## Why Planka MCP?

Planka provides an excellent web interface for human users. AI agents, however, need structured access to projects, boards, cards, tasks, comments, and workflows.

This MCP server exposes the Planka v2 API through the Model Context Protocol (MCP), allowing Claude, Cursor, Codex, and other AI agents to interact with Planka using natural language.

## Supported Planka Versions

The version links point to the authentication code for each listed Planka Community release. The API key column reflects source verification. The MCP column records runtime testing.

| Planka version                                                                                             | API key support | MCP status          |
| ---------------------------------------------------------------------------------------------------------- | --------------- | ------------------- |
| [2.0.0-rc.2](https://github.com/plankanban/planka/blob/v2.0.0-rc.2/server/api/hooks/current-user/index.js) | No              | ✅ Tested           |
| [2.1.1](https://github.com/plankanban/planka/blob/2.1.1/server/api/hooks/current-user/index.js)            | Yes             | ✅ Tested           |
| [2.2.1](https://github.com/plankanban/planka/blob/v2.2.1/server/api/hooks/current-user/index.js)           | Yes             | ✅ Tested           |
| [2.3.1](https://github.com/plankanban/planka/blob/v2.3.1/server/api/hooks/current-user/index.js)           | Yes             | ✅ Tested           |
| Newer 2.x                                                                                                  | Unverified      | ⚠️ Expected to work |

## Features

- Full project and board management
- Complete card lifecycle management
- Task Lists and tasks support
- Comments, labels, and assignments
- Card time tracking
- Project and board summaries
- MCP-native tool interface
- Support for major MCP clients
- Self-hosted and cloud Planka support
<details>
<summary><strong>Example Conversations</strong></summary>

### Project Setup

**User**

> Create a project called "Website Redesign" with boards "Backlog", "In Progress", and "Done".

**Assistant**

```text
✓ Created project "Website Redesign"
✓ Created board "Backlog"
✓ Created board "In Progress"
✓ Created board "Done"

Project setup completed successfully.
```

### Task Creation

**User**

> Create a card "Implement authentication" in the Backlog board with tasks:
>
> - Design login flow
> - Implement JWT authentication
> - Add password reset
> - Write tests

**Assistant**

```text
✓ Created card "Implement authentication"
✓ Created task list
✓ Added 4 tasks
```

### Workflow Automation

**User**

> Find all overdue cards assigned to me, move them to "Blocked", add a comment explaining why, and generate a project summary.

**Assistant**

```text
✓ Found 7 overdue cards
✓ Moved cards to "Blocked"
✓ Added explanatory comments
✓ Generated updated project summary
```

</details>

<details>
<summary><strong>Available Tools</strong></summary>

| Tool Name                 | Actions                                                                                                                                                                                                               | Description                                                |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `project_board_manager`   | `get_projects` · `create_project` · `get_project` · `update_project` · `delete_project` · `get_boards` · `create_board` · `get_board` · `update_board` · `delete_board` · `get_board_summary` · `get_project_summary` | Projects and boards, including aggregate summaries         |
| `list_manager`            | `get_all` · `create` · `get_one` · `update` · `delete`                                                                                                                                                                | Kanban lists within a board                                |
| `card_manager`            | `get_all` · `create` · `get_one` · `update` · `move` · `duplicate` · `delete` · `create_with_tasks` · `get_details`                                                                                                   | Cards, including one-shot creation with a task checklist   |
| `stopwatch`               | `start` · `stop` · `get` · `reset`                                                                                                                                                                                    | Time tracking on a card                                    |
| `label_manager`           | `get_all` · `create` · `update` · `delete` · `add_to_card` · `remove_from_card`                                                                                                                                       | Board labels and their assignment to cards                 |
| `task_list_manager`       | `get_all` · `create` · `get_one` · `update` · `delete`                                                                                                                                                                | Task Lists inside a card (Planka v2.0 entity)              |
| `task_manager`            | `get_all` · `create` · `batch_create` · `get_one` · `update` · `delete` · `complete_task`                                                                                                                             | Individual tasks, including bulk creation                  |
| `comment_manager`         | `get_all` · `create` · `get_one` · `update` · `delete`                                                                                                                                                                | Comments on a card                                         |
| `membership_manager`      | `get_all` · `create` · `get_one` · `update` · `delete`                                                                                                                                                                | Board-level membership and roles (`editor` / `viewer`)     |
| `board_filters`           | `filter` · `save` · `get_saved` · `delete`                                                                                                                                                                            | Find cards across lists and reuse named filters            |
| `webhook_manager`         | `get_all` · `create` · `update` · `delete`                                                                                                                                                                            | Admin-managed webhooks scoped to projects, boards or users |
| `card_membership_manager` | `get_all` · `get_users` · `create` · `delete`                                                                                                                                                                         | Assign/remove card members by **ID, email, or username**   |

</details>

`card_manager` with `action: "get_details"` includes an `attachments` array with read-only
metadata: attachment and card IDs, creator user ID, name, type, MIME type, size, download or link
URL, and timestamps. It does not download or return attachment contents.

### Planka 2.3 dashboard features

- **Board filters** — Call `mcp_kanban_board_filters` with `action: "filter"` and `boardId`. Combine `listIds`, `noMember`, `userIds` (card members or task assignees), `labelIds`, `excludedLabelIds`, and `search`. The default covers active and closed lists. Include archive or trash IDs explicitly to search those lists.
- **Named filters** — Use `save` with a `name`, `boardId`, and criteria. Use `filter` with the same name and board ID to run it. `get_saved` lists the board's filters and `delete` removes one by name. Filters last until the MCP process exits. Planka's browser saves its own filters locally.
- **Replies and mentions** — Pass `replyToId` to `comment_manager` when creating a comment on the same card. Planka replies mention the original author, who needs a username. Use `@username` in comments and card descriptions to tag board members. Include `cardId` when editing a comment with mentions.
- **Board settings** — Use `update_board` with `showCardCounter` to display card counts on list buttons and `defaultView` to select `kanban`, `grid`, or `list`. Use `card_manager` with `move`, the target `listId`, and `position` to reorder cards.
- **Scoped webhooks** — Administrators can create a webhook with `name`, `url`, and at least one of `projectId`, `boardId`, or `userId`. The user scope matches the account performing the action. Multiple scopes must all match. To remove a scope, send `null` for that field in an update. Removing the last scope requires `allowUnscoped: true` and makes the webhook instance-wide.

## Quick Start

### Set up with an AI agent

Paste this prompt into the AI app you want to connect to Planka, such as Claude,
Cursor, or Codex. Your assistant will guide you through setup.

```text
Help me connect this app to Planka so I can ask about my boards.
Follow https://raw.githubusercontent.com/goldpulpy/planka-v2-mcp/main/AGENT-SETUP.md
Ask me for the address I use to open Planka if you need it.
Choose a connection method for me unless I specify one.
Show me where to enter any secrets privately. Test the setup by listing my projects.
```

[Setup instructions for AI agents](./AGENT-SETUP.md)

### Start Planka and MCP with Docker Compose

For a local setup, download [docker-compose.yml](https://raw.githubusercontent.com/goldpulpy/planka-v2-mcp/main/docker-compose.yml) into an empty directory. Docker Compose v2 requires `MCP_AUTH_TOKEN` to start the stack. Generate a token once with `openssl rand -hex 32` and save it in a `.env` file beside the Compose file, replacing the placeholder below with your token.

```dotenv
MCP_AUTH_TOKEN=your_generated_token
```

You can also export `MCP_AUTH_TOKEN` in your shell. From the directory containing the Compose file, start the stack.

```sh
docker compose up --wait
```

- Open [Planka](http://localhost:3000) and sign in with `admin@example.com` and password `admin`.
- Connect your agent to `http://127.0.0.1:3001/mcp` using the [HTTP client configuration](#http-and-sse). Use port 3001 in the example and send the same `MCP_AUTH_TOKEN` as a bearer token. For legacy SSE, use `http://127.0.0.1:3001/sse`.
- Ask your agent to list your Planka projects. A fresh instance returns an empty list.

Both ports bind to loopback. If a port is busy, export `PLANKA_WEB_PORT` or `MCP_HTTP_PORT` before starting Compose and use the new port in the corresponding URL.

The local stack uses the development admin account by default. To use a dedicated agent, create the account in Planka, set `PLANKA_API_KEY` or both `PLANKA_AGENT_EMAIL` and `PLANKA_AGENT_PASSWORD` in a `.env` file beside the Compose file, and rerun `docker compose up --wait`. The MCP container connects to `http://planka:1337` internally.

Run `docker compose down` to stop the stack and preserve the database and uploaded files.

### Requirements

- A running Planka v2.x instance
- A dedicated Planka user account for your AI agent
- Node.js 18+ (if running locally)

### Authentication

> [!IMPORTANT]
> For Planka 2.0.0-rc.2, rc.3, and rc.4, use email and password. Leave `PLANKA_API_KEY` unset and configure
> `PLANKA_AGENT_EMAIL` and `PLANKA_AGENT_PASSWORD` along with `PLANKA_BASE_URL`.

API key support starts with stable Planka 2.0.0.

Set `PLANKA_BASE_URL` to your Planka instance URL and use **`PLANKA_API_KEY`** for authentication. The server gives the API key precedence when both methods are configured.

1. In Planka Administration, open **Users** and edit the dedicated agent account.
2. Open the **API Key** tab, create a key, and copy it when displayed.
3. Set `PLANKA_API_KEY` in your MCP client's environment using the examples below.

<details>
<summary><strong>Alternative authentication with email and password</strong></summary>

For instances without API key support, replace `PLANKA_API_KEY` with both `PLANKA_AGENT_EMAIL` and `PLANKA_AGENT_PASSWORD`. For accounts requiring interactive two-factor verification, use an API key.

When Planka requests terms acceptance, the server fetches the current terms and accepts them on behalf of the agent account. This includes first login and updated terms. Use password authentication only if you authorize that acceptance.

</details>

### Configure Your MCP Client

Use stdio when your agent launches the server locally. For a separately running server, use SSE at `/sse` or Streamable HTTP at `/mcp`, depending on client support. See [HTTP and SSE](#http-and-sse) for network connections and [Client Configuration Examples](#client-configuration-examples) for stdio.

The core config block is always:

```json
{
  "command": "npx",
  "args": ["-y", "@goldpulpy/planka-v2-mcp@latest"],
  "env": {
    "PLANKA_BASE_URL": "https://your-planka-instance.com",
    "PLANKA_API_KEY": "your-planka-api-key"
  }
}
```

<details>
<summary><strong>Alternative: run from a local build</strong></summary>

```json
{
  "command": "node",
  "args": ["/absolute/path/to/planka-v2-mcp/dist/index.js"],
  "env": {
    "PLANKA_BASE_URL": "https://your-planka-instance.com",
    "PLANKA_API_KEY": "your-planka-api-key"
  }
}
```

Useful when you're contributing to the server itself or need a pinned, offline build.

</details>

> [!TIP]
> Set `PLANKA_IGNORE_SSL` to `"true"` only for self-signed certs in trusted/local environments - leave it unset in production.

### HTTP and SSE

The server accepts both transports on one port. Choose **Streamable HTTP** at `http://127.0.0.1:3000/mcp` or **legacy SSE** at `http://127.0.0.1:3000/sse`. The SSE client discovers the POST endpoint at `/messages` automatically.

**Prebuilt Docker image** — If you already have Planka, run the [published MCP image](https://hub.docker.com/r/goldpulpy/planka-v2-mcp) with Docker. It starts in HTTP mode on container port 3000. Create a `.env` file with your Planka URL, [credentials](#authentication), and a separate `MCP_AUTH_TOKEN` generated by `openssl rand -hex 32`. All connected agents use the same Planka account and share saved filters.

```sh
docker pull goldpulpy/planka-v2-mcp:latest
docker run --rm --env-file .env -p 127.0.0.1:3000:3000 goldpulpy/planka-v2-mcp:latest
```

Set `PLANKA_BASE_URL` to an address reachable from the container. For Planka on the Docker Desktop host at port 3000, use `http://host.docker.internal:3000` and publish MCP on `127.0.0.1:3001:3000`. Use port 3001 in the agent URL. For agents on the same Docker network, use the container name and container port.

**Build from source** — From the repository root, use the same `.env` file to run a local build.

```sh
docker build -t planka-mcp .
docker run --rm --env-file .env -p 127.0.0.1:3000:3000 planka-mcp
```

**Agent configuration** — Send the token on every request, including SSE message posts. For clients that accept a URL and headers, use this server entry with your token.

```json
{
  "url": "http://127.0.0.1:3000/mcp",
  "headers": { "Authorization": "Bearer YOUR_MCP_AUTH_TOKEN" }
}
```

For Codex, set `MCP_AUTH_TOKEN` in the agent's environment and add this to `config.toml`.

```toml
[mcp_servers.planka]
url = "http://127.0.0.1:3000/mcp"
bearer_token_env_var = "MCP_AUTH_TOKEN"
```

**Local build** — After `npm run build`, run `node --env-file=.env dist/index.js --http` on Node.js 20.6 or newer. The server defaults to `MCP_HOST=127.0.0.1` and `MCP_PORT=3000`. The token is optional on loopback and required for other bind addresses, including the Docker default of `0.0.0.0`. For remote agents, use an HTTPS reverse proxy that forwards the Authorization header and streams SSE without buffering. The server rejects requests with a browser Origin header.

### Verify the Connection

Ask your agent something read-only first, e.g. _"List my Planka projects."_ If you get a real response back, you're wired up correctly.

## Client Configuration Examples

Most MCP clients share the exact same `mcpServers` JSON shape - only the config file location differs. Clients with a different format (Codex, Continue, Zed) get their own block below.

<details open>
<summary><strong>Standard <code>mcpServers</code> clients</strong> - Claude Desktop, Claude Code, Cursor, Windsurf, Cline, Antigravity</summary>
<br>

```json
{
  "mcpServers": {
    "planka-mcp": {
      "command": "npx",
      "args": ["-y", "@goldpulpy/planka-v2-mcp@latest"],
      "env": {
        "PLANKA_BASE_URL": "https://your-planka-instance.com",
        "PLANKA_API_KEY": "your-planka-api-key"
      }
    }
  }
}
```

Drop this block into the relevant config file:

| Client                | Config file                                                                                                                                     |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **Claude Desktop**    | macOS: `~/Library/Application Support/Claude/claude_desktop_config.json` · Windows: `%APPDATA%\Claude\claude_desktop_config.json`               |
| **Claude Code (CLI)** | `.mcp.json` in your project root (or `claude mcp add`, see below)                                                                               |
| **Cursor**            | `~/.cursor/mcp.json` (global) or `.cursor/mcp.json` (project)                                                                                   |
| **Windsurf**          | `~/.codeium/windsurf/mcp_config.json`                                                                                                           |
| **Cline** (VS Code)   | `cline_mcp_settings.json`, via **Cline → MCP Servers → Configure MCP Servers** (add `"disabled": false, "autoApprove": []` to the server entry) |
| **Antigravity**       | Via **Settings → MCP Servers → Add Server**, or its config file directly                                                                        |

> [!NOTE]
> Claude Code also supports adding the server via a one-liner instead of hand-editing JSON:
>
> ```bash
> claude mcp add planka-mcp \
>   --env PLANKA_BASE_URL=https://your-planka-instance.com \
>   --env PLANKA_API_KEY=your-planka-api-key \
>   -- npx -y @goldpulpy/planka-v2-mcp@latest
> ```

Restart the client after saving.

</details>

<details>
<summary><strong>Codex CLI</strong></summary>
<br>

Edit `~/.codex/config.toml`:

```toml
[mcp_servers.planka-mcp]
command = "npx"
args = ["-y", "@goldpulpy/planka-v2-mcp@latest"]

[mcp_servers.planka-mcp.env]
PLANKA_BASE_URL = "https://your-planka-instance.com"
PLANKA_API_KEY = "your-planka-api-key"
```

Or add it in one line:

```bash
codex mcp add planka-mcp -- npx -y @goldpulpy/planka-v2-mcp@latest
```

then set the `PLANKA_*` variables in the generated `[mcp_servers.planka-mcp.env]` block.

</details>

<details>
<summary><strong>Continue (VS Code / JetBrains extension)</strong></summary>
<br>

Add to `~/.continue/config.yaml`:

```yaml
mcpServers:
  - name: planka-mcp
    command: npx
    args:
      - -y
      - "@goldpulpy/planka-v2-mcp@latest"
    env:
      PLANKA_BASE_URL: https://your-planka-instance.com
      PLANKA_API_KEY: "your-planka-api-key"
```

</details>

<details>
<summary><strong>Zed</strong></summary>
<br>

Edit `~/.config/zed/settings.json` (macOS/Linux) or `%APPDATA%\Zed\settings.json` (Windows), or open it via **Cmd+Shift+P → "zed: open settings"**:

```json
{
  "context_servers": {
    "planka-mcp": {
      "source": "custom",
      "command": "npx",
      "args": ["-y", "@goldpulpy/planka-v2-mcp@latest"],
      "env": {
        "PLANKA_BASE_URL": "https://your-planka-instance.com",
        "PLANKA_API_KEY": "your-planka-api-key"
      }
    }
  }
}
```

`"source": "custom"` is required for manually-added servers (as opposed to ones installed via a Zed extension). Zed reloads the server automatically after saving - no editor restart needed.

</details>

<details>
<summary><strong>Any other MCP-compatible client</strong></summary>
<br>

For stdio clients that support `command` / `args` / `env`, use:

```bash
npx -y @goldpulpy/planka-v2-mcp@latest
```

with the URL and authentication variables set as shown above.

</details>

## Environment Variables

| Variable                |  Required   | Default | Description                                          |
| ----------------------- | :---------: | :-----: | ---------------------------------------------------- |
| `PLANKA_BASE_URL`       |     ✅      |    -    | Full URL of your Planka instance                     |
| `PLANKA_API_KEY`        |  Optional   |    -    | Preferred on stable Planka 2.0.0 and later           |
| `PLANKA_AGENT_EMAIL`    | Without key |    -    | Login email for the dedicated agent user             |
| `PLANKA_AGENT_PASSWORD` | Without key |    -    | Password for the agent user                          |
| `PLANKA_IGNORE_SSL`     |     ❌      | `false` | Skip SSL verification - self-signed/local certs only |

## Security

- Authentication is performed using a dedicated Planka user account.
- Credentials are supplied through environment variables only.
- The MCP server does not persist board data outside the running process.
- SSL certificate verification is enabled by default.
- `PLANKA_IGNORE_SSL=true` should only be used in trusted local or self-hosted environments.

## Troubleshooting

<details>
<summary><strong>The client can't see any tools / connection fails silently</strong></summary>
<br>

- Confirm `PLANKA_BASE_URL` has no trailing slash and is reachable from the machine running the MCP server (not just your browser).
- Check that the API key is active or that the agent credentials are valid. If both are set, check the key first.

</details>

<details>
<summary><strong>SSL / certificate errors</strong></summary>
<br>

- If your instance uses a self-signed certificate, set `"PLANKA_IGNORE_SSL": "true"`. Avoid this in production - prefer a valid certificate instead.

</details>

<details>
<summary><strong>Cards are created but checklists/subtasks aren't showing</strong></summary>
<br>

- Make sure the card type is `"project"` (the default). Cards created as `"story"` type don't expose Task Lists in the same way.

</details>

## Development

```bash
# Install dependencies
npm install

# Configure environment variables
cp .env.example .env

# Start the bundled Planka development instance
npm run planka:up

# Build the project
npm run build

# Run @modelcontextprotocol/inspector
npm run inspector
```

The development command starts only Planka and PostgreSQL for use with the local build.
The development instance requires Docker Compose and is available at
`http://localhost:3000` (login: `admin@example.com` / `admin`). Update `.env` with
that URL and a `PLANKA_API_KEY` created for your agent account. Stop the instance while preserving its data with `npm run planka:down`,
or stop it and delete its volumes with `npm run planka:clear`.

### End-to-end tests

Run `npm run test:e2e` with a local Planka 2.3.1 instance and admin credentials in `.env`.
The command builds the server, connects over MCP stdio, and exercises every advertised action.
It creates temporary test data, including a user and a scoped webhook, and verifies cleanup.

### Seed a Demo Board

The development-only seed command creates a representative board for local testing and
demonstrations. Install the project dependencies and configure `.env` with a reachable Planka v2
instance and set `PLANKA_BASE_URL` and `PLANKA_API_KEY` before running it. The [alternative login](#authentication) also works.

```bash
# Reuse or create the private "Demo Project", then create "Demo Board"
npm run seed

# Seed an existing project
npm run seed -- --project-id <project-id>

# Choose a different board name
npm run seed -- --project-id <project-id> --board-name "My Demo Board"

# Show all options
npm run seed -- --help
```

The board includes cards across the default workflow lists, descriptions, relative due dates,
Planka labels used as tags, task lists, completed and incomplete tasks, and comments. The command
prints the project ID, board ID, board name, and resource counts when it succeeds.

The seed command refuses to modify a project that already contains a board with the exact requested
name; use `--board-name` to choose another name. If an error occurs after board creation, the command
reports the failed stage and board ID and leaves the partially populated board available for
inspection. Delete that board in Planka before retrying with the same name.

The seed source and its separately compiled `.seed-dist/` output are development-only and are not
included in the MCP server build or published package.

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md) for details.

## Acknowledgements

This project is forked from [Navya-Tecnologia/planka-v2-mcp](https://github.com/Navya-Tecnologia/planka-v2-mcp), which builds on [bradrisse/kanban-mcp](https://github.com/bradrisse/kanban-mcp). Thanks to [@virapa](https://github.com/virapa) and [@bradrisse](https://github.com/bradrisse) for the foundation behind this codebase.

## License

Licensed under the MIT License. See [LICENSE](./LICENSE) for details.

<p align="center"><em>This project focuses exclusively on the MCP interface. For Planka server setup itself, see the <a href="https://docs.planka.cloud">official Planka documentation</a>.</em></p>
