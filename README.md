# med-lab-tools (MCP server)

Medical research lab tools as a harness-neutral [MCP](https://modelcontextprotocol.io) server (stdio). Research use only. Not for clinical decisions.

Tools: `lab_search`, `lab_runs`, `medgemma`, `txgemma`, `cellgemma`, `openfold3`, `boltz2`, `evo2`. Prompt: `lab_plan` (planning guidance). The server is a thin client for the med-lab gateway, so start that first (`npm run gateway` in the repo root) and set:

- `MEDLAB_API_KEY` (required)
- `MEDLAB_URL` (default `http://localhost:8787`)

No dependencies. Needs Node 20+. In the commands below, `<repo>` is your checkout of this repository.

## Claude Code

Plugin (tools plus the two lab skills):

```
export MEDLAB_API_KEY=...        # and MEDLAB_URL if the gateway is not local
claude --plugin-dir <repo>/med-lab-tools
```

Or only the MCP server, for all your projects:

```
claude mcp add med-lab --scope user -e MEDLAB_API_KEY=... -e MEDLAB_URL=http://localhost:8787 -- node <repo>/med-lab-tools/server/med-lab-mcp.mjs
```

## Codex

```
codex mcp add med-lab --env MEDLAB_API_KEY=... --env MEDLAB_URL=http://localhost:8787 -- node <repo>/med-lab-tools/server/med-lab-mcp.mjs
```

Or in `~/.codex/config.toml`:

```toml
[mcp_servers.med-lab]
command = "node"
args = ["<repo>/med-lab-tools/server/med-lab-mcp.mjs"]

[mcp_servers.med-lab.env]
MEDLAB_API_KEY = "..."
MEDLAB_URL = "http://localhost:8787"
```

## Any other MCP client (Cursor, Cline, Zed, Claude Desktop, ...)

```json
{ "mcpServers": { "med-lab": {
  "command": "node",
  "args": ["<repo>/med-lab-tools/server/med-lab-mcp.mjs"],
  "env": { "MEDLAB_API_KEY": "...", "MEDLAB_URL": "http://localhost:8787" }
} } }
```

## dsh (the med-lab app)

`dsh/lab-tools-plugin.ts` imports the same tool definitions (`src/tools.mjs`), so the app and MCP clients share one implementation. `npm start` loads it.

## Tests

- `npm test` (repo root): raw stdio JSON-RPC test, no dependencies.
- `npm install && npm run test:sdk` (this folder): official MCP SDK client.

## Skills

`skills/` holds `plan-and-verify` and `med-research`. Claude Code loads them with the plugin. Other harnesses: copy them to the harness's skills folder if it supports `SKILL.md`.
