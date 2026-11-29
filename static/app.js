// Universal Deadline Agent Web Dashboard Application

document.addEventListener('DOMContentLoaded', () => {
  if (window.lucide) {
    window.lucide.createIcons();
  }
  initTabs();
  initGlobalSearch();
  initSimulator();
  initModal();
  initConnectorModal();
  initSettings();
  loadAllData();
});

// ----------------- Tab Navigation -----------------

function switchTab(target) {
  const tabs = document.querySelectorAll('.nav-tab');
  tabs.forEach(t => {
    if (t.dataset.tab === target) {
      t.classList.add('active', 'text-white');
      t.classList.remove('text-zinc-400');
    } else {
      t.classList.remove('active', 'text-white');
      t.classList.add('text-zinc-400');
    }
  });

  document.querySelectorAll('.tab-view').forEach(view => {
    view.classList.add('hidden');
  });
  const activeView = document.getElementById(`view-${target}`);
  if (activeView) activeView.classList.remove('hidden');

  if (target === 'home') loadTasks();
  if (target === 'inbox') loadInbox();
  if (target === 'tasks') loadTasks();
  if (target === 'connectors') loadConnectors();
  if (target === 'audit') loadAuditLogs();
  if (target === 'settings') loadSettings();
}

function initTabs() {
  const tabs = document.querySelectorAll('.nav-tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => switchTab(tab.dataset.tab));
  });
}

function initGlobalSearch() {
  const input = document.getElementById('global-search');
  if (!input) return;

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      input.focus();
    }
  });

  input.addEventListener('input', () => {
    loadTasks(input.value.trim().toLowerCase());
  });
}

// ----------------- Data Loading -----------------

async function loadAllData() {
  await Promise.all([loadStats(), loadInbox(), loadTasks(), loadConnectors()]);
}

async function loadStats() {
  try {
    const res = await fetch('/v1/stats');
    if (!res.ok) return;
    const data = await res.json();
    document.getElementById('stat-pending').innerText = data.pending_confirmations;
    document.getElementById('stat-open').innerText = data.open_tasks;
    document.getElementById('stat-done').innerText = data.done_tasks;
    document.getElementById('nav-mode-badge').innerText = data.user_mode.replace('_', ' ');

    const inboxBadge = document.getElementById('tab-inbox-badge');
    if (data.pending_confirmations > 0) {
      inboxBadge.innerText = data.pending_confirmations;
      inboxBadge.classList.remove('hidden');
    } else {
      inboxBadge.classList.add('hidden');
    }

    document.getElementById('tab-tasks-badge').innerText = data.open_tasks;
  } catch (err) {
    console.error('Failed to load stats:', err);
  }
}

// ----------------- Tab 1: Review Inbox -----------------

