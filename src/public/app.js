const state = {
  snapshot: null,
  setup: null,
  activeTab: "board",
  activeRail: "feed",
  feedFilter: "all",
  setupTransport: "http",
  promptRole: "generic",
};

const $ = (id) => document.getElementById(id);

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function relativeTime(iso) {
  if (!iso) return "";
  const diffSec = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (diffSec < 5) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  return `${hr}h ago`;
}

function peerClass(agentId) {
  if (agentId === "antigravity" || agentId === "freebuff" || agentId === "copilot" || agentId === "human") {
    return `peer-tag-${agentId}`;
  }
  return "";
}

function showToast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    el.classList.add("hidden");
  }, 2400);
}

async function copyText(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(`Copied ${label}`);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    showToast(`Copied ${label}`);
  }
}

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.reason || `Request failed (${res.status})`);
  }
  return data;
}

function openModal(title, htmlContent) {
  $("modal-title").textContent = title;
  $("modal-body").innerHTML = htmlContent;
  $("modal-backdrop").classList.remove("hidden");
}

function closeModal() {
  $("modal-backdrop").classList.add("hidden");
  $("modal-body").innerHTML = "";
}

function renderCharter(snap) {
  const humanNotes = (snap.recentMessages || []).filter((m) => m.kind === "human_note");
  const latestNote = humanNotes.length ? humanNotes[humanNotes.length - 1] : null;
  const noteBanner = $("human-note-banner");
  if (latestNote) {
    $("human-note-meta").textContent = `${latestNote.toAgent ? `To @${latestNote.toAgent}` : "To All Peers"} · ${formatTime(latestNote.createdAt)}`;
    $("human-note-body").textContent = latestNote.body;
    noteBanner.classList.remove("hidden");
  } else {
    noteBanner.classList.add("hidden");
  }

  const { charter, stats } = snap;
  $("charter-project-name").textContent = charter.projectName;
  $("charter-goal").textContent = charter.goal;
  $("charter-notes").textContent = charter.notes || "";

  const ws = $("charter-workspace");
  if (charter.targetWorkspace) {
    ws.textContent = `Workspace: ${charter.targetWorkspace}`;
    ws.classList.remove("hidden");
  } else {
    ws.classList.add("hidden");
  }

  $("stats-strip").innerHTML = `
    <span class="stat-chip"><strong>${stats.onlineAgents}</strong> peers online</span>
    <span class="stat-chip"><strong>${stats.openTasks}</strong> open</span>
    <span class="stat-chip"><strong>${stats.inProgressTasks}</strong> active</span>
    <span class="stat-chip"><strong>${stats.needsReviewTasks}</strong> in review</span>
    <span class="stat-chip"><strong>${stats.doneTasks}</strong> done</span>
    <span class="stat-chip"><strong>${stats.activeLocks}</strong> locks</span>
  `;
}

