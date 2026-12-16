# Local Peer-to-Peer A2A Collaboration Hub

A 100% local, zero-cost **Agent-to-Agent (A2A) & MCP collaboration hub** that lets **Google Antigravity**, **Freebuff**, and **VS Code GitHub Copilot** collaborate as an equal three-agent team on the same project.

## Architecture
- **Single local Node.js + TypeScript server** (`http://127.0.0.1:4310` by default — isolated from your `localhost:8501` Roblox Animation Previewer).
- **Persistent local SQLite store (`WAL` mode + `BEGIN IMMEDIATE` transactions)** in `data/a2a-hub.db` so task claiming and lock acquisition are atomic and race-free across simultaneous requests.
- **Unified MCP Streamable HTTP Endpoints**:
  - `http://127.0.0.1:4310/mcp/antigravity`
  - `http://127.0.0.1:4310/mcp/freebuff`
  - `http://127.0.0.1:4310/mcp/copilot`
  - `http://127.0.0.1:4310/mcp` (generic endpoint with explicit `agent_id`)
- **Standard A2A Endpoints**:
  - `GET /.well-known/agent-card.json` (Hub Agent Card)
  - `GET /a2a/peers` & `GET /a2a/peers/:agentId/.well-known/agent-card.json`
  - `POST /a2a/v1` (JSON-RPC 2.0 `message/send`, `message/stream`, `tasks/get`, `tasks/cancel`, `peers/list`, `peers/register`)
- **Live Browser Dashboard** (`http://127.0.0.1:4310`) with real-time SSE updates, Peer Roster, Kanban Task Board, A2A Message Feed, Blackboard Decisions, Handoffs, Human-in-the-Loop controls, and One-Click Setup & Peer Charter.

## Launch Command

```bash
npm start --prefix /Users/ayansh/.gemini/antigravity/scratch/a2a-hub
```

Or run the launcher script directly:

```bash
/Users/ayansh/.gemini/antigravity/scratch/a2a-hub/start.sh
```

## Quick Connection Configs

Open **Setup & Peer Charter** in the dashboard (`http://127.0.0.1:4310`) to copy ready-to-paste JSON configs and the **Peer Team Protocol** starter prompt for:
- **Google Antigravity**: `~/.gemini/config/mcp_config.json` (`mcpServers`)
- **Freebuff**: `~/.agents/mcp.json` or `.agents/mcp.json` (`mcpServers`)
- **VS Code GitHub Copilot**: `~/Library/Application Support/Code/User/mcp.json` or `.vscode/mcp.json` (`servers`)