async function loadInbox() {
  const container = document.getElementById('inbox-cards-list');
  try {
    const res = await fetch('/v1/confirmations');
    const cards = await res.json();

    if (!cards || cards.length === 0) {
      container.innerHTML = `
        <div class="obsidian-card text-center py-14 rounded-2xl">
          <i data-lucide="inbox" class="w-10 h-10 mx-auto text-zinc-400 mb-3"></i>
          <p class="text-base text-white font-semibold">All caught up!</p>
          <p class="text-xs text-zinc-500 mt-1">No pending confirmation cards awaiting review.</p>
        </div>
      `;
      if (window.lucide) window.lucide.createIcons();
      return;
    }

    container.innerHTML = cards.map(c => {
      const draft = c.draft || {};
      const confScore = Math.round((draft.confidence || 0.8) * 100);
      const confBadgeClass = confScore >= 85 ? 'badge-conf-high' : (confScore >= 50 ? 'badge-conf-mid' : 'badge-conf-low');
      const dueStr = draft.due_datetime ? new Date(draft.due_datetime).toLocaleString() : 'Date/time not specified';
      const ambiguitiesHtml = (draft.ambiguities && draft.ambiguities.length > 0)
        ? `<div class="mt-2 text-xs text-amber-300/80 bg-amber-500/10 p-2 rounded border border-amber-500/20">
             ⚠️ Ambiguity: ${draft.ambiguities.join(', ')}
           </div>`
        : '';

      return `
        <div class="bg-slate-800/40 border border-slate-700/60 rounded-xl p-5 hover:border-indigo-500/40 transition">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div class="flex items-center space-x-2">
                <span class="text-xs uppercase px-2 py-0.5 rounded font-semibold bg-indigo-500/20 text-indigo-300">${draft.type || 'deadline'}</span>
                <span class="text-xs px-2 py-0.5 rounded font-mono font-semibold ${confBadgeClass}">${confScore}% Confidence</span>
                <span class="text-xs text-slate-400">Action: <span class="text-slate-200 uppercase font-mono">${draft.action || 'create'}</span></span>
              </div>
              <h3 class="text-base font-bold text-white mt-2">${draft.title || 'Untitled Task'}</h3>
            </div>
            <div class="flex items-center space-x-2">
              <button onclick="acceptConfirmation('${c.id}')" class="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold flex items-center space-x-1 transition shadow-sm shadow-emerald-600/30">
                <i data-lucide="check" class="w-3.5 h-3.5"></i>
                <span>Add to Calendar</span>
              </button>
              <button onclick="rejectConfirmation('${c.id}')" class="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-medium border border-slate-700 transition">
                Ignore
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4 text-xs text-slate-300 bg-slate-900/60 p-3 rounded-lg border border-slate-800/80">
            <div>
              <span class="text-slate-500 font-medium">Proposed Due Date:</span>
              <p class="font-semibold text-slate-200 mt-0.5">${dueStr}</p>
            </div>
            <div>
              <span class="text-slate-500 font-medium">Original Quote:</span>
              <p class="italic text-slate-300 mt-0.5">"${draft.source_quote || draft.description || 'N/A'}"</p>
            </div>
          </div>

          ${ambiguitiesHtml}
        </div>
      `;
    }).join('');

    if (window.lucide) window.lucide.createIcons();
  } catch (err) {
    container.innerHTML = `<p class="text-xs text-rose-400">Error loading review inbox.</p>`;
  }
}

async function acceptConfirmation(id) {
  try {
    const res = await fetch(`/v1/confirmations/${id}/accept`, { method: 'POST' });
    if (res.ok) {
      await loadAllData();
    }
  } catch (err) {
    alert('Failed to accept item');
  }
}

async function rejectConfirmation(id) {
  try {
    const res = await fetch(`/v1/confirmations/${id}/reject`, { method: 'POST' });
    if (res.ok) {
      await loadAllData();
    }
  } catch (err) {
    alert('Failed to reject item');
  }
}

// ----------------- Tab 2: Tasks Table -----------------