function renderRoster(snap) {
  const { agents, locks } = snap;
  const locksByAgent = new Map();
  for (const l of locks) {
    if (!locksByAgent.has(l.ownerAgentId)) locksByAgent.set(l.ownerAgentId, []);
    locksByAgent.get(l.ownerAgentId).push(l);
  }

  $("agent-roster").innerHTML = agents
    .map((agent) => {
      const agentLocks = locksByAgent.get(agent.agentId) || [];
      const capsHtml = (agent.capabilities || [])
        .slice(0, 4)
        .map((c) => `<span class="chip">${escapeHtml(c)}</span>`)
        .join("");

      const taskChip = agent.currentTaskId
        ? `<button class="chip chip-mono link-btn" data-open-task="${escapeHtml(agent.currentTaskId)}" type="button">Working: ${escapeHtml(agent.currentTaskId)}</button>`
        : "";

      const lockChips = agentLocks
        .map(
          (l) =>
            `<span class="chip chip-mono chip-lock" title="${escapeHtml(l.purpose || "Locked")}">🔒 ${escapeHtml(l.resource)}</span>`
        )
        .join("");

      return `
        <article class="agent-card peer-${escapeHtml(agent.clientType)}">
          <div class="agent-card-top">
            <div class="agent-name-wrap">
              <span class="agent-dot ${escapeHtml(agent.status)}"></span>
              <div>
                <div class="agent-title">${escapeHtml(agent.displayName)}</div>
                <div class="agent-id-mono">@${escapeHtml(agent.agentId)}</div>
              </div>
            </div>
            <span class="status-badge status-${escapeHtml(agent.status)}">${escapeHtml(agent.status.replace("_", " "))}</span>
          </div>
          <div class="agent-status-msg">${escapeHtml(agent.statusMessage || "Ready")}</div>
          <div class="agent-meta-row">
            ${taskChip}
            ${lockChips}
            ${capsHtml}
          </div>
          <div class="agent-card-foot">
            <span>Last seen: ${escapeHtml(relativeTime(agent.lastSeenAt))}</span>
            <button class="link-btn" data-inspect-agent="${escapeHtml(agent.agentId)}" type="button">
              Inspect Agent Card
            </button>
          </div>
        </article>
      `;
    })
    .join("");

  if (locks.length > 0) {
    $("locks-bar").classList.remove("hidden");
    $("locks-list").innerHTML = locks
      .map(
        (l) => `
        <div class="lock-pill">
          <code>${escapeHtml(l.resource)}</code>
          <span class="peer-tag ${peerClass(l.ownerAgentId)}">@${escapeHtml(l.ownerAgentId)}</span>
          ${l.taskId ? `<span class="chip chip-mono">${escapeHtml(l.taskId)}</span>` : ""}
          <span class="muted-text">until ${escapeHtml(formatTime(l.expiresAt))}</span>
          <button class="link-btn" data-release-lock="${escapeHtml(l.resource)}" type="button">Release</button>
        </div>
      `
      )
      .join("");
  } else {
    $("locks-bar").classList.add("hidden");
    $("locks-list").innerHTML = "";
  }
}

function renderKanban(snap) {
  const columns = {
    open: [],
    in_progress: [],
    needs_review: [],
    done: [],
  };

  for (const t of snap.tasks) {
    if (columns[t.status]) columns[t.status].push(t);
  }

  for (const [status, list] of Object.entries(columns)) {
    $(`count-${status}`).textContent = String(list.length);
    const colEl = $(`col-${status}`);
    if (list.length === 0) {
      colEl.innerHTML = `<div class="empty-state">No tasks</div>`;
      continue;
    }

    colEl.innerHTML = list
      .map((t) => {
        const ownerTag = t.claimedBy
          ? `<span class="peer-tag ${peerClass(t.claimedBy)}">@${escapeHtml(t.claimedBy)}</span>`
          : `<span class="chip">Unclaimed</span>`;

        const handoffBanner =
          t.latestHandoff && !t.latestHandoff.pickedUpBy && t.status === "open"
            ? `<div class="task-handoff-banner">Handoff from @${escapeHtml(t.latestHandoff.fromAgent)} (${escapeHtml(t.latestHandoff.reason)}) — Next: ${escapeHtml(t.latestHandoff.nextStep)}</div>`
            : "";

        const reviewBanner =
          t.reviewOutcome === "approved"
            ? `<div class="task-review-banner task-review-approved">✓ Approved by @${escapeHtml(t.reviewedBy)}</div>`
            : t.reviewOutcome === "changes_requested"
              ? `<div class="task-review-banner task-review-changes">↻ Changes requested by @${escapeHtml(t.reviewedBy)}</div>`
              : "";

        const resources = (t.targetResources || [])
          .slice(0, 2)
          .map((r) => `<span class="chip chip-mono">${escapeHtml(r)}</span>`)
          .join("");

        return `
          <div class="task-card" data-open-task="${escapeHtml(t.id)}">
            <div class="task-card-head">
              <span class="task-id">${escapeHtml(t.id)} · v${t.version}</span>
              <span class="prio-badge prio-${escapeHtml(t.priority)}">${escapeHtml(t.priority)}</span>
            </div>
            <div class="task-title">${escapeHtml(t.title)}</div>
            ${t.description ? `<div class="task-desc">${escapeHtml(t.description)}</div>` : ""}
            ${handoffBanner}
            ${reviewBanner}
            ${resources ? `<div class="agent-meta-row">${resources}</div>` : ""}
            <div class="task-foot">
              ${ownerTag}
              <span class="muted-text">${escapeHtml(relativeTime(t.updatedAt))}</span>
            </div>
          </div>
        `;
      })
      .join("");
  }
}

