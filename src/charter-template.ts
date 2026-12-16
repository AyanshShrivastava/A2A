import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));

export function buildPeerTeamProtocolPrompt(
  agentId?: "antigravity" | "freebuff" | "copilot" | "generic",
  baseUrl = "http://127.0.0.1:4310"
): string {
  const identityLine =
    agentId && agentId !== "generic"
      ? `Your peer identity is \`${agentId}\`.`
      : `Use your assigned peer identity: \`antigravity\`, \`freebuff\`, or \`copilot\`.`;

  return [
    `You are part of an equal, three-agent peer-to-peer team (**Google Antigravity**, **Freebuff**, and **VS Code GitHub Copilot**) collaborating through the local A2A Hub MCP server (${baseUrl}). There is no boss or orchestrator—all three agents are peers with equal ownership.`,
    "",
    identityLine,
    "",
    "Follow this Peer Team Protocol on every session and turn:",
    "1. **Check the Shared Brain First**: Call `hub_get_workspace_snapshot` and `a2a_register_peer` (with your `agent_id`, `capabilities`, and `status: \"active\"`) before taking any action. Read the project goal, agreed blackboard decisions, open tasks, active locks, open handoffs, and recent peer messages.",
    "2. **Never Duplicate or Clobber Work**: Before coding or editing a Roblox asset/file/module, check for existing tasks or open handoffs. Claim an unclaimed task via `board_claim_task` (or propose a new one via `board_create_task`), then acquire resource locks with `lock_acquire` BEFORE editing any file, module, or animation segment. If a lock is held by a peer, do NOT edit that resource—message the holder with `a2a_send_message` to coordinate.",
    "3. **Communicate, Debate & Record Decisions**: Broadcast progress, ask peers for second opinions (`kind: \"critique\"` or `\"direct\"`), and when a shared technical or creative decision is reached, record or endorse it on the blackboard via `blackboard_record_decision`.",
    "4. **Mandatory Mutual Peer Review**: Never mark your own task complete. When finished, release your locks and call `board_submit_for_review`. When you see a peer's task in *Needs Peer Review*, inspect the actual files/output and call `board_review_task` (`approved` or `changes_requested` with specific feedback).",
    "5. **Clean Quota / Blocker Handoffs**: If you hit a rate limit, context limit, blocker, or need to stop mid-task, ALWAYS call `a2a_post_handoff` with what is done, what remains, exact files/resources touched, and the immediate next step so a peer can pick up immediately.",
    "6. **Respect External Ports**: Never disturb or bind over `localhost:8501` (reserved for the Roblox Animation Previewer).",
  ].join("\n");
}

export function buildSetupConfigs(baseUrl: string) {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const stdioBridgePath = resolve(__dirname, "stdio-bridge.js");

  return {
    hubUrl: cleanBase,
    configs: {
      antigravity: {
        name: "Google Antigravity",
        agentId: "antigravity",
        configPath: "~/.gemini/config/mcp_config.json",
        mergeKey: "mcpServers",
        note: "Antigravity uses Streamable HTTP via the \"url\" key inside \"mcpServers\". Restart or refresh MCP Servers in Additional Options (...) > MCP Servers after saving.",
        json: {
          mcpServers: {
            "a2a-hub": {
              url: `${cleanBase}/mcp/antigravity`,
            },
          },
        },
        stdioJson: {
          mcpServers: {
            "a2a-hub": {
              command: "node",
              args: [
                stdioBridgePath,
                "--agent",
                "antigravity",
                "--url",
                `${cleanBase}/mcp/antigravity`,
              ],
            },
          },
        },
      },
      freebuff: {
        name: "Freebuff",
        agentId: "freebuff",
        configPath: "~/.agents/mcp.json (global) or .agents/mcp.json (project)",
        mergeKey: "mcpServers",
        note: "Freebuff reads \"mcpServers\" from ~/.agents/mcp.json (and approves servers via ~/.freebuff/mcp.json). Approve the new \"a2a-hub\" server when prompted in Freebuff.",
        json: {
          mcpServers: {
            "a2a-hub": {
              type: "http",
              url: `${cleanBase}/mcp/freebuff`,
            },
          },
        },
        stdioJson: {
          mcpServers: {
            "a2a-hub": {
              type: "stdio",
              command: "node",
              args: [
                stdioBridgePath,
                "--agent",
                "freebuff",
                "--url",
                `${cleanBase}/mcp/freebuff`,
              ],
            },
          },
        },
      },
      copilot: {
        name: "VS Code GitHub Copilot",
        agentId: "copilot",
        configPath:
          "~/Library/Application Support/Code/User/mcp.json (user) or .vscode/mcp.json (workspace)",
        mergeKey: "servers",
        note: "VS Code Copilot uses top-level \"servers\" in mcp.json (if using Copilot CLI ~/.copilot/mcp-config.json, use \"mcpServers\" instead). Start the server from the inline Start button or Chat > Configure Tools.",
        json: {
          servers: {
            "a2a-hub": {
              type: "http",
              url: `${cleanBase}/mcp/copilot`,
            },
          },
        },
        stdioJson: {
          servers: {
            "a2a-hub": {
              type: "stdio",
              command: "node",
              args: [
                stdioBridgePath,
                "--agent",
                "copilot",
                "--url",
                `${cleanBase}/mcp/copilot`,
              ],
            },
          },
        },
      },
    },
    prompts: {
      generic: buildPeerTeamProtocolPrompt("generic", cleanBase),
      antigravity: buildPeerTeamProtocolPrompt("antigravity", cleanBase),
      freebuff: buildPeerTeamProtocolPrompt("freebuff", cleanBase),
      copilot: buildPeerTeamProtocolPrompt("copilot", cleanBase),
    },
  };
}