async function loadTasks(searchQuery = '') {
  const statusFilter = document.getElementById('filter-task-status').value;
  const tbody = document.getElementById('tasks-table-body');
  const homePreview = document.getElementById('home-tasks-preview');
  try {
    const url = statusFilter ? `/v1/tasks?status=${statusFilter}` : '/v1/tasks';
    const res = await fetch(url);
    let tasks = await res.json();

    if (searchQuery) {
      tasks = tasks.filter(t =>
        (t.title || '').toLowerCase().includes(searchQuery) ||
        (t.source_quote || '').toLowerCase().includes(searchQuery) ||
        (t.source_channel || '').toLowerCase().includes(searchQuery)
      );
    }

    if (homePreview) {
      if (!tasks || tasks.length === 0) {
        homePreview.innerHTML = `<p class="text-zinc-500 py-3">No upcoming deadlines yet. Forward a message to your Telegram bot or add one above.</p>`;
      } else {
        homePreview.innerHTML = tasks.slice(0, 4).map(t => {
          const dueStr = t.due_at ? new Date(t.due_at).toLocaleString() : 'TBD';
          return `
            <div class="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/[0.06]">
              <div class="min-w-0 pr-3">
                <p class="text-xs font-semibold text-white truncate">${t.title}</p>
                <p class="text-[11px] text-zinc-500 truncate">${t.source_channel || 'Direct'}</p>
              </div>
              <span class="text-[11px] font-mono text-zinc-300 shrink-0">${dueStr}</span>
            </div>
          `;
        }).join('');
      }
    }

    if (!tasks || tasks.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="text-center py-10 text-xs text-zinc-500">
            No deadlines found matching filter.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = tasks.map(t => {
      const isDone = t.status === 'done';
      const dueStr = t.due_at ? new Date(t.due_at).toLocaleString() : 'All-day / Unspecified';
      const typeBadge = 'bg-white/[0.06] text-zinc-200 border-white/15';

      return `
        <tr class="hover:bg-white/[0.03] transition">
          <td class="px-5 py-3.5">
            <div class="font-semibold ${isDone ? 'line-through text-zinc-500' : 'text-white'}">${t.title}</div>
            <div class="text-[11px] text-zinc-500 truncate max-w-xs italic">"${t.source_quote || ''}"</div>
          </td>
          <td class="px-4 py-3.5">
            <span class="text-[10px] uppercase font-semibold px-2.5 py-0.5 rounded-full border ${typeBadge}">${t.type}</span>
          </td>
          <td class="px-4 py-3.5 text-xs text-zinc-300 font-mono">
            ${dueStr}
          </td>
          <td class="px-4 py-3.5 text-xs text-zinc-400">
            ${t.source_channel || 'Direct'}
          </td>
          <td class="px-4 py-3.5 text-xs">
            <span class="inline-flex items-center space-x-1 text-emerald-400">
              <i data-lucide="calendar" class="w-3.5 h-3.5"></i>
              <span>${t.calendar_provider || 'local_ics'}</span>
            </span>
          </td>
          <td class="px-5 py-3.5 text-right space-x-1">
            ${!isDone ? `
              <button onclick="markTaskDone('${t.id}')" title="Mark Done" class="p-1.5 text-zinc-400 hover:text-emerald-400 rounded-lg hover:bg-white/[0.06]">
                <i data-lucide="check" class="w-4 h-4"></i>
              </button>
              <button onclick="snoozeTask('${t.id}', 24)" title="Snooze 24h" class="p-1.5 text-zinc-400 hover:text-amber-300 rounded-lg hover:bg-white/[0.06]">
                <i data-lucide="clock-4" class="w-4 h-4"></i>
              </button>
            ` : `
              <span class="text-xs text-emerald-400 font-semibold mr-2">Done</span>
            `}
            <button onclick="deleteTask('${t.id}')" title="Delete" class="p-1.5 text-zinc-500 hover:text-rose-400 rounded-lg hover:bg-white/[0.06]">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
            </button>
          </td>
        </tr>
      `;
    }).join('');

    if (window.lucide) window.lucide.createIcons();
  } catch (err) {
    console.error('Failed to load tasks:', err);
  }
}

async function markTaskDone(id) {
  await fetch(`/v1/tasks/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'done' })
  });
  await loadAllData();
}

async function snoozeTask(id, hours) {
  await fetch(`/v1/tasks/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ snooze_hours: hours })
  });
  await loadAllData();
}

async function deleteTask(id) {
  if (confirm('Delete this deadline?')) {
    await fetch(`/v1/tasks/${id}`, { method: 'DELETE' });
    await loadAllData();
  }
}

// ----------------- Tab 3: Pipeline Simulator -----------------

let autoStreamInterval = null;