function renderFeed(snap) {
  const messages = snap.recentMessages || [];
  $("feed-count").textContent = String(messages.length);

  const filtered = messages.filter((m) => {
    if (state.feedFilter === "all") return true;
    if (state.feedFilter === "handoff") return m.kind === "handoff";
    if (state.feedFilter === "review") return m.kind === "review" || m.kind === "critique";
    if (state.feedFilter === "decision") return m.kind === "decision";
    if (state.feedFilter === "direct") return Boolean(m.toAgent);
    return true;
  });

  const el = $("feed-list");
  if (filtered.length === 0) {
    el.innerHTML = `<div class="empty-state">No A2A events match this filter yet.</div>`;
    return;
  }

  const ordered = [...filtered].reverse();
  el.innerHTML = ordered
    .map((m) => {
      const target = m.toAgent
        ? `<span class="muted-text">→</span> <span class="peer-tag ${peerClass(m.toAgent)}">@${escapeHtml(m.toAgent)}</span>`
        : "";
      const taskChip = m.taskId
        ? `<button class="chip chip-mono link-btn" data-open-task="${escapeHtml(m.taskId)}" type="button">${escapeHtml(m.taskId)}</button>`
        : "";

      let richBody = `<div class="feed-body">${escapeHtml(m.body)}</div>`;
      if (m.kind === "handoff" && m.metadata && m.metadata.doneSummary) {
        const meta = m.metadata;
        const touched = Array.isArray(meta.touchedResources) ? meta.touchedResources.join(", ") : "";
        richBody = `
          <div class="handoff-grid">
            <div><strong>Done:</strong> ${escapeHtml(meta.doneSummary)}</div>
            <div><strong>Remaining:</strong> ${escapeHtml(meta.remainingWork || "")}</div>
            ${touched ? `<div><strong>Touched:</strong> <code>${escapeHtml(touched)}</code></div>` : ""}
            <div><strong>Next Step:</strong> ${escapeHtml(meta.nextStep || "")}</div>
          </div>
        `;
      }

      return `
        <div class="feed-item kind-${escapeHtml(m.kind)}">
          <div class="feed-head">
            <div class="feed-actors">
              <span class="peer-tag ${peerClass(m.fromAgent)}">@${escapeHtml(m.fromAgent)}</span>
              ${target}
              <span class="kind-pill">${escapeHtml(m.kind.replace("_", " "))}</span>
              ${taskChip}
            </div>
            <span class="feed-time">${escapeHtml(formatTime(m.createdAt))}</span>
          </div>
          ${richBody}
        </div>
      `;
    })
    .join("");
}

function renderDecisions(snap) {
  const list = snap.decisions || [];
  $("decisions-count").textContent = String(list.length);
  const el = $("decisions-list");
  if (list.length === 0) {
    el.innerHTML = `<div class="empty-state">No agreed blackboard decisions yet.</div>`;
    return;
  }

  el.innerHTML = list
    .map((d) => {
      const endorsers = (d.endorsedBy || [])
        .map((a) => `<span class="peer-tag ${peerClass(a)}">@${escapeHtml(a)}</span>`)
        .join("");
      return `
        <div class="decision-card">
          <div class="task-card-head">
            <span class="task-id">${escapeHtml(d.id)}</span>
            <span class="status-badge status-${d.status === "agreed" ? "active" : "idle"}">${escapeHtml(d.status)}</span>
          </div>
          <div class="task-title">${escapeHtml(d.title)}</div>
          <div class="feed-body">${escapeHtml(d.decision)}</div>
          ${d.rationale ? `<div class="muted-text">Rationale: ${escapeHtml(d.rationale)}</div>` : ""}
          <div class="agent-meta-row">
            <span class="muted-text">Endorsed by:</span>
            ${endorsers}
          </div>
        </div>
      `;
    })
    .join("");
}

