export function renderStudioHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Migration &amp; Rebranding Studio</title>
  <style>
    :root {
      --bg: #0b1120; --sidebar: #0f172a; --panel: #151f32; --panel-2: #1e293b;
      --border: #273549; --text: #f1f5f9; --muted: #94a3b8;
      --accent: #38bdf8; --accent-2: #818cf8; --ok: #22c55e; --warn: #f59e0b; --err: #ef4444;
    }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif; background: var(--bg); color: var(--text); font-size: 14px; }
    .hidden { display: none !important; }
    .app-shell { display: grid; grid-template-columns: 270px 1fr; min-height: 100vh; }
    @media (max-width: 960px) { .app-shell { grid-template-columns: 1fr; } aside { border-right: none; border-bottom: 1px solid var(--border); } }
    aside { background: var(--sidebar); border-right: 1px solid var(--border); padding: 1rem 0.75rem; display: flex; flex-direction: column; gap: 0.25rem; }
    .brand { padding: 0.5rem 0.75rem 1rem; border-bottom: 1px solid var(--border); margin-bottom: 0.5rem; }
    .brand h1 { margin: 0; font-size: 1rem; letter-spacing: 0.01em; color: #fff; }
    .brand small { color: var(--accent); font-size: 0.75rem; }
    .nav-btn { display: flex; align-items: center; gap: 0.55rem; width: 100%; text-align: left; background: transparent; color: var(--muted); border: none; padding: 0.52rem 0.7rem; border-radius: 7px; cursor: pointer; font-size: 0.83rem; font-weight: 500; transition: all .15s; }
    .nav-btn:hover { background: var(--panel); color: var(--text); }
    .nav-btn.active { background: rgba(56,189,248,0.14); color: var(--accent); font-weight: 600; }
    .nav-num { display: inline-flex; width: 20px; height: 20px; align-items: center; justify-content: center; border-radius: 5px; background: var(--panel-2); font-size: 0.7rem; color: var(--muted); flex-shrink: 0; }
    .nav-btn.active .nav-num { background: var(--accent); color: #0b1120; }
    .main-wrap { display: flex; flex-direction: column; min-width: 0; }
    .topbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.85rem 1.5rem; background: var(--sidebar); border-bottom: 1px solid var(--border); position: sticky; top: 0; z-index: 10; }
    .topbar-left { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
    .topbar-right { display: flex; align-items: center; gap: 0.6rem; }
    .content { padding: 1.5rem; max-width: 1280px; width: 100%; }
    .card { background: var(--panel); border: 1px solid var(--border); border-radius: 10px; padding: 1.25rem; margin-bottom: 1.25rem; }
    .card h2 { margin: 0 0 0.35rem; font-size: 1.1rem; }
    .card h3 { margin: 0 0 0.65rem; font-size: 0.95rem; color: #e2e8f0; }
    .sub { color: var(--muted); font-size: 0.84rem; margin: 0 0 1rem; }
    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 0.9rem; margin-bottom: 1.25rem; }
    .kpi { background: var(--panel); border: 1px solid var(--border); border-radius: 10px; padding: 1rem; }
    .kpi .label { color: var(--muted); font-size: 0.76rem; text-transform: uppercase; letter-spacing: 0.05em; }
    .kpi .val { font-size: 1.65rem; font-weight: 700; margin-top: 0.25rem; color: #fff; }
    .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1rem; }
    .grid-3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 0.85rem; }
    label { display: block; font-size: 0.78rem; color: var(--muted); margin-bottom: 0.25rem; font-weight: 500; }
    input, select, textarea { width: 100%; padding: 0.52rem 0.7rem; border-radius: 6px; border: 1px solid var(--border); background: #0b1120; color: var(--text); font-family: inherit; font-size: 0.86rem; margin-bottom: 0.75rem; }
    textarea { min-height: 82px; resize: vertical; }
    input[type="checkbox"] { width: auto; margin: 0 0.45rem 0 0; }
    .check-row { display: flex; align-items: center; margin-bottom: 0.6rem; font-size: 0.85rem; color: var(--text); }
    button { background: var(--accent); color: #082f49; font-weight: 600; border: none; padding: 0.5rem 0.95rem; border-radius: 6px; cursor: pointer; font-size: 0.83rem; }
    button:hover { filter: brightness(1.08); }
    button.secondary { background: var(--panel-2); color: var(--text); border: 1px solid var(--border); }
    button.success { background: #16a34a; color: #fff; }
    button.warn { background: #d97706; color: #fff; }
    button.danger { background: #dc2626; color: #fff; }
    button.sm { padding: 0.34rem 0.65rem; font-size: 0.77rem; }
    .btn-row { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
    table { width: 100%; border-collapse: collapse; font-size: 0.83rem; }
    th, td { text-align: left; padding: 0.6rem 0.7rem; border-bottom: 1px solid var(--border); vertical-align: top; }
    th { color: var(--muted); font-weight: 600; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; background: rgba(15,23,42,0.5); }
    .badge { display: inline-block; padding: 0.16rem 0.55rem; border-radius: 999px; font-size: 0.72rem; font-weight: 600; background: var(--panel-2); color: #cbd5e1; }
    .badge.ok, .badge.completed { background: rgba(34,197,94,0.18); color: #86efac; }
    .badge.warn, .badge.awaiting_approval, .badge.paused { background: rgba(245,158,11,0.18); color: #fcd34d; }
    .badge.err, .badge.failed, .badge.blocked { background: rgba(239,68,68,0.18); color: #fca5a5; }
    .badge.info, .badge.running { background: rgba(56,189,248,0.18); color: #7dd3fc; }
    .progress-track { width: 100%; height: 8px; background: #0b1120; border-radius: 999px; overflow: hidden; border: 1px solid var(--border); }
    .progress-fill { height: 100%; background: linear-gradient(90deg, var(--accent), var(--accent-2)); transition: width .25s; }
    pre { background: #020617; border: 1px solid var(--border); padding: 0.9rem; border-radius: 8px; overflow-x: auto; font-size: 0.78rem; max-height: 360px; color: #cbd5e1; }
    .toast { position: fixed; bottom: 1.25rem; right: 1.25rem; background: var(--panel-2); border: 1px solid var(--accent); color: #fff; padding: 0.75rem 1.1rem; border-radius: 8px; z-index: 999; box-shadow: 0 10px 30px rgba(0,0,0,.45); max-width: 420px; }
    .login-screen { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 1.5rem; background: radial-gradient(circle at top, #172554 0%, #0b1120 55%); }
    .login-box { width: 100%; max-width: 420px; background: var(--panel); border: 1px solid var(--border); border-radius: 12px; padding: 2rem; box-shadow: 0 20px 50px rgba(0,0,0,.5); }
    .ms-item { border: 1px solid var(--border); border-radius: 9px; padding: 1rem; margin-bottom: 0.8rem; background: rgba(15,23,42,0.55); }
    .ms-head { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
  </style>
</head>
<body>
  <!-- LOGIN VIEW -->
  <div id="loginScreen" class="login-screen">
    <div class="login-box">
      <div style="margin-bottom:1.25rem;">
        <span class="badge info">Private Control Panel</span>
        <h1 style="margin:0.5rem 0 0.25rem;font-size:1.35rem;">Migration &amp; Rebranding Studio</h1>
        <p class="sub" style="margin:0;">Sign in to manage reusable migrations, milestones, rebranding rules, QA, and deployments.</p>
      </div>
      <label for="loginUser">Admin Username</label>
      <input id="loginUser" autocomplete="username" placeholder="Enter admin username" />
      <label for="loginPass">Admin Password</label>
      <input id="loginPass" type="password" autocomplete="current-password" placeholder="Enter password" onkeydown="if(event.key==='Enter')doLogin()" />
      <button style="width:100%;margin-top:0.25rem;" onclick="doLogin()">Sign In</button>
      <p id="loginError" style="color:var(--err);font-size:0.83rem;margin-top:0.75rem;"></p>
    </div>
  </div>

  <!-- MAIN APPLICATION SHELL -->
  <div id="appShell" class="app-shell hidden">
    <aside>
      <div class="brand">
        <h1>Migration Studio</h1>
        <small>Reusable Migration &amp; Rebranding</small>
      </div>
      <nav id="sidebarNav"></nav>
    </aside>

    <div class="main-wrap">
      <header class="topbar">
        <div class="topbar-left">
          <label for="projectSelector" style="margin:0;color:var(--muted);">Active Project:</label>
          <select id="projectSelector" style="width:auto;min-width:250px;margin:0;" onchange="selectProject(this.value)"></select>
          <button class="secondary sm" onclick="seedSyntheticDemos()">+ Load 2 Synthetic Demo Projects</button>
        </div>
        <div class="topbar-right">
          <span id="activeUserBadge" class="badge ok"></span>
          <button class="secondary sm" onclick="refreshAll()">Refresh</button>
          <button class="secondary sm" onclick="doLogout()">Sign Out</button>
        </div>
      </header>

      <main id="sectionContainer" class="content"></main>
    </div>
  </div>

  <div id="toast" class="toast hidden"></div>

  <script>
    const SECTIONS = [
      { id: 'dashboard', num: 1, title: 'Dashboard & Overview' },
      { id: 'wizard', num: 2, title: 'Project Creation Wizard' },
      { id: 'profiles', num: 3, title: 'Config & Reusable Profiles' },
      { id: 'source', num: 4, title: 'Source & Authentication' },
      { id: 'destination', num: 5, title: 'Destination, CMS & DB' },
      { id: 'github', num: 6, title: 'GitHub Repo & Branch' },
      { id: 'milestones', num: 7, title: 'Workflow & Milestones' },
      { id: 'discovery', num: 8, title: 'Discovery & Navigation' },
      { id: 'extraction', num: 9, title: 'Content, Docs & Assets' },
      { id: 'transform', num: 10, title: 'Transform & Destination Build' },
      { id: 'rebranding', num: 11, title: 'Rebranding Preview & Approval' },
      { id: 'qa', num: 12, title: 'Comparison & QA' },
      { id: 'jobs', num: 13, title: 'Jobs, Logs & Resume' },
      { id: 'reports', num: 14, title: 'Reports, Audit & Exports' },
      { id: 'deployment', num: 15, title: 'Deployment Config & Status' },
    ];

    const state = {
      user: null,
      section: 'dashboard',
      dashboard: null,
      projects: [],
      profiles: [],
      activeProjectId: null,
      activeProject: null,
      milestones: [],
      jobs: [],
      audit: [],
      deployment: null,
      artifacts: {},
      approvedRebrandIds: new Set(),
    };

    function esc(s) {
      return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    function toast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.classList.remove('hidden');
      clearTimeout(window.__toastTimer);
      window.__toastTimer = setTimeout(() => el.classList.add('hidden'), 3600);
    }

    async function api(path, opts = {}) {
      const res = await fetch(path, {
        headers: { 'Content-Type': 'application/json' },
        ...opts,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || data.details?.join('; ') || 'HTTP ' + res.status);
      return data;
    }

    async function doLogin() {
      const errEl = document.getElementById('loginError');
      errEl.textContent = '';
      try {
        await api('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            username: document.getElementById('loginUser').value.trim(),
            password: document.getElementById('loginPass').value,
          }),
        });
        await bootstrap();
      } catch (e) {
        errEl.textContent = e.message;
      }
    }

    async function doLogout() {
      await api('/api/auth/logout', { method: 'POST' });
      location.reload();
    }

    function renderSidebar() {
      document.getElementById('sidebarNav').innerHTML = SECTIONS.map(s => \`
        <button class="nav-btn \${state.section === s.id ? 'active' : ''}" onclick="switchSection('\${s.id}')">
          <span class="nav-num">\${s.num}</span>
          <span>\${esc(s.title)}</span>
        </button>
      \`).join('');
    }

    function renderProjectSelector() {
      const sel = document.getElementById('projectSelector');
      if (!state.projects.length) {
        sel.innerHTML = '<option value="">No projects yet</option>';
        return;
      }
      sel.innerHTML = state.projects.map(p =>
        \`<option value="\${esc(p.id)}" \${p.id === state.activeProjectId ? 'selected' : ''}>\${esc(p.name)} (\${esc(p.id)})</option>\`
      ).join('');
    }

    async function switchSection(id) {
      state.section = id;
      renderSidebar();
      await loadActiveProjectArtifacts();
      renderSection();
    }

    async function selectProject(id) {
      state.activeProjectId = id || null;
      state.artifacts = {};
      state.approvedRebrandIds = new Set();
      if (id) {
        const detail = await api('/api/projects/' + id);
        state.activeProject = detail.project;
        state.milestones = detail.milestones || [];
        await loadActiveProjectArtifacts();
      } else {
        state.activeProject = null;
        state.milestones = [];
      }
      renderProjectSelector();
      renderSection();
    }

    async function loadActiveProjectArtifacts() {
      if (!state.activeProjectId) return;
      const kinds = ['inspect_report', 'crawl_report', 'rebrand_preview', 'rebrand_report', 'destination_build', 'comparison_report', 'qa_report'];
      const results = await Promise.all(
        kinds.map(k => api('/api/projects/' + state.activeProjectId + '/artifacts/' + k).catch(() => ({ data: null })))
      );
      kinds.forEach((k, i) => { state.artifacts[k] = results[i].data; });
    }

    async function refreshAll() {
      const [dash, projs, profs, jobsRes, auditRes, dep] = await Promise.all([
        api('/api/dashboard'),
        api('/api/projects'),
        api('/api/profiles'),
        api('/api/jobs'),
        api('/api/audit'),
        api('/api/deployment'),
      ]);
      state.dashboard = dash;
      state.projects = projs.projects || [];
      state.profiles = profs.profiles || [];
      state.jobs = jobsRes.jobs || [];
      state.audit = auditRes.events || [];
      state.deployment = dep;

      if (!state.activeProjectId && state.projects.length > 0) {
        state.activeProjectId = state.projects[0].id;
      }
      if (state.activeProjectId && !state.projects.some(p => p.id === state.activeProjectId)) {
        state.activeProjectId = state.projects[0]?.id || null;
      }
      if (state.activeProjectId) {
        const detail = await api('/api/projects/' + state.activeProjectId);
        state.activeProject = detail.project;
        state.milestones = detail.milestones || [];
        await loadActiveProjectArtifacts();
      }
      renderSidebar();
      renderProjectSelector();
      renderSection();
    }

    async function seedSyntheticDemos() {
      try {
        await api('/api/projects/demo', { method: 'POST', body: JSON.stringify({ variant: 'both' }) });
        toast('Seeded 2 independent synthetic demo projects (Apex Roasters & Nova Botanicals).');
        await refreshAll();
      } catch (e) { toast('Error: ' + e.message); }
    }

    async function saveActiveProjectPatch(mutator, message = 'Configuration saved.') {
      if (!state.activeProject) return;
      const clone = JSON.parse(JSON.stringify(state.activeProject));
      mutator(clone);
      try {
        const res = await api('/api/projects/' + clone.id, { method: 'PUT', body: JSON.stringify(clone) });
        state.activeProject = res.project;
        toast(message);
        await refreshAll();
      } catch (e) { toast('Save error: ' + e.message); }
    }

    async function runStage(stage, body = {}) {
      if (!state.activeProjectId) return toast('Select or create a project first.');
      try {
        toast('Running ' + stage + '...');
        await api('/api/projects/' + state.activeProjectId + '/run/' + stage, {
          method: 'POST',
          body: JSON.stringify(body),
        });
        toast('Stage "' + stage + '" completed.');
        await refreshAll();
      } catch (e) { toast('Stage failed: ' + e.message); await refreshAll(); }
    }

    async function milestoneAction(mid, action, extra = {}) {
      if (!state.activeProjectId) return;
      try {
        toast('Milestone ' + mid + ': ' + action + '...');
        await api('/api/projects/' + state.activeProjectId + '/milestones/' + mid + '/' + action, {
          method: 'POST',
          body: JSON.stringify(extra),
        });
        toast('Milestone ' + mid + ' ' + action + ' succeeded.');
        await refreshAll();
      } catch (e) { toast('Milestone error: ' + e.message); await refreshAll(); }
    }

    async function jobAction(jobId, action) {
      try {
        await api('/api/jobs/' + jobId + '/' + action, { method: 'POST' });
        toast('Job ' + action + ' executed.');
        await refreshAll();
      } catch (e) { toast('Job error: ' + e.message); }
    }

    function requireProjectHtml() {
      return \`<div class="card"><h2>No Active Project</h2><p class="sub">Create a new project in the Project Creation Wizard or load the 2 synthetic demo projects to inspect and execute workflows.</p><div class="btn-row"><button onclick="switchSection('wizard')">Open Project Wizard</button><button class="secondary" onclick="seedSyntheticDemos()">Load 2 Synthetic Demo Projects</button></div></div>\`;
    }

    function renderSection() {
      const el = document.getElementById('sectionContainer');
      const p = state.activeProject;

      switch (state.section) {
        case 'dashboard': {
          const d = state.dashboard || { kpis: {}, projects: [], recentJobs: [] };
          el.innerHTML = \`
            <div class="kpi-grid">
              <div class="kpi"><div class="label">Projects</div><div class="val">\${d.kpis.totalProjects ?? 0}</div></div>
              <div class="kpi"><div class="label">Total Jobs</div><div class="val">\${d.kpis.totalJobs ?? 0}</div></div>
              <div class="kpi"><div class="label">Completed Jobs</div><div class="val" style="color:var(--ok);">\${d.kpis.completedJobs ?? 0}</div></div>
              <div class="kpi"><div class="label">Failed Jobs</div><div class="val" style="color:\${(d.kpis.failedJobs||0)?'var(--err)':'var(--muted)'};">\${d.kpis.failedJobs ?? 0}</div></div>
              <div class="kpi"><div class="label">QA Passed Projects</div><div class="val" style="color:var(--accent);">\${d.kpis.qaPassedProjects ?? 0}</div></div>
            </div>
            <div class="card">
              <div class="ms-head" style="margin-bottom:0.85rem;">
                <div><h2>1. Migration Projects Overview</h2><p class="sub" style="margin:0;">All configured projects persisted in Cloudflare D1 / local store. Click any project to manage milestones, discovery, rebranding, and QA.</p></div>
                <div class="btn-row">
                  <button onclick="switchSection('wizard')">+ New Project</button>
                  <button class="secondary" onclick="seedSyntheticDemos()">Seed 2 Synthetic Demos</button>
                </div>
              </div>
              \${d.projects.length === 0 ? '<p class="sub">No projects configured yet. Click "+ New Project" or "Seed 2 Synthetic Demos".</p>' : \`
              <table>
                <thead><tr><th>Project</th><th>Source / Adapter</th><th>Rebranding</th><th>Progress</th><th>Pages</th><th>QA</th><th>Actions</th></tr></thead>
                <tbody>
                  \${d.projects.map(pr => \`<tr>
                    <td><strong>\${esc(pr.name)}</strong><br/><span style="color:var(--muted);font-size:0.75rem;">\${esc(pr.id)}</span></td>
                    <td>\${esc(pr.sourceUrl)}<br/><span class="badge">\${esc(pr.adapter)}</span></td>
                    <td>\${esc(pr.oldBrand)} &rarr; <strong>\${esc(pr.newBrand)}</strong></td>
                    <td style="min-width:130px;">
                      <div class="progress-track"><div class="progress-fill" style="width:\${pr.completionPercent}%"></div></div>
                      <small style="color:var(--muted);">\${pr.completionPercent}% (\${pr.milestonesCompleted}/\${pr.milestonesTotal} milestones)</small>
                    </td>
                    <td>\${pr.pagesCrawled}</td>
                    <td>\${pr.qaPassed === true ? '<span class="badge ok">PASSED</span>' : pr.qaPassed === false ? '<span class="badge err">FAILED</span>' : '<span class="badge">Pending</span>'}</td>
                    <td><button class="secondary sm" onclick="selectProject('\${esc(pr.id)}').then(()=>switchSection('milestones'))">Open Workflow</button></td>
                  </tr>\`).join('')}
                </tbody>
              </table>\`}
            </div>
          \`;
          break;
        }

        case 'wizard': {
          el.innerHTML = \`
            <div class="card">
              <h2>2. New Project Creation Wizard</h2>
              <p class="sub">Create a fully configurable migration &amp; rebranding project without modifying core engine source code.</p>
              <div class="grid-2">
                <div>
                  <label>Start from Reusable Profile</label>
                  <select id="wProfile" onchange="applyWizardProfile(this.value)">
                    <option value="">-- Custom Configuration --</option>
                    \${state.profiles.map(pr => \`<option value="\${esc(pr.id)}">\${esc(pr.name)}</option>\`).join('')}
                  </select>
                  <label>Project ID (lowercase slug)</label>
                  <input id="wId" placeholder="e.g. client-site-migration" />
                  <label>Project Name</label>
                  <input id="wName" placeholder="e.g. Client Website Rebrand" />
                  <label>Source URL</label>
                  <input id="wSourceUrl" placeholder="https://old-company.example/" />
                  <label>Crawl Adapter</label>
                  <select id="wAdapter">
                    <option value="http">HTTP + Sitemap Crawler</option>
                    <option value="synthetic">Synthetic Fixture (Demo/Test)</option>
                    <option value="firecrawl">Firecrawl API</option>
                    <option value="playwright">Playwright Dedicated Browser Runner</option>
                  </select>
                  <label>Synthetic Site (if Synthetic Adapter)</label>
                  <select id="wSynth">
                    <option value="apex-roasters">Apex Roasters (Coffee E-Commerce)</option>
                    <option value="nova-botanicals">Nova Botanicals (Wellness &amp; Lab COAs)</option>
                  </select>
                </div>
                <div>
                  <div class="grid-2">
                    <div><label>Old Brand Name</label><input id="wOldBrand" placeholder="Old Brand" /></div>
                    <div><label>New Brand Name</label><input id="wNewBrand" placeholder="New Brand" /></div>
                  </div>
                  <div class="grid-2">
                    <div><label>Old Domain</label><input id="wOldDomain" placeholder="old-brand.example" /></div>
                    <div><label>New Domain</label><input id="wNewDomain" placeholder="new-brand.example" /></div>
                  </div>
                  <div class="grid-2">
                    <div><label>GitHub Org</label><input id="wGhOrg" placeholder="my-org" /></div>
                    <div><label>GitHub Repo</label><input id="wGhRepo" placeholder="new-website" /></div>
                  </div>
                  <div class="grid-2">
                    <div><label>Target Platform</label>
                      <select id="wPlatform">
                        <option value="cloudflare-workers">Cloudflare Workers</option>
                        <option value="cloudflare-pages">Cloudflare Pages</option>
                        <option value="static-html">Static HTML</option>
                      </select>
                    </div>
                    <div><label>Target Database</label>
                      <select id="wDb">
                        <option value="cloudflare-d1">Cloudflare D1</option>
                        <option value="sqlite">SQLite</option>
                        <option value="postgres">PostgreSQL</option>
                        <option value="none">None</option>
                      </select>
                    </div>
                  </div>
                  <label class="check-row"><input type="checkbox" id="wReqApproval" checked /> Require human approval gate for Rebranding &amp; Deployment</label>
                </div>
              </div>
              <div class="btn-row" style="margin-top:0.5rem;">
                <button onclick="submitWizardProject()">Create Project &amp; Initialize Milestones</button>
                <button class="secondary" onclick="seedSyntheticDemos()">Or Seed Both Synthetic Demo Projects</button>
              </div>
            </div>
          \`;
          break;
        }

        case 'profiles': {
          el.innerHTML = \`
            <div class="card">
              <h2>3. Project Configuration &amp; Reusable Profiles</h2>
              <p class="sub">Save reusable templates across unrelated migration projects, or inspect/export the active project's complete JSON configuration.</p>
              <div class="grid-2">
                <div>
                  <h3>Reusable Project Profiles</h3>
                  \${state.profiles.map(pr => \`
                    <div class="ms-item">
                      <strong>\${esc(pr.name)}</strong> <span class="badge">\${esc(pr.id)}</span>
                      <p class="sub" style="margin:0.35rem 0 0;">\${esc(pr.description)}</p>
                    </div>
                  \`).join('')}
                  <h3>Save Active Project as New Profile</h3>
                  <label>Profile ID</label><input id="profId" placeholder="e.g. b2b-saas-migration" />
                  <label>Profile Name</label><input id="profName" placeholder="e.g. B2B SaaS Rebrand Template" />
                  <label>Description</label><input id="profDesc" placeholder="Reusable settings for B2B sites" />
                  <button onclick="saveNewProfile()">Save Reusable Profile</button>
                </div>
                <div>
                  <h3>Active Project Configuration JSON</h3>
                  \${p ? \`<pre>\${esc(JSON.stringify(p, null, 2))}</pre>\` : '<p class="sub">Select a project to inspect its configuration.</p>'}
                </div>
              </div>
            </div>
          \`;
          break;
        }

        case 'source': {
          if (!p) { el.innerHTML = requireProjectHtml(); break; }
          el.innerHTML = \`
            <div class="card">
              <h2>4. Source Website Configuration &amp; Authentication</h2>
              <p class="sub">Configure source URL, platform type, discovery scope, authentication profile, crawl limits, and include/exclude rules. Credentials are referenced by key only and never exposed in browser JS.</p>
              <div class="grid-2">
                <div>
                  <label>Source URL</label><input id="sUrl" value="\${esc(p.source.url)}" />
                  <label>Source Type</label>
                  <select id="sType">
                    \${['website','spa','admin-dashboard','wordpress','shopify','static-directory','synthetic'].map(t => \`<option value="\${t}" \${p.source.type===t?'selected':''}>\${t}</option>\`).join('')}
                  </select>
                  <label>Source Platform Label</label><input id="sPlatform" value="\${esc(p.source.platform||'')}" placeholder="e.g. WordPress / WooCommerce / Square" />
                  <label>Discovery Scope</label>
                  <select id="sScope">
                    \${['full-site','marketing-only','catalog-only','admin-dashboard','custom'].map(t => \`<option value="\${t}" \${p.source.discoveryScope===t?'selected':''}>\${t}</option>\`).join('')}
                  </select>
                </div>
                <div>
                  <label>Authentication Mode</label>
                  <select id="sAuthMode">
                    \${['none','chrome-profile','playwright-storage','bearer','basic','cookie-jar'].map(t => \`<option value="\${t}" \${(p.source.auth?.mode||'none')===t?'selected':''}>\${t}</option>\`).join('')}
                  </select>
                  <label>Browser Profile Name (for Chrome/Playwright Runner)</label>
                  <input id="sChrome" value="\${esc(p.source.auth?.chromeProfile||'')}" placeholder="e.g. Profile 1" />
                  <label>Credential Reference Key (stored in backend secrets only)</label>
                  <input id="sCredRef" value="\${esc(p.source.auth?.credentialRef||'')}" placeholder="e.g. sourceSite.apiToken" />
                  <div class="grid-2">
                    <div><label>Max Pages</label><input id="sMaxPages" type="number" value="\${p.crawl.maxPages}" /></div>
                    <div><label>Max Depth</label><input id="sMaxDepth" type="number" value="\${p.crawl.maxDepth}" /></div>
                  </div>
                </div>
              </div>
              <div class="grid-2">
                <div><label>Include Regex Patterns (comma-separated)</label><input id="sInclude" value="\${esc((p.crawl.includePatterns||[]).join(', '))}" placeholder="/products/, /pages/" /></div>
                <div><label>Exclude Regex Patterns (comma-separated)</label><input id="sExclude" value="\${esc((p.crawl.excludePatterns||[]).join(', '))}" placeholder="/cart, /checkout" /></div>
              </div>
              <div class="btn-row">
                <button onclick="saveSourceConfig()">Save Source &amp; Auth Settings</button>
                <button class="secondary" onclick="runStage('audit')">Validate Configuration</button>
              </div>
            </div>
          \`;
          break;
        }

        case 'destination': {
          if (!p) { el.innerHTML = requireProjectHtml(); break; }
          el.innerHTML = \`
            <div class="card">
              <h2>5. Destination Website, CMS &amp; Database Configuration</h2>
              <p class="sub">Configure target URL, hosting platform, CMS architecture, database provider, and migrated content types/entities.</p>
              <div class="grid-2">
                <div>
                  <label>Target Destination URL</label><input id="dTargetUrl" value="\${esc(p.destination.targetUrl||'')}" placeholder="https://new-site.example/" />
                  <label>Target Platform</label>
                  <select id="dPlatform">
                    \${['cloudflare-workers','cloudflare-pages','nextjs','static-html','custom'].map(t => \`<option value="\${t}" \${p.destination.platform===t?'selected':''}>\${t}</option>\`).join('')}
                  </select>
                  <label>CMS Type</label>
                  <select id="dCmsType">
                    \${['custom-cms','headless','none'].map(t => \`<option value="\${t}" \${(p.destination.cms?.type||'none')===t?'selected':''}>\${t}</option>\`).join('')}
                  </select>
                  <label>CMS Admin URL</label><input id="dCmsUrl" value="\${esc(p.destination.cms?.adminUrl||'')}" placeholder="https://new-site.example/admin" />
                </div>
                <div>
                  <label>Database Provider</label>
                  <select id="dDbProvider">
                    \${['cloudflare-d1','sqlite','postgres','none'].map(t => \`<option value="\${t}" \${(p.destination.database?.provider||'none')===t?'selected':''}>\${t}</option>\`).join('')}
                  </select>
                  <label>Database Name</label><input id="dDbName" value="\${esc(p.destination.database?.databaseName||'')}" placeholder="my-target-db-dev" />
                  <label>Migrated Content Types (comma-separated)</label><input id="dContentTypes" value="\${esc((p.crawl.contentTypes||[]).join(', '))}" placeholder="pages, products, categories, documents" />
                  <label>Target Data Entities (comma-separated)</label><input id="dEntities" value="\${esc((p.crawl.dataEntities||[]).join(', '))}" placeholder="Product, Category, Page, MediaAsset" />
                </div>
              </div>
              <button onclick="saveDestinationConfig()">Save Destination, CMS &amp; Database Config</button>
            </div>
          \`;
          break;
        }

        case 'github': {
          if (!p) { el.innerHTML = requireProjectHtml(); break; }
          el.innerHTML = \`
            <div class="card">
              <h2>6. GitHub Repository &amp; Branch Configuration</h2>
              <p class="sub">Configure target GitHub organization, repository, branch, and pull-request workflow for generated destination output.</p>
              <div class="grid-2">
                <div>
                  <label>GitHub Organization / Owner</label><input id="gOrg" value="\${esc(p.destination.github?.organization||'')}" placeholder="my-org" />
                  <label>Repository Name</label><input id="gRepo" value="\${esc(p.destination.github?.repo||'')}" placeholder="target-website" />
                </div>
                <div>
                  <label>Target Branch</label><input id="gBranch" value="\${esc(p.destination.github?.branch||'main')}" />
                  <label class="check-row" style="margin-top:1.35rem;"><input type="checkbox" id="gPr" \${p.destination.github?.createPullRequest?'checked':''} /> Open Pull Request instead of direct push</label>
                </div>
              </div>
              <button onclick="saveGithubConfig()">Save GitHub Settings</button>
            </div>
          \`;
          break;
        }

        case 'milestones': {
          if (!p) { el.innerHTML = requireProjectHtml(); break; }
          const overall = state.milestones.length ? Math.round(state.milestones.reduce((s,m)=>s+m.completionPercent,0)/state.milestones.length) : 0;
          el.innerHTML = \`
            <div class="card">
              <div class="ms-head">
                <div>
                  <h2>7. Migration Workflow &amp; Milestone Management</h2>
                  <p class="sub" style="margin:0;">Execute milestones in dependency order with approval gates, logs, validation results, pause/retry/resume, and evidence of completion.</p>
                </div>
                <div style="min-width:200px;">
                  <div style="display:flex;justify-content:space-between;font-size:0.8rem;margin-bottom:0.25rem;"><span>Overall Progress</span><strong>\${overall}%</strong></div>
                  <div class="progress-track"><div class="progress-fill" style="width:\${overall}%"></div></div>
                </div>
              </div>
            </div>
            \${state.milestones.map(m => \`
              <div class="ms-item">
                <div class="ms-head">
                  <div>
                    <strong>\${esc(m.id)}: \${esc(m.title)}</strong>
                    <span class="badge \${esc(m.status)}" style="margin-left:0.5rem;">\${esc(m.status)}</span>
                    \${m.requiresApproval ? '<span class="badge warn" style="margin-left:0.35rem;">Approval Gate</span>' : ''}
                  </div>
                  <div class="btn-row">
                    <button class="sm" onclick="milestoneAction('\${esc(m.id)}','run')">Run</button>
                    \${m.status === 'awaiting_approval' ? \`<button class="success sm" onclick="milestoneAction('\${esc(m.id)}','approve')">Approve Gate</button>\` : ''}
                    <button class="secondary sm" onclick="milestoneAction('\${esc(m.id)}','pause')">Pause</button>
                    <button class="secondary sm" onclick="milestoneAction('\${esc(m.id)}','retry')">Retry</button>
                  </div>
                </div>
                <p class="sub" style="margin:0.45rem 0 0.6rem;">\${esc(m.description)}</p>
                <div class="grid-3" style="font-size:0.79rem;color:var(--muted);margin-bottom:0.55rem;">
                  <div><strong>Deliverables:</strong> \${esc(m.deliverables.join(' • '))}</div>
                  <div><strong>Dependencies:</strong> \${m.dependencies.length ? esc(m.dependencies.join(', ')) : 'None'}</div>
                  <div><strong>Completion:</strong> \${m.completionPercent}% \${m.approvedBy ? \`(Approved by \${esc(m.approvedBy)})\` : ''}</div>
                </div>
                \${m.blockers?.length ? \`<div style="color:var(--err);font-size:0.8rem;margin-bottom:0.4rem;"><strong>Blockers:</strong> \${esc(m.blockers.join('; '))}</div>\` : ''}
                \${m.errors?.length ? \`<div style="color:var(--err);font-size:0.8rem;margin-bottom:0.4rem;"><strong>Errors:</strong> \${esc(m.errors.join('; '))}</div>\` : ''}
                \${m.validationResults?.length ? \`<div style="margin-top:0.4rem;">\${m.validationResults.map(v => \`<span class="badge \${v.passed?'ok':'err'}" style="margin-right:0.35rem;">\${v.passed?'✓':'✗'} \${esc(v.check)}</span>\`).join('')}</div>\` : ''}
                \${m.logs?.length ? \`<details style="margin-top:0.5rem;"><summary style="cursor:pointer;color:var(--accent);font-size:0.79rem;">Logs &amp; Evidence (\${m.logs.length} log entries)</summary><pre>\${esc(m.logs.join('\\n'))}</pre></details>\` : ''}
              </div>
            \`).join('')}
          \`;
          break;
        }

        case 'discovery': {
          if (!p) { el.innerHTML = requireProjectHtml(); break; }
          const insp = state.artifacts.inspect_report;
          const crawl = state.artifacts.crawl_report;
          const pages = crawl?.pages || insp?.samplePages || [];
          el.innerHTML = \`
            <div class="card">
              <div class="ms-head" style="margin-bottom:0.75rem;">
                <div><h2>8. Website Discovery &amp; Navigation Inspection</h2><p class="sub" style="margin:0;">Inspect discovered pages, URL hierarchy, HTTP status codes, and extracted navigation menus.</p></div>
                <div class="btn-row">
                  <button onclick="runStage('inspect')">Run Discovery Inspection</button>
                  <button class="secondary" onclick="runStage('crawl')">Run Full Crawl</button>
                </div>
              </div>
              \${!pages.length ? '<p class="sub">No discovery results yet. Click "Run Discovery Inspection" to scan the configured source.</p>' : \`
              <table>
                <thead><tr><th>Path</th><th>Title</th><th>Status</th><th>Depth</th><th>Navigation Links</th><th>Assets</th></tr></thead>
                <tbody>
                  \${pages.map(pg => \`<tr>
                    <td><code>\${esc(pg.path)}</code></td>
                    <td>\${esc(pg.title)}</td>
                    <td><span class="badge ok">\${pg.statusCode}</span></td>
                    <td>\${pg.depth}</td>
                    <td>\${(pg.navigationLinks||[]).map(n => \`<span class="badge" style="margin:0 0.2rem 0.2rem 0;">\${esc(n.text)}</span>\`).join('') || '—'}</td>
                    <td>\${pg.assetsCount ?? pg.assets?.length ?? 0}</td>
                  </tr>\`).join('')}
                </tbody>
              </table>\`}
            </div>
          \`;
          break;
        }

        case 'extraction': {
          if (!p) { el.innerHTML = requireProjectHtml(); break; }
          const crawl = state.artifacts.crawl_report;
          const allAssets = (crawl?.pages || []).flatMap(pg => pg.assets || []);
          el.innerHTML = \`
            <div class="card">
              <div class="ms-head" style="margin-bottom:0.75rem;">
                <div><h2>9. Content, Data, Document &amp; Asset Extraction</h2><p class="sub" style="margin:0;">Extracted page metadata, structured fields (price, SKU, custom CSS rules), documents (PDFs), images, and logo candidates.</p></div>
                <div class="btn-row">
                  <button onclick="runStage('crawl')">Extract Content &amp; Assets</button>
                  <button class="secondary" onclick="runStage('export')">Generate Normalized Export</button>
                </div>
              </div>
              \${!crawl ? '<p class="sub">No extraction artifacts yet. Click "Extract Content &amp; Assets".</p>' : \`
              <div class="kpi-grid">
                <div class="kpi"><div class="label">Pages Crawled</div><div class="val">\${crawl.pagesCrawled}</div></div>
                <div class="kpi"><div class="label">Assets Discovered</div><div class="val">\${crawl.assetsDiscovered}</div></div>
                <div class="kpi"><div class="label">Logo Candidates</div><div class="val">\${allAssets.filter(a=>a.isLogoCandidate).length}</div></div>
                <div class="kpi"><div class="label">Documents (PDF/CSV)</div><div class="val">\${allAssets.filter(a=>a.type==='document').length}</div></div>
              </div>
              <h3>Extracted Pages &amp; Structured Fields</h3>
              <table style="margin-bottom:1.25rem;">
                <thead><tr><th>Path</th><th>Title &amp; Meta Description</th><th>Headings</th><th>Extracted Fields</th></tr></thead>
                <tbody>
                  \${crawl.pages.map(pg => \`<tr>
                    <td><code>\${esc(pg.path)}</code></td>
                    <td><strong>\${esc(pg.title)}</strong><br/><span style="color:var(--muted);font-size:0.78rem;">\${esc(pg.metaDescription||'—')}</span></td>
                    <td>\${(pg.headings||[]).slice(0,3).map(h=>\`H\${h.level}: \${esc(h.text)}\`).join('<br/>')}</td>
                    <td><code>\${esc(JSON.stringify(pg.extractedFields||{}))}</code></td>
                  </tr>\`).join('')}
                </tbody>
              </table>
              <h3>Asset &amp; Document Manifest</h3>
              <table>
                <thead><tr><th>Type</th><th>Source URL</th><th>Alt / Label</th><th>Logo Candidate</th></tr></thead>
                <tbody>
                  \${allAssets.map(a => \`<tr>
                    <td><span class="badge">\${esc(a.type)}</span></td>
                    <td><code>\${esc(a.sourceUrl)}</code></td>
                    <td>\${esc(a.alt||'—')}</td>
                    <td>\${a.isLogoCandidate ? '<span class="badge warn">Old Logo — Remove/Replace</span>' : 'No'}</td>
                  </tr>\`).join('')}
                </tbody>
              </table>\`}
            </div>
          \`;
          break;
        }

        case 'transform': {
          if (!p) { el.innerHTML = requireProjectHtml(); break; }
          const build = state.artifacts.destination_build;
          el.innerHTML = \`
            <div class="card">
              <div class="ms-head" style="margin-bottom:0.75rem;">
                <div><h2>10. Data Transformation &amp; Destination Generation</h2><p class="sub" style="margin:0;">Generate target destination HTML files, CMS-ready manifest, theme variables, and CMS logo slots.</p></div>
                <button onclick="runStage('build')">Build Destination Bundle</button>
              </div>
              \${!build ? '<p class="sub">No destination build generated yet. Complete extraction/rebranding and click "Build Destination Bundle".</p>' : \`
              <p><strong>Generated Brand:</strong> \${esc(build.brand)} | <strong>Domain:</strong> \${esc(build.domain)} | <strong>Files:</strong> \${build.pageCount}</p>
              <table>
                <thead><tr><th>Output File</th><th>Title</th><th>Size</th><th>HTML Preview</th></tr></thead>
                <tbody>
                  \${build.files.map(f => \`<tr>
                    <td><code>\${esc(f.path)}</code></td>
                    <td>\${esc(f.title)}</td>
                    <td>\${f.sizeBytes} B</td>
                    <td><details><summary style="cursor:pointer;color:var(--accent);">View snippet</summary><pre>\${esc(f.htmlPreview)}</pre></details></td>
                  </tr>\`).join('')}
                </tbody>
              </table>
              <h3 style="margin-top:1rem;">Destination Manifest</h3>
              <pre>\${esc(JSON.stringify(build.manifest, null, 2))}</pre>\`}
            </div>
          \`;
          break;
        }

        case 'rebranding': {
          if (!p) { el.innerHTML = requireProjectHtml(); break; }
          const r = p.rebranding;
          const preview = state.artifacts.rebrand_preview;
          const liveRep = state.artifacts.rebrand_report;
          const activeRep = liveRep || preview;
          el.innerHTML = \`
            <div class="card">
              <h2>11. Rebranding Configuration, Preview &amp; Approval</h2>
              <p class="sub">Configure old/new brands, company names, domains, logo/favicon strategy, theme tokens, SEO rules, and protected/ambiguous terms. Preview before applying, and rollback anytime.</p>
              <div class="grid-2">
                <div>
                  <label>Old Brand</label><input id="rOldBrand" value="\${esc(r.oldBrand)}" />
                  <label>New Brand</label><input id="rNewBrand" value="\${esc(r.newBrand)}" />
                  <label>Old Company Name</label><input id="rOldCo" value="\${esc(r.oldCompanyName||'')}" />
                  <label>New Company Name</label><input id="rNewCo" value="\${esc(r.newCompanyName||'')}" />
                  <label>Old Domain</label><input id="rOldDom" value="\${esc(r.oldDomain)}" />
                  <label>New Domain</label><input id="rNewDom" value="\${esc(r.newDomain)}" />
                </div>
                <div>
                  <label>Logo Strategy</label>
                  <select id="rLogoStrat">
                    \${['cms-slot','placeholder','replace'].map(s=>\`<option value="\${s}" \${(r.logo?.strategy||'cms-slot')===s?'selected':''}>\${s}</option>\`).join('')}
                  </select>
                  <div class="grid-2">
                    <div><label>Primary Theme Color</label><input id="rColor" value="\${esc(r.theme?.primaryColor||'#0f172a')}" /></div>
                    <div><label>Font Family</label><input id="rFont" value="\${esc(r.theme?.fontFamily||'Inter, sans-serif')}" /></div>
                  </div>
                  <label>Protected Terms (never replaced — comma-separated)</label>
                  <input id="rProtected" value="\${esc((r.protectedTerms||[]).join(', '))}" />
                  <label>Ambiguous Terms (require manual approval — comma-separated)</label>
                  <input id="rAmbiguous" value="\${esc((r.ambiguousTerms||[]).join(', '))}" />
                  <label class="check-row"><input type="checkbox" id="rCanonical" \${r.seo?.updateCanonicalUrls!==false?'checked':''} /> Rewrite canonical URLs, Open Graph &amp; internal links</label>
                </div>
              </div>
              <div class="btn-row">
                <button onclick="saveRebrandConfig()">Save Rebranding Rules</button>
                <button class="secondary" onclick="runStage('rebrand',{dryRun:true})">1. Run Dry-Run Preview</button>
                <button class="success" onclick="applyApprovedRebrand()">2. Approve &amp; Apply Rebrand</button>
                <button class="warn" onclick="runStage('rollback')">Rollback to Source Snapshot</button>
              </div>
            </div>
            \${activeRep ? \`
            <div class="card">
              <h3>Rebranding Report (\${activeRep.dryRun ? 'DRY-RUN PREVIEW' : 'APPLIED'}) — Validation: <span class="badge \${activeRep.passedValidation?'ok':'err'}">\${activeRep.passedValidation?'PASSED':'FAILED'}</span></h3>
              <div class="kpi-grid">
                <div class="kpi"><div class="label">Total Replacements</div><div class="val">\${activeRep.totalReplacements}</div></div>
                <div class="kpi"><div class="label">Ambiguous Flagged</div><div class="val" style="color:var(--warn);">\${activeRep.ambiguousCount}</div></div>
                <div class="kpi"><div class="label">Protected Skipped</div><div class="val">\${activeRep.skippedProtectedCount}</div></div>
                <div class="kpi"><div class="label">Old Logos Removed</div><div class="val">\${activeRep.removedLogoAssets.length}</div></div>
                <div class="kpi"><div class="label">Remaining Old-Brand Refs</div><div class="val" style="color:\${activeRep.remainingOldBrandMatches.length?'var(--err)':'var(--ok)'};">\${activeRep.remainingOldBrandMatches.length}</div></div>
              </div>
              <table>
                <thead><tr><th>Approve</th><th>Page / Field</th><th>Rule</th><th>Original &rarr; Replacement</th><th>Risk</th></tr></thead>
                <tbody>
                  \${(activeRep.proposedReplacements||[]).slice(0,40).map(item => \`<tr>
                    <td>\${item.ambiguous ? \`<input type="checkbox" \${state.approvedRebrandIds.has(item.id)?'checked':''} onchange="toggleRebrandApproval('\${esc(item.id)}',this.checked)" />\` : '✓ Auto'}</td>
                    <td><code>\${esc(item.fileOrPage)}</code> <small style="color:var(--muted);">(\${esc(item.field)})</small></td>
                    <td>\${esc(item.rule)}</td>
                    <td><del style="color:var(--err);">\${esc(item.original)}</del> &rarr; <strong style="color:var(--ok);">\${esc(item.replacement)}</strong></td>
                    <td><span class="badge \${item.ambiguous?'warn':'ok'}">\${esc(item.risk)}</span></td>
                  </tr>\`).join('')}
                </tbody>
              </table>
            </div>\` : ''}
          \`;
          break;
        }

        case 'qa': {
          if (!p) { el.innerHTML = requireProjectHtml(); break; }
          const comp = state.artifacts.comparison_report;
          const qa = state.artifacts.qa_report;
          el.innerHTML = \`
            <div class="card">
              <div class="ms-head" style="margin-bottom:0.75rem;">
                <div><h2>12. Source-to-Target Comparison &amp; Automated QA</h2><p class="sub" style="margin:0;">Verify page coverage, title transformation, brand replacement integrity, and zero old-brand leaks.</p></div>
                <div class="btn-row">
                  <button class="secondary" onclick="runStage('compare')">Run Comparison</button>
                  <button onclick="runStage('test')">Run Full Automated QA</button>
                </div>
              </div>
              \${qa ? \`
                <div class="kpi-grid">
                  <div class="kpi"><div class="label">QA Gate</div><div class="val" style="color:\${qa.passed?'var(--ok)':'var(--err)'};">\${qa.passed?'PASSED':'FAILED'}</div></div>
                  <div class="kpi"><div class="label">Checks Passed</div><div class="val">\${qa.passedChecks} / \${qa.totalChecks}</div></div>
                  <div class="kpi"><div class="label">Page Coverage</div><div class="val">\${comp?.coveragePercent ?? 0}%</div></div>
                </div>
                <table style="margin-bottom:1.25rem;">
                  <thead><tr><th>QA Check</th><th>Status</th><th>Details</th></tr></thead>
                  <tbody>
                    \${qa.checks.map(c => \`<tr><td><strong>\${esc(c.name)}</strong></td><td><span class="badge \${c.passed?'ok':'err'}">\${c.passed?'PASS':'FAIL'}</span></td><td>\${esc(c.details)}</td></tr>\`).join('')}
                  </tbody>
                </table>\` : '<p class="sub">No QA report yet. Click "Run Full Automated QA".</p>'}
              \${comp ? \`
                <h3>Side-by-Side Page Comparison</h3>
                <table>
                  <thead><tr><th>Path</th><th>Source Title</th><th>Target Title</th><th>Old Brand Leak?</th><th>New Brand Present?</th><th>Words (Src &rarr; Tgt)</th></tr></thead>
                  <tbody>
                    \${comp.pageComparisons.map(c => \`<tr>
                      <td><code>\${esc(c.path)}</code></td>
                      <td>\${esc(c.sourceTitle)}</td>
                      <td><strong>\${esc(c.targetTitle)}</strong></td>
                      <td>\${c.oldBrandPresentInTarget ? '<span class="badge err">YES (LEAK)</span>' : '<span class="badge ok">None</span>'}</td>
                      <td>\${c.newBrandPresentInTarget ? '<span class="badge ok">Verified</span>' : '<span class="badge">N/A</span>'}</td>
                      <td>\${c.sourceWordCount} &rarr; \${c.targetWordCount}</td>
                    </tr>\`).join('')}
                  </tbody>
                </table>\` : ''}
            </div>
          \`;
          break;
        }

        case 'jobs': {
          const filtered = state.activeProjectId ? state.jobs.filter(j => j.projectId === state.activeProjectId) : state.jobs;
          el.innerHTML = \`
            <div class="card">
              <h2>13. Job Execution, Progress, Logs, Pause, Retry &amp; Resume</h2>
              <p class="sub">Real-time execution log with secret-redacted audit entries and pause/resume/retry controls.</p>
              \${!filtered.length ? '<p class="sub">No jobs executed yet for this project.</p>' : \`
              <table>
                <thead><tr><th>Job ID / Stage</th><th>Status</th><th>Progress</th><th>Attempt</th><th>Actions</th><th>Logs</th></tr></thead>
                <tbody>
                  \${filtered.map(j => \`<tr>
                    <td><code>\${esc(j.id)}</code><br/><span class="badge info">\${esc(j.stage)}</span></td>
                    <td><span class="badge \${esc(j.status)}">\${esc(j.status)}</span>\${j.error ? \`<br/><small style="color:var(--err);">\${esc(j.error)}</small>\` : ''}</td>
                    <td style="min-width:100px;"><div class="progress-track"><div class="progress-fill" style="width:\${j.progress ?? (j.status==='completed'?100:0)}%"></div></div><small>\${j.progress ?? 0}%</small></td>
                    <td>\${j.attempt} / \${j.maxAttempts}</td>
                    <td><div class="btn-row">
                      <button class="secondary sm" onclick="jobAction('\${esc(j.id)}','pause')">Pause</button>
                      <button class="secondary sm" onclick="jobAction('\${esc(j.id)}','resume')">Resume</button>
                      <button class="warn sm" onclick="jobAction('\${esc(j.id)}','retry')">Retry</button>
                    </div></td>
                    <td><details><summary style="cursor:pointer;color:var(--accent);">Logs (\${(j.logs||[]).length})</summary><pre>\${esc((j.logs||[]).map(l=>\`[\${l.timestamp}] [\${l.level}] \${l.message}\`).join('\\n'))}</pre></details></td>
                  </tr>\`).join('')}
                </tbody>
              </table>\`}
            </div>
          \`;
          break;
        }

        case 'reports': {
          el.innerHTML = \`
            <div class="card">
              <h2>14. Reports, Audit History &amp; Exports</h2>
              <p class="sub">Download portable migration, rebranding, comparison, and QA reports, and review the immutable audit trail.</p>
              \${p ? \`
              <div class="btn-row" style="margin-bottom:1.25rem;">
                <a href="/api/projects/\${esc(p.id)}/export/json" target="_blank"><button>Download Full JSON Report</button></a>
                <a href="/api/projects/\${esc(p.id)}/export/markdown" target="_blank"><button class="secondary">Download Markdown Report</button></a>
                <a href="/api/projects/\${esc(p.id)}/export/csv" target="_blank"><button class="secondary">Download Pages CSV</button></a>
              </div>\` : ''}
              <h3>Audit Trail (Latest Events)</h3>
              <table>
                <thead><tr><th>Timestamp</th><th>Actor</th><th>Project</th><th>Action</th><th>Details</th></tr></thead>
                <tbody>
                  \${state.audit.map(a => \`<tr>
                    <td style="white-space:nowrap;">\${esc(a.createdAt)}</td>
                    <td><span class="badge">\${esc(a.actor)}</span></td>
                    <td>\${esc(a.projectId||'global')}</td>
                    <td><strong>\${esc(a.action)}</strong></td>
                    <td><code>\${esc(JSON.stringify(a.details||{}))}</code></td>
                  </tr>\`).join('')}
                </tbody>
              </table>
            </div>
          \`;
          break;
        }

        case 'deployment': {
          const dep = state.deployment || {};
          el.innerHTML = \`
            <div class="card">
              <h2>15. Deployment Configuration &amp; Status</h2>
              <p class="sub">Architecture separation between the Cloudflare Workers control plane and the dedicated Node.js Playwright/Chromium browser runner.</p>
              <div class="grid-2">
                <div class="ms-item">
                  <h3>Cloudflare Workers Control Plane</h3>
                  <p><strong>Provider:</strong> \${esc(dep.controlPlane?.provider)}</p>
                  <p><strong>Runtime:</strong> <span class="badge info">\${esc(dep.controlPlane?.runtime)}</span></p>
                  <p><strong>Environment:</strong> <span class="badge ok">\${esc(dep.controlPlane?.environment)}</span></p>
                  <p><strong>Database:</strong> \${esc(dep.controlPlane?.database)}</p>
                  <p><strong>Dev URL:</strong> <a href="\${esc(dep.controlPlane?.devUrl)}" target="_blank" style="color:var(--accent);">\${esc(dep.controlPlane?.devUrl)}</a></p>
                </div>
                <div class="ms-item">
                  <h3>Dedicated Browser Execution Runner</h3>
                  <p><strong>Architecture:</strong> \${esc(dep.browserRunner?.architecture)}</p>
                  <p><strong>Adapters:</strong> \${esc((dep.browserRunner?.supportedAdapters||[]).join(', '))}</p>
                  <p><strong>Security:</strong> \${esc(dep.security?.authMode)} | \${esc(dep.security?.rateLimiting)}</p>
                  <p><strong>Secrets:</strong> \${esc(dep.security?.secretStorage)}</p>
                </div>
              </div>
              \${p ? \`
              <h3 style="margin-top:1rem;">Active Project Deployment Target</h3>
              <div class="grid-3">
                <div><label>Provider</label><input id="depProv" value="\${esc(p.destination.deployment?.provider||'cloudflare-workers')}" /></div>
                <div><label>Worker / App Name</label><input id="depWorker" value="\${esc(p.destination.deployment?.workerName||'')}" /></div>
                <div><label>Environment</label>
                  <select id="depEnv">
                    \${['development','staging','production'].map(e=>\`<option value="\${e}" \${(p.destination.deployment?.environment||'development')===e?'selected':''}>\${e}</option>\`).join('')}
                  </select>
                </div>
              </div>
              <button onclick="saveDeploymentConfig()">Save Project Deployment Settings</button>\` : ''}
            </div>
          \`;
          break;
        }
      }
    }

    function applyWizardProfile(pid) {
      const prof = state.profiles.find(x => x.id === pid);
      if (!prof) return;
      if (prof.template?.crawl?.adapter) document.getElementById('wAdapter').value = prof.template.crawl.adapter;
      if (prof.template?.destination?.platform) document.getElementById('wPlatform').value = prof.template.destination.platform;
      if (prof.template?.destination?.database?.provider) document.getElementById('wDb').value = prof.template.destination.database.provider;
      toast('Loaded template settings from profile: ' + prof.name);
    }

    async function submitWizardProject() {
      const id = document.getElementById('wId').value.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-');
      const adapter = document.getElementById('wAdapter').value;
      const payload = {
        id,
        name: document.getElementById('wName').value.trim(),
        profileId: document.getElementById('wProfile').value || undefined,
        source: {
          url: document.getElementById('wSourceUrl').value.trim(),
          type: adapter === 'synthetic' ? 'synthetic' : 'website',
          syntheticSiteId: adapter === 'synthetic' ? document.getElementById('wSynth').value : undefined,
          discoveryScope: 'full-site',
          auth: { mode: 'none' },
        },
        crawl: {
          adapter,
          maxPages: 50,
          maxDepth: 3,
          followSitemap: true,
          downloadAssets: true,
          extractDocuments: true,
        },
        rebranding: {
          enabled: true,
          oldBrand: document.getElementById('wOldBrand').value.trim(),
          newBrand: document.getElementById('wNewBrand').value.trim(),
          oldDomain: document.getElementById('wOldDomain').value.trim(),
          newDomain: document.getElementById('wNewDomain').value.trim(),
          logo: { strategy: 'cms-slot', placeholderText: document.getElementById('wNewBrand').value.trim(), removeOldLogoPatterns: ['logo'] },
          seo: { updateCanonicalUrls: true, rewriteInternalLinks: true, updateOpenGraph: true },
        },
        destination: {
          outputDir: './output/' + id,
          platform: document.getElementById('wPlatform').value,
          cms: { enabled: true, type: 'custom-cms' },
          database: { provider: document.getElementById('wDb').value },
          github: {
            organization: document.getElementById('wGhOrg').value.trim(),
            repo: document.getElementById('wGhRepo').value.trim(),
            branch: 'main',
          },
          deployment: { provider: 'cloudflare-workers', environment: 'development' },
        },
        approvals: {
          requireRebrandApproval: document.getElementById('wReqApproval').checked,
          requireDeploymentApproval: document.getElementById('wReqApproval').checked,
          requireZeroOldBrandRefs: true,
        },
        qa: { requireZeroOldBrandRefs: true, minPageCoveragePercent: 90 },
      };
      try {
        await api('/api/projects', { method: 'POST', body: JSON.stringify(payload) });
        toast('Project "' + payload.name + '" created and milestones initialized.');
        state.activeProjectId = payload.id;
        await refreshAll();
        await switchSection('milestones');
      } catch (e) { toast('Create failed: ' + e.message); }
    }

    async function saveNewProfile() {
      const id = document.getElementById('profId').value.trim();
      const name = document.getElementById('profName').value.trim();
      const description = document.getElementById('profDesc').value.trim();
      try {
        await api('/api/profiles', {
          method: 'POST',
          body: JSON.stringify({ id, name, description, template: state.activeProject || {} }),
        });
        toast('Reusable profile saved.');
        await refreshAll();
      } catch (e) { toast('Error: ' + e.message); }
    }

    function saveSourceConfig() {
      saveActiveProjectPatch(c => {
        c.source.url = document.getElementById('sUrl').value.trim();
        c.source.type = document.getElementById('sType').value;
        c.source.platform = document.getElementById('sPlatform').value.trim();
        c.source.discoveryScope = document.getElementById('sScope').value;
        c.source.auth = {
          mode: document.getElementById('sAuthMode').value,
          chromeProfile: document.getElementById('sChrome').value.trim() || undefined,
          credentialRef: document.getElementById('sCredRef').value.trim() || undefined,
        };
        c.crawl.maxPages = Number(document.getElementById('sMaxPages').value) || 50;
        c.crawl.maxDepth = Number(document.getElementById('sMaxDepth').value) || 3;
        c.crawl.includePatterns = document.getElementById('sInclude').value.split(',').map(s=>s.trim()).filter(Boolean);
        c.crawl.excludePatterns = document.getElementById('sExclude').value.split(',').map(s=>s.trim()).filter(Boolean);
      }, 'Source & authentication configuration saved.');
    }

    function saveDestinationConfig() {
      saveActiveProjectPatch(c => {
        c.destination.targetUrl = document.getElementById('dTargetUrl').value.trim();
        c.destination.platform = document.getElementById('dPlatform').value;
        c.destination.cms = { enabled: document.getElementById('dCmsType').value !== 'none', type: document.getElementById('dCmsType').value, adminUrl: document.getElementById('dCmsUrl').value.trim() };
        c.destination.database = { provider: document.getElementById('dDbProvider').value, databaseName: document.getElementById('dDbName').value.trim() };
        c.crawl.contentTypes = document.getElementById('dContentTypes').value.split(',').map(s=>s.trim()).filter(Boolean);
        c.crawl.dataEntities = document.getElementById('dEntities').value.split(',').map(s=>s.trim()).filter(Boolean);
      }, 'Destination, CMS & database configuration saved.');
    }

    function saveGithubConfig() {
      saveActiveProjectPatch(c => {
        c.destination.github = {
          organization: document.getElementById('gOrg').value.trim(),
          repo: document.getElementById('gRepo').value.trim(),
          branch: document.getElementById('gBranch').value.trim() || 'main',
          createPullRequest: document.getElementById('gPr').checked,
        };
      }, 'GitHub repository settings saved.');
    }

    function saveRebrandConfig() {
      saveActiveProjectPatch(c => {
        c.rebranding.oldBrand = document.getElementById('rOldBrand').value.trim();
        c.rebranding.newBrand = document.getElementById('rNewBrand').value.trim();
        c.rebranding.oldCompanyName = document.getElementById('rOldCo').value.trim();
        c.rebranding.newCompanyName = document.getElementById('rNewCo').value.trim();
        c.rebranding.oldDomain = document.getElementById('rOldDom').value.trim();
        c.rebranding.newDomain = document.getElementById('rNewDom').value.trim();
        c.rebranding.logo = { ...(c.rebranding.logo||{}), strategy: document.getElementById('rLogoStrat').value, placeholderText: c.rebranding.newBrand, removeOldLogoPatterns: ['logo','brandmark'] };
        c.rebranding.theme = { ...(c.rebranding.theme||{}), primaryColor: document.getElementById('rColor').value.trim(), fontFamily: document.getElementById('rFont').value.trim() };
        c.rebranding.protectedTerms = document.getElementById('rProtected').value.split(',').map(s=>s.trim()).filter(Boolean);
        c.rebranding.ambiguousTerms = document.getElementById('rAmbiguous').value.split(',').map(s=>s.trim()).filter(Boolean);
        c.rebranding.seo = { updateCanonicalUrls: document.getElementById('rCanonical').checked, rewriteInternalLinks: document.getElementById('rCanonical').checked, updateOpenGraph: document.getElementById('rCanonical').checked };
      }, 'Rebranding rules saved.');
    }

    function saveDeploymentConfig() {
      saveActiveProjectPatch(c => {
        c.destination.deployment = {
          ...(c.destination.deployment||{}),
          provider: document.getElementById('depProv').value.trim(),
          workerName: document.getElementById('depWorker').value.trim(),
          environment: document.getElementById('depEnv').value,
        };
      }, 'Deployment settings saved.');
    }

    function toggleRebrandApproval(id, checked) {
      if (checked) state.approvedRebrandIds.add(id);
      else state.approvedRebrandIds.delete(id);
    }

    function applyApprovedRebrand() {
      runStage('rebrand', { dryRun: false, approvedIds: Array.from(state.approvedRebrandIds) });
    }

    async function bootstrap() {
      const me = await api('/api/auth/me');
      if (me.authenticated) {
        state.user = me.user;
        document.getElementById('loginScreen').classList.add('hidden');
        document.getElementById('appShell').classList.remove('hidden');
        document.getElementById('activeUserBadge').textContent = 'Signed in: ' + me.user;
        await refreshAll();
      } else {
        document.getElementById('loginScreen').classList.remove('hidden');
        document.getElementById('appShell').classList.add('hidden');
      }
    }

    bootstrap();
  </script>
</body>
</html>`;
}