function initSimulator() {
  const btnRun = document.getElementById('btn-run-sim');
  const btnSample = document.getElementById('btn-quick-sample');
  const btnAutoStream = document.getElementById('btn-toggle-auto-stream');
  const autoStreamLabel = document.getElementById('auto-stream-label');

  const samples = [
    {
      source: 'telegram',
      sender: 'Prof. Rao',
      channel: 'CS-Final-Project',
      text: 'Final report and code repository submission deadline is next Friday 5pm.'
    },
    {
      source: 'telegram',
      sender: 'Class Rep',
      channel: 'BTech CSE Group',
      text: 'Kal shaam 5 baje tak physics lab manual jama karo sabhi students.'
    },
    {
      source: 'telegram',
      sender: 'Project Lead',
      channel: 'Capstone Team',
      text: 'Standup moved to 10:30 tomorrow instead of 9am.'
    },
    {
      source: 'telegram',
      sender: 'Academics',
      channel: 'Exam Cell',
      text: 'Semester End Examination will commence on 15 Dec 2026 at 9:30 AM.'
    },
    {
      source: 'telegram',
      sender: 'Friend',
      channel: 'Memes Chat',
      text: 'Haha yeah totally, maybe in another life I will finish by never lol'
    }
  ];
  let sampleIndex = 0;

  if (btnAutoStream) {
    btnAutoStream.addEventListener('click', () => {
      if (autoStreamInterval) {
        clearInterval(autoStreamInterval);
        autoStreamInterval = null;
        btnAutoStream.classList.remove('bg-rose-600', 'hover:bg-rose-500');
        btnAutoStream.classList.add('bg-emerald-600', 'hover:bg-emerald-500');
        autoStreamLabel.innerText = 'Start Autonomous Stream';
      } else {
        btnAutoStream.classList.remove('bg-emerald-600', 'hover:bg-emerald-500');
        btnAutoStream.classList.add('bg-rose-600', 'hover:bg-rose-500');
        autoStreamLabel.innerText = 'Pause Autonomous Stream';

        const runNextMessage = async () => {
          const s = samples[sampleIndex % samples.length];
          sampleIndex++;
          document.getElementById('sim-source').value = s.source;
          document.getElementById('sim-sender').value = s.sender;
          document.getElementById('sim-channel').value = s.channel;
          document.getElementById('sim-text').value = s.text;

          try {
            // Send directly to universal ingest so it auto-adds to calendar and triggers pipeline
            const res = await fetch('/v1/ingest', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                source: s.source,
                sender: s.sender,
                channel_name: s.channel,
                text: s.text
              })
            });
            const data = await res.json();
            
            // Also update simulator visual inspector
            const simRes = await fetch('/v1/pipeline/simulate', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(s)
            });
            const simData = await simRes.json();
            renderSimulatorOutput(simData);

            await loadAllData();
          } catch (e) {
            console.error('Auto-stream error:', e);
          }
        };

        runNextMessage();
        autoStreamInterval = setInterval(runNextMessage, 6000);
      }
    });
  }

  btnSample.addEventListener('click', () => {
    const s = samples[sampleIndex % samples.length];
    sampleIndex++;
    document.getElementById('sim-source').value = s.source;
    document.getElementById('sim-sender').value = s.sender;
    document.getElementById('sim-channel').value = s.channel;
    document.getElementById('sim-text').value = s.text;
  });

  btnRun.addEventListener('click', async () => {
    const payload = {
      source: document.getElementById('sim-source').value,
      sender: document.getElementById('sim-sender').value,
      channel: document.getElementById('sim-channel').value,
      text: document.getElementById('sim-text').value
    };

    if (!payload.text.trim()) {
      alert('Please enter a message text');
      return;
    }

    btnRun.disabled = true;
    btnRun.innerHTML = '<span>Processing...</span>';

    try {
      const res = await fetch('/v1/pipeline/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      renderSimulatorOutput(data);
    } catch (err) {
      alert('Error running simulation: ' + err.message);
    } finally {
      btnRun.disabled = false;
      btnRun.innerHTML = '<i data-lucide="play" class="w-4 h-4"></i><span>Process Through Pipeline</span>';
      if (window.lucide) window.lucide.createIcons();
    }
  });
}