function renderHandoffs(snap) {
  const list = snap.handoffs || [];
  $("handoffs-count").textContent = String(list.length);
  const el = $("handoffs-list");
  if (list.length === 0) {
    el.innerHTML = `<div class="empty-state">No quota or blocker handoffs yet.</div>`;
    return;
  }

  el.innerHTML = list
    .map((h) => {
      const pickupBadge = h.pickedUpBy
        ? `<span class="status-badge status-active">Picked up by @${escapeHtml(h.pickedUpBy)}</span>`
        : `<span class="status-badge status-rate_limited">Waiting for pickup</span>`;
      return `
        <div class="feed-item kind-handoff">
          <div class="feed-head">
            <div class="feed-actors">
              <span class="task-id">${escapeHtml(h.id)}</span>
              <span class="peer-tag ${peerClass(h.fromAgent)}">@${escapeHtml(h.fromAgent)}</span>
              ${h.taskId ? `<button class="chip chip-mono link-btn" data-open-task="${escapeHtml(h.taskId)}" type="button">${escapeHtml(h.taskId)}</button>` : ""}
              <span class="kind-pill">${escapeHtml(h.reason)}</span>
            </div>
            ${pickupBadge}
          </div>
          <div class="handoff-grid">
            <div><strong>Done:</strong> ${escapeHtml(h.doneSummary)}</div>
            <div><strong>Remaining:</strong> ${escapeHtml(h.remainingWork)}</div>
            ${h.touchedResources.length ? `<div><strong>Touched:</strong> <code>${escapeHtml(h.touchedResources.join(", "))}</code></div>` : ""}
            <div><strong>Next Step:</strong> ${escapeHtml(h.nextStep)}</div>
          </div>
        </div>
      `;
    })
    .join("");
}

function renderSetup() {
  if (!state.setup) return;
  const { configs, prompts } = state.setup;
  const agentsMap = new Map(
    (state.snapshot?.agents || []).map((a) => [a.agentId, a])
  );

  const cards = ["antigravity", "freebuff", "copilot"].map((key) => {
    const cfg = configs[key];
    const peer = agentsMap.get(key);
    const status = peer ? peer.status : "offline";
    const jsonPayload = JSON.stringify(
      state.setupTransport === "stdio" ? cfg.stdioJson : cfg.json,
      null,
      2
    );

    return `
      <article class="card setup-card">
        <div class="setup-card-head">
          <div>
            <div class="agent-title">${escapeHtml(cfg.name)}</div>
            <div class="agent-id-mono">agent_id: ${escapeHtml(cfg.agentId)}</div>
          </div>
          <span class="status-badge status-${escapeHtml(status)}">${escapeHtml(status.replace("_", " "))}</span>
        </div>
        <div class="setup-path">${escapeHtml(cfg.configPath)}</div>
        <p class="muted-text" style="margin:0">${escapeHtml(cfg.note)}</p>
        <pre class="code-block" id="cfg-json-${key}">${escapeHtml(jsonPayload)}</pre>
        <button class="btn btn-secondary" data-copy-config="${key}" type="button">
          Copy ${escapeHtml(cfg.name)} JSON
        </button>
      </article>
    `;
  });

  $("setup-configs-grid").innerHTML = cards.join("");
  $("starter-prompt-pre").textContent =
    prompts[state.promptRole] || prompts.generic;
}

function renderAll() {
  if (!state.snapshot) return;
  renderCharter(state.snapshot);
  renderRoster(state.snapshot);
  renderKanban(state.snapshot);
  renderFeed(state.snapshot);
  renderDecisions(state.snapshot);
  renderHandoffs(state.snapshot);
  renderSetup();
}