function renderSimulatorOutput(data) {
  document.getElementById('sim-output-empty').classList.add('hidden');
  const stages = document.getElementById('sim-output-stages');
  stages.classList.remove('hidden');

  // Stage 1: Normalized
  document.getElementById('sim-stage1-content').innerText = 
    `Source: ${data.unified_message.source} | Channel: ${data.unified_message.channel.name} | Sender: ${data.unified_message.sender.name}\nHash: ${data.unified_message.raw_hash}`;

  // Stage 2: Filter
  const s2Badge = document.getElementById('sim-stage2-badge');
  if (data.filter.passed) {
    s2Badge.className = 'text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300';
    s2Badge.innerText = 'PASSED (LLM INVOKED)';
  } else {
    s2Badge.className = 'text-[10px] px-2 py-0.5 rounded bg-rose-500/20 text-rose-300';
    s2Badge.innerText = 'FILTERED OUT (TOKEN SAVED)';
  }
  document.getElementById('sim-stage2-content').innerText = data.filter.reason;

  // Stage 3: Context
  document.getElementById('sim-stage3-content').innerText = 
    `Reference Timestamp: ${data.context_summary.now} (${data.context_summary.weekday})\nOpen Tasks In Context: ${data.context_summary.open_tasks_count}`;

  // Stage 4: AI Extraction
  const s4Content = document.getElementById('sim-stage4-content');
  if (data.extracted_items && data.extracted_items.length > 0) {
    s4Content.innerText = JSON.stringify(data.extracted_items, null, 2);
  } else {
    s4Content.innerText = '{"items": []} (No actionable deadline found)';
  }

  // Stage 5: Decision Engine
  const s5Badge = document.getElementById('sim-stage5-badge');
  const s5Content = document.getElementById('sim-stage5-content');
  if (data.decisions && data.decisions.length > 0) {
    const d = data.decisions[0];
    s5Badge.className = d.action === 'auto_add' ? 'text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300' : 'text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300';
    s5Badge.innerText = d.action.toUpperCase();
    s5Content.innerText = `Decision: ${d.action}\nReason: ${d.reason}\nConflict Detected: ${d.conflict ? 'YES (' + d.conflict_details + ')' : 'None'}`;
  } else {
    s5Badge.className = 'text-[10px] px-2 py-0.5 rounded bg-slate-700 text-slate-300';
    s5Badge.innerText = 'NONE';
    s5Content.innerText = 'No decision required (non-actionable message)';
  }
}

// ----------------- Tab 4: Connectors (Telegram-Only) -----------------

async function loadConnectors() {
  const grid = document.getElementById('connectors-grid');
  try {
    const res = await fetch('/v1/connectors');
    const connectors = await res.json();
    const c = connectors[0];
    if (!c) return;

    const isConfigured = c.is_configured;
    const statusBadge = isConfigured
      ? `<span class="text-xs uppercase font-semibold px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center space-x-1.5"><span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span><span>Connected ${c.bot_username ? '(@' + c.bot_username + ')' : ''}</span></span>`
      : '<span class="text-xs uppercase font-semibold px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">Needs Bot Token</span>';

    const chatStatus = c.chat_linked
      ? '<span class="text-emerald-400 font-semibold">✅ Direct Chat Linked (Ready for reminders & replies)</span>'
      : '<span class="text-amber-300">⚠️ Open your bot in Telegram and send <code>/start</code> to link your chat for reminders.</span>';

    const groupStatus = isConfigured
      ? (c.can_read_all_group_messages
          ? '<span class="text-emerald-400 font-semibold">✅ Group Privacy Mode Disabled (Reads all group messages)</span>'
          : '<span class="text-amber-300">ℹ️ Group Privacy Mode is ON — to read group chats, send <code>/setprivacy</code> → Disable in <b>@BotFather</b> (or make the bot a Group Admin).</span>')
      : '';

    grid.innerHTML = `
      <div class="obsidian-card rounded-2xl p-6 space-y-5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="flex items-center space-x-3.5">
            <div class="w-12 h-12 rounded-2xl bg-white/[0.06] border border-white/15 flex items-center justify-center text-white">
              <i data-lucide="send" class="w-6 h-6"></i>
            </div>
            <div>
              <h3 class="text-lg font-bold text-white">${c.name}</h3>
              <p class="text-xs text-zinc-400">${c.desc}</p>
            </div>
          </div>
          ${statusBadge}
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-black/50 p-4 rounded-xl border border-white/[0.07]">
          <div>
            <p class="text-zinc-500 uppercase text-[10px] font-semibold mb-1">1. Chat & Reminder Link</p>
            <p>${isConfigured ? chatStatus : 'Connect your Bot Token first.'}</p>
          </div>
          <div>
            <p class="text-zinc-500 uppercase text-[10px] font-semibold mb-1">2. Group Message Reading</p>
            <p>${isConfigured ? groupStatus : 'Supports both private DMs and Telegram groups.'}</p>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/[0.07]">
          <span class="text-xs font-mono text-zinc-500">Live Polling: Every 4s • Webhook: <span class="text-zinc-300">/webhooks/telegram</span></span>
          <div class="flex items-center space-x-2">
            ${isConfigured ? `
              <button onclick="sendTelegramTestPing()" class="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 border border-white/15 rounded-full text-xs font-semibold transition">
                Send Test Ping
              </button>
            ` : ''}
            <button onclick="openConfigureModal('telegram', 'Telegram Bot API')" class="px-5 py-2 bg-white hover:bg-zinc-200 text-black rounded-full text-xs font-semibold shadow-sm transition">
              ${isConfigured ? 'Update Bot Token →' : 'Connect Telegram Bot →'}
            </button>
          </div>
        </div>
      </div>
    `;

    if (window.lucide) window.lucide.createIcons();
  } catch (err) {
    grid.innerHTML = `<p class="text-xs text-rose-400">Error loading Telegram connector status.</p>`;
  }
}

async function sendTelegramTestPing() {
  try {
    const res = await fetch('/v1/connectors/telegram/test-message', { method: 'POST' });
    const data = await res.json();
    if (!res.ok) {
      alert(data.detail || 'Could not send test message.');
    } else {
      alert('✅ Test message sent to your Telegram! Check your Telegram app.');
    }
  } catch (e) {
    alert('Error: ' + e.message);
  }
}

function openConfigureModal(type, name) {
  const modal = document.getElementById('modal-configure-connector');
  const title = document.getElementById('conn-modal-title');
  const guide = document.getElementById('conn-modal-guide');
  const tokenLabel = document.getElementById('conn-modal-token-label');
  const tokenInput = document.getElementById('conn-modal-token');
  const typeInput = document.getElementById('conn-modal-type');
  const statusMsg = document.getElementById('conn-modal-status-msg');

  typeInput.value = type;
  title.innerText = `Connect ${name}`;
  tokenInput.value = '';
  statusMsg.classList.add('hidden');

  if (type === 'telegram') {
    tokenLabel.innerText = 'Telegram Bot Token';
    tokenInput.placeholder = 'e.g. 7123456789:AAHxyz...';
    guide.innerHTML = `
      <p class="font-semibold text-white mb-1">How to connect real Telegram in 30 seconds:</p>
      <ol class="list-decimal list-inside space-y-1 text-slate-300">
        <li>Open Telegram and search for <b>@BotFather</b></li>
        <li>Send <code class="text-indigo-300">/newbot</code> and choose a name & username for your bot</li>
        <li>Copy the API Bot Token and paste it below</li>
      </ol>
      <p class="mt-2 text-indigo-300 text-[11px]">The agent will immediately start listening to groups or direct chats where you add your bot!</p>
    `;
  } else if (type === 'slack') {
    tokenLabel.innerText = 'Slack Bot User OAuth Token';
    tokenInput.placeholder = 'xoxb-...';
    guide.innerHTML = `
      <p class="font-semibold text-white mb-1">Slack Workspace Integration:</p>
      <p>Create a Slack App at <code class="text-indigo-300">api.slack.com/apps</code>, add bot permissions for <code class="text-indigo-300">channels:history</code>, and paste your Bot Token here.</p>
    `;
  } else if (type === 'gmail') {
    tokenLabel.innerText = 'Google OAuth Client ID / Key';
    tokenInput.placeholder = 'Enter Google Cloud Client ID or Service Account...';
    guide.innerHTML = `
      <p class="font-semibold text-white mb-1">Gmail API Integration:</p>
      <p>Configure Google Cloud OAuth credentials to allow read-only deadline extraction and push notifications from your inbox.</p>
    `;
  } else if (type === 'whatsapp') {
    tokenLabel.innerText = 'Meta WhatsApp Cloud API Token / Secret';
    tokenInput.placeholder = 'Meta token or bridge secret...';
    guide.innerHTML = `
      <p class="font-semibold text-white mb-1">WhatsApp Integration:</p>
      <p>Configure Meta Cloud API credentials or use forwarded messages to your private ingest endpoint.</p>
    `;
  }

  modal.classList.remove('hidden');
  if (window.lucide) window.lucide.createIcons();
}