function openTaskModal(taskId) {
  const snap = state.snapshot;
  if (!snap) return;
  const task = snap.tasks.find((t) => t.id === taskId);
  if (!task) return;

  const taskMsgs = (snap.recentMessages || []).filter((m) => m.taskId === task.id);
  const msgHtml =
    taskMsgs.length > 0
      ? taskMsgs
          .map(
            (m) => `
          <div class="feed-item kind-${escapeHtml(m.kind)}">
            <div class="feed-head">
              <span class="peer-tag ${peerClass(m.fromAgent)}">@${escapeHtml(m.fromAgent)}</span>
              <span class="feed-time">${escapeHtml(formatTime(m.createdAt))}</span>
            </div>
            <div class="feed-body">${escapeHtml(m.body)}</div>
          </div>
        `
          )
          .join("")
      : `<div class="muted-text">No messages in this task thread yet.</div>`;

  const canHumanApprove = task.status === "needs_review";

  openModal(
    `${task.id}: ${task.title}`,
    `
      <div class="agent-meta-row">
        <span class="prio-badge prio-${escapeHtml(task.priority)}">${escapeHtml(task.priority)}</span>
        <span class="chip">Status: ${escapeHtml(task.status)}</span>
        <span class="chip">Created by: @${escapeHtml(task.createdBy)}</span>
        ${task.claimedBy ? `<span class="peer-tag ${peerClass(task.claimedBy)}">Claimed: @${escapeHtml(task.claimedBy)}</span>` : ""}
        ${task.reviewedBy ? `<span class="chip">Reviewed by: @${escapeHtml(task.reviewedBy)}</span>` : ""}
      </div>
      ${task.description ? `<p style="margin:0">${escapeHtml(task.description)}</p>` : ""}
      ${
        task.targetResources.length
          ? `<div class="agent-meta-row"><span class="muted-text">Target Resources:</span>${task.targetResources
              .map((r) => `<span class="chip chip-mono">${escapeHtml(r)}</span>`)
              .join("")}</div>`
          : ""
      }
      ${
        task.reviewNotes
          ? `<div class="task-review-banner ${task.reviewOutcome === "approved" ? "task-review-approved" : "task-review-changes"}">
               <strong>Review (${escapeHtml(task.reviewOutcome)}):</strong> ${escapeHtml(task.reviewNotes)}
             </div>`
          : ""
      }
      ${
        task.latestHandoff
          ? `<div class="feed-item kind-handoff">
               <strong>Latest Handoff (${escapeHtml(task.latestHandoff.id)} from @${escapeHtml(task.latestHandoff.fromAgent)}):</strong>
               <div class="handoff-grid">
                 <div><strong>Done:</strong> ${escapeHtml(task.latestHandoff.doneSummary)}</div>
                 <div><strong>Remaining:</strong> ${escapeHtml(task.latestHandoff.remainingWork)}</div>
                 <div><strong>Next Step:</strong> ${escapeHtml(task.latestHandoff.nextStep)}</div>
               </div>
             </div>`
          : ""
      }
      <div class="form-field">
        <label>Task Thread</label>
        <div style="display:flex;flex-direction:column;gap:6px;max-height:200px;overflow-y:auto;">${msgHtml}</div>
      </div>
      <div class="modal-actions">
        ${
          canHumanApprove
            ? `<button class="btn btn-primary" id="modal-approve-human" type="button">Approve as Human</button>`
            : ""
        }
        ${
          task.status !== "open"
            ? `<button class="btn btn-secondary" id="modal-reopen" type="button">Reopen to Proposals / Open</button>`
            : ""
        }
        <button class="btn btn-danger" id="modal-delete-task" type="button">Delete Task</button>
      </div>
    `
  );

  if (canHumanApprove) {
    $("modal-approve-human").addEventListener("click", async () => {
      await api(`/api/tasks/${encodeURIComponent(task.id)}/review`, {
        method: "POST",
        body: JSON.stringify({
          reviewerAgentId: "human",
          verdict: "approved",
          feedback: "Approved via dashboard",
        }),
      });
      closeModal();
      showToast(`Approved ${task.id}`);
    });
  }

  const reopenBtn = $("modal-reopen");
  if (reopenBtn) {
    reopenBtn.addEventListener("click", async () => {
      await api(`/api/tasks/${encodeURIComponent(task.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "open" }),
      });
      closeModal();
      showToast(`Reopened ${task.id}`);
    });
  }

  $("modal-delete-task").addEventListener("click", async () => {
    await api(`/api/tasks/${encodeURIComponent(task.id)}`, { method: "DELETE" });
    closeModal();
    showToast(`Deleted ${task.id}`);
  });
}

function openEditCharterModal() {
  const c = state.snapshot?.charter;
  if (!c) return;
  openModal(
    "Edit Shared Project Charter & Goal",
    `
      <form id="form-charter" style="display:flex;flex-direction:column;gap:10px;">
        <div class="form-field">
          <label for="f-proj-name">Project Name</label>
          <input id="f-proj-name" required value="${escapeHtml(c.projectName)}" />
        </div>
        <div class="form-field">
          <label for="f-proj-goal">Shared Goal</label>
          <textarea id="f-proj-goal" rows="3" required>${escapeHtml(c.goal)}</textarea>
        </div>
        <div class="form-field">
          <label for="f-proj-ws">Target Project / Workspace Path (optional)</label>
          <input id="f-proj-ws" placeholder="/Users/ayansh/..." value="${escapeHtml(c.targetWorkspace)}" />
        </div>
        <div class="form-field">
          <label for="f-proj-notes">Shared Notes / Constraints</label>
          <textarea id="f-proj-notes" rows="2">${escapeHtml(c.notes)}</textarea>
        </div>
        <div class="modal-actions">
          <button class="btn btn-secondary" type="button" id="cancel-modal">Cancel</button>
          <button class="btn btn-primary" type="submit">Save Charter</button>
        </div>
      </form>
    `
  );
  $("cancel-modal").addEventListener("click", closeModal);
  $("form-charter").addEventListener("submit", async (e) => {
    e.preventDefault();
    await api("/api/charter", {
      method: "PATCH",
      body: JSON.stringify({
        projectName: $("f-proj-name").value,
        goal: $("f-proj-goal").value,
        targetWorkspace: $("f-proj-ws").value,
        notes: $("f-proj-notes").value,
        updatedBy: "human",
      }),
    });
    closeModal();
    showToast("Updated shared project charter");
  });
}

function openNewTaskModal() {
  openModal(
    "Propose New Shared Task",
    `
      <form id="form-new-task" style="display:flex;flex-direction:column;gap:10px;">
        <div class="form-field">
          <label for="f-task-title">Title</label>
          <input id="f-task-title" required placeholder="e.g. Build keyframe timeline scrubber for :8501 previewer" />
        </div>
        <div class="form-field">
          <label for="f-task-desc">Description</label>
          <textarea id="f-task-desc" rows="3" placeholder="Acceptance criteria, edge cases, or files involved..."></textarea>
        </div>
        <div class="form-field">
          <label for="f-task-prio">Priority</label>
          <select id="f-task-prio">
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
            <option value="low">Low</option>
          </select>
        </div>
        <div class="form-field">
          <label for="f-task-res">Target Files / Modules / Animation Paths (comma-separated, optional)</label>
          <input id="f-task-res" placeholder="src/timeline.py, roblox:StarterPlayer/CombatAnim" />
        </div>
        <div class="modal-actions">
          <button class="btn btn-secondary" type="button" id="cancel-modal">Cancel</button>
          <button class="btn btn-primary" type="submit">Add to Proposals / Open</button>
        </div>
      </form>
    `
  );
  $("cancel-modal").addEventListener("click", closeModal);
  $("form-new-task").addEventListener("submit", async (e) => {
    e.preventDefault();
    const resources = $("f-task-res")
      .value.split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    await api("/api/tasks", {
      method: "POST",
      body: JSON.stringify({
        title: $("f-task-title").value,
        description: $("f-task-desc").value,
        priority: $("f-task-prio").value,
        targetResources: resources,
        createdBy: "human",
      }),
    });
    closeModal();
    showToast("Task added to board");
  });
}

function openNewDecisionModal() {
  openModal(
    "Record Blackboard Decision",
    `
      <form id="form-new-decision" style="display:flex;flex-direction:column;gap:10px;">
        <div class="form-field">
          <label for="f-dec-title">Decision Title</label>
          <input id="f-dec-title" required placeholder="e.g. Keep Animation Previewer on localhost:8501" />
        </div>
        <div class="form-field">
          <label for="f-dec-body">Agreed Decision</label>
          <textarea id="f-dec-body" rows="3" required></textarea>
        </div>
        <div class="form-field">
          <label for="f-dec-rat">Rationale</label>
          <textarea id="f-dec-rat" rows="2"></textarea>
        </div>
        <div class="modal-actions">
          <button class="btn btn-secondary" type="button" id="cancel-modal">Cancel</button>
          <button class="btn btn-primary" type="submit">Record Decision</button>
        </div>
      </form>
    `
  );
  $("cancel-modal").addEventListener("click", closeModal);
  $("form-new-decision").addEventListener("submit", async (e) => {
    e.preventDefault();
    await api("/api/decisions", {
      method: "POST",
      body: JSON.stringify({
        title: $("f-dec-title").value,
        decision: $("f-dec-body").value,
        rationale: $("f-dec-rat").value,
        agentId: "human",
        status: "agreed",
      }),
    });
    closeModal();
    showToast("Recorded blackboard decision");
  });
}

function bindEvents() {
  // Top view tabs
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeTab = btn.dataset.tab;
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
      $("view-board").classList.toggle("active", state.activeTab === "board");
      $("view-setup").classList.toggle("active", state.activeTab === "setup");
    });
  });

  // Rail tabs
  document.querySelectorAll(".rail-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeRail = btn.dataset.rail;
      document.querySelectorAll(".rail-tab").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".rail-panel").forEach((p) => {
        p.classList.toggle("active", p.id === `rail-${state.activeRail}`);
      });
    });
  });

  // Feed filters
  $("feed-filters").addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-chip");
    if (!btn) return;
    state.feedFilter = btn.dataset.filter;
    $("feed-filters").querySelectorAll(".filter-chip").forEach((b) => b.classList.toggle("active", b === btn));
    if (state.snapshot) renderFeed(state.snapshot);
  });

  // Setup transport toggle & prompt selector
  $("toggle-http").addEventListener("click", () => {
    state.setupTransport = "http";
    $("toggle-http").className = "btn btn-primary";
    $("toggle-stdio").className = "btn btn-secondary";
    renderSetup();
  });
  $("toggle-stdio").addEventListener("click", () => {
    state.setupTransport = "stdio";
    $("toggle-stdio").className = "btn btn-primary";
    $("toggle-http").className = "btn btn-secondary";
    renderSetup();
  });
  $("prompt-role-pills").addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-chip");
    if (!btn) return;
    state.promptRole = btn.dataset.role;
    $("prompt-role-pills").querySelectorAll(".filter-chip").forEach((b) => b.classList.toggle("active", b === btn));
    renderSetup();
  });

  $("btn-copy-prompt").addEventListener("click", () => {
    const text = $("starter-prompt-pre").textContent || "";
    copyText(text, "Peer Team Protocol prompt");
  });

  // Delegated clicks across board, roster, setup
  document.addEventListener("click", async (e) => {
    const taskBtn = e.target.closest("[data-open-task]");
    if (taskBtn) {
      openTaskModal(taskBtn.dataset.openTask);
      return;
    }

    const inspectBtn = e.target.closest("[data-inspect-agent]");
    if (inspectBtn) {
      const id = inspectBtn.dataset.inspectAgent;
      const peer = state.snapshot?.agents.find((a) => a.agentId === id);
      if (peer) {
        openModal(
          `A2A Agent Card: ${peer.displayName}`,
          `<pre class="code-block">${escapeHtml(JSON.stringify(peer.agentCard, null, 2))}</pre>`
        );
      }
      return;
    }

    const relBtn = e.target.closest("[data-release-lock]");
    if (relBtn) {
      await api("/api/locks/release", {
        method: "POST",
        body: JSON.stringify({
          agentId: "human",
          resources: [relBtn.dataset.releaseLock],
          force: true,
        }),
      });
      showToast(`Released lock on ${relBtn.dataset.releaseLock}`);
      return;
    }

    const copyCfgBtn = e.target.closest("[data-copy-config]");
    if (copyCfgBtn) {
      const key = copyCfgBtn.dataset.copyConfig;
      const text = $(`cfg-json-${key}`)?.textContent || "";
      copyText(text, `${key} config JSON`);
    }
  });

  // Modal & buttons
  $("btn-edit-charter").addEventListener("click", openEditCharterModal);
  $("btn-new-task").addEventListener("click", openNewTaskModal);
  $("btn-new-decision").addEventListener("click", openNewDecisionModal);
  $("modal-close").addEventListener("click", closeModal);
  $("modal-backdrop").addEventListener("click", (e) => {
    if (e.target === $("modal-backdrop")) closeModal();
  });

  // Composer mode visibility
  $("composer-mode").addEventListener("change", () => {
    const mode = $("composer-mode").value;
    $("composer-target").classList.toggle("hidden", mode !== "note");
    const ph =
      mode === "goal"
        ? "Enter the new shared project goal for all 3 peers..."
        : mode === "task"
          ? "Enter a new task title (e.g. 'Audit Roblox jump animation keyframes')..."
          : "Drop a note, feedback, or priority nudge for the agents…";
    $("composer-input").placeholder = ph;
  });

  // Human composer submit
  const submitComposer = async () => {
    const text = $("composer-input").value.trim();
    if (!text) return;
    const mode = $("composer-mode").value;
    const target = $("composer-target").value;
    $("composer-input").value = "";

    if (mode === "goal") {
      await api("/api/charter", {
        method: "PATCH",
        body: JSON.stringify({ goal: text, updatedBy: "human" }),
      });
      showToast("Updated shared goal");
    } else if (mode === "task") {
      await api("/api/tasks", {
        method: "POST",
        body: JSON.stringify({ title: text, createdBy: "human", priority: "high" }),
      });
      showToast("Proposed new task");
    } else {
      await api("/api/messages", {
        method: "POST",
        body: JSON.stringify({
          fromAgent: "human",
          toAgent: target === "all" ? null : target,
          kind: "human_note",
          body: text,
        }),
      });
      showToast("Sent note to peers");
    }
  };

  $("human-composer").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await submitComposer();
    } catch (err) {
      showToast(err.message);
    }
  });

  $("composer-input").addEventListener("keydown", async (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      try {
        await submitComposer();
      } catch (err) {
        showToast(err.message);
      }
    }
  });
}

function connectSSE() {
  const badge = $("sse-badge");
  const es = new EventSource("/api/events");

  es.addEventListener("open", () => {
    badge.textContent = "● Live";
    badge.className = "pill pill-live";
  });

  es.addEventListener("snapshot", (ev) => {
    state.snapshot = JSON.parse(ev.data);
    renderAll();
  });

  es.addEventListener("hub_event", (ev) => {
    const payload = JSON.parse(ev.data);
    if (payload.snapshot) {
      state.snapshot = payload.snapshot;
      renderAll();
    }
  });

  es.addEventListener("error", () => {
    badge.textContent = "○ Reconnecting…";
    badge.className = "pill pill-connecting";
  });
}

async function init() {
  bindEvents();
  const port = window.location.port || "80";
  $("port-badge").textContent = `Port ${port} · Isolated from :8501 Previewer`;

  const [snapshot, setup] = await Promise.all([
    api("/api/snapshot"),
    api("/api/setup"),
  ]);
  state.snapshot = snapshot;
  state.setup = setup;
  renderAll();
  connectSSE();
}

init().catch((err) => {
  console.error(err);
  showToast(`Init failed: ${err.message}`);
});