function initConnectorModal() {
  const modal = document.getElementById('modal-configure-connector');
  const closes = document.querySelectorAll('.conn-modal-close');
  const btnSave = document.getElementById('conn-modal-btn-save');

  closes.forEach(c => c.addEventListener('click', () => modal.classList.add('hidden')));

  btnSave.addEventListener('click', async () => {
    const type = document.getElementById('conn-modal-type').value;
    const token = document.getElementById('conn-modal-token').value.trim();
    const statusMsg = document.getElementById('conn-modal-status-msg');

    if (!token) {
      alert('Please enter a valid credential or token');
      return;
    }

    btnSave.disabled = true;
    btnSave.innerText = 'Verifying with Provider...';

    try {
      const res = await fetch(`/v1/connectors/${type}/configure`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token })
      });
      const data = await res.json();

      if (!res.ok) {
        statusMsg.className = 'text-xs p-2.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30';
        statusMsg.innerText = data.detail || 'Failed to authenticate credential with provider.';
        statusMsg.classList.remove('hidden');
      } else {
        statusMsg.className = 'text-xs p-2.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
        const botName = data.bot_username ? ` (Connected to @${data.bot_username})` : '';
        statusMsg.innerText = `Connected successfully!${botName} Real-time listening is now active.`;
        statusMsg.classList.remove('hidden');

        setTimeout(() => {
          modal.classList.add('hidden');
          loadConnectors();
        }, 1200);
      }
    } catch (e) {
      alert('Error saving connector: ' + e.message);
    } finally {
      btnSave.disabled = false;
      btnSave.innerText = 'Test & Connect';
    }
  });

  const btnAddNew = document.getElementById('btn-add-connector');
  if (btnAddNew) {
    btnAddNew.addEventListener('click', () => openConfigureModal('telegram', 'Telegram Bot'));
  }
}

// ----------------- Tab 5: Audit Log -----------------

async function loadAuditLogs() {
  const container = document.getElementById('audit-list');
  try {
    const res = await fetch('/v1/audit-logs?limit=30');
    const logs = await res.json();

    if (!logs || logs.length === 0) {
      container.innerHTML = `<div class="text-slate-500 text-center py-6">No audit records yet.</div>`;
      return;
    }

    container.innerHTML = logs.map(l => {
      const timeStr = l.timestamp ? new Date(l.timestamp).toLocaleTimeString() : '';
      return `
        <div class="flex items-start space-x-3 p-2 rounded hover:bg-slate-800/50">
          <span class="text-slate-500 text-[11px] shrink-0 font-mono">${timeStr}</span>
          <span class="text-indigo-400 font-semibold shrink-0 uppercase text-[11px]">${l.event}</span>
          <span class="text-slate-300 text-[11px] truncate">${JSON.stringify(l.details)}</span>
        </div>
      `;
    }).join('');
  } catch (err) {
    container.innerHTML = `<p class="text-rose-400">Error loading audit logs.</p>`;
  }
}

// ----------------- Tab 6: Settings -----------------

async function loadSettings() {
  try {
    const res = await fetch('/v1/settings');
    const data = await res.json();
    document.getElementById('setting-mode').value = data.mode || 'ask_first';
    document.getElementById('setting-timezone').value = data.timezone || 'Asia/Kolkata';
    document.getElementById('setting-locale').value = data.locale || 'en_IN';
    document.getElementById('setting-quiet-start').value = data.quiet_hours_start || '22:00';
    document.getElementById('setting-quiet-end').value = data.quiet_hours_end || '08:00';
  } catch (err) {
    console.error('Failed to load settings:', err);
  }
}

function initSettings() {
  document.getElementById('btn-save-settings').addEventListener('click', async () => {
    const payload = {
      mode: document.getElementById('setting-mode').value,
      timezone: document.getElementById('setting-timezone').value,
      locale: document.getElementById('setting-locale').value,
      quiet_hours_start: document.getElementById('setting-quiet-start').value,
      quiet_hours_end: document.getElementById('setting-quiet-end').value
    };

    try {
      const res = await fetch('/v1/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        alert('Settings saved successfully!');
        await loadStats();
      }
    } catch (err) {
      alert('Error saving settings: ' + err.message);
    }
  });

  document.getElementById('btn-delete-all-data').addEventListener('click', async () => {
    if (confirm('CRITICAL ACTION: This will erase all tasks, messages, tokens, and audit logs per privacy policies. Proceed?')) {
      const res = await fetch('/v1/me/data', { method: 'DELETE' });
      if (res.ok) {
        alert('All data has been completely erased.');
        await loadAllData();
      }
    }
  });

  document.getElementById('btn-copy-ics').addEventListener('click', () => {
    const icsUrl = `${window.location.origin}/v1/calendar/feed.ics`;
    navigator.clipboard.writeText(icsUrl).then(() => {
      alert(`Calendar Feed URL copied!\n\n${icsUrl}\n\nAdd this URL in Google Calendar or Apple Calendar as an external calendar subscription.`);
    });
  });

  document.getElementById('btn-refresh-inbox').addEventListener('click', loadInbox);
  
  const btnApproveAll = document.getElementById('btn-auto-approve-all');
  if (btnApproveAll) {
    btnApproveAll.addEventListener('click', async () => {
      const res = await fetch('/v1/confirmations');
      const cards = await res.json();
      for (const c of cards) {
        await fetch(`/v1/confirmations/${c.id}/accept`, { method: 'POST' });
      }
      await loadAllData();
      alert('All items automatically added to your calendar!');
    });
  }

  document.getElementById('btn-refresh-audit').addEventListener('click', loadAuditLogs);
  document.getElementById('filter-task-status').addEventListener('change', loadTasks);
}

// ----------------- Quick Add Modal -----------------

function initModal() {
  const modal = document.getElementById('modal-quick-task');
  const btnOpen = document.getElementById('btn-quick-ingest');
  const closes = document.querySelectorAll('.modal-close');
  const btnSubmit = document.getElementById('modal-btn-submit');

  btnOpen.addEventListener('click', () => modal.classList.remove('hidden'));
  closes.forEach(c => c.addEventListener('click', () => modal.classList.add('hidden')));

  btnSubmit.addEventListener('click', async () => {
    const title = document.getElementById('modal-title').value.trim();
    const due = document.getElementById('modal-due').value;
    const type = document.getElementById('modal-type').value;

    if (!title) {
      alert('Please enter a task title');
      return;
    }

    try {
      await fetch('/v1/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title,
          due_at: due ? new Date(due).toISOString() : null,
          type: type
        })
      });
      modal.classList.add('hidden');
      document.getElementById('modal-title').value = '';
      await loadAllData();
    } catch (err) {
      alert('Error creating task: ' + err.message);
    }
  });
}
