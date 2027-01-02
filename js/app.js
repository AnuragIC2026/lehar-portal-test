/* App shell: picks the live or demo API, handles sign-in state, routing and the sidebar. */
(function () {
  const L = window.L;
  const esc = L.esc;
  const cfg = window.LEHAR_CONFIG || {};
  const isDemo = cfg.mode === 'demo' || (cfg.mode !== 'live' && (location.protocol === 'file:' || /\.github\.io$/.test(location.hostname)));
  L.api = isDemo ? L.apiDemo : L.apiLive;
  L.isDemo = isDemo;
  L.state = { user: null, refs: null };
  L.views = L.views || {};

  /* ---------- Reference data (phases, universities, users) ---------- */
  L.loadRefs = async function (force = false) {
    if (L.state.refs && !force) return L.state.refs;
    const [ph, un, us, co, so] = await Promise.all([L.api.get('/settings/phases'), L.api.get('/settings/universities'), L.api.get('/users/lite'),
      L.api.get('/settings/countries'), L.api.get('/settings/sources')]);
    L.state.refs = { phases: ph.phases, universities: un.universities, users: us.users, countries: co.countries, sources: so.sources };
    return L.state.refs;
  };
  L.managers = () => (L.state.refs ? L.state.refs.users.filter((u) => u.role === 'manager' && u.active) : []);

  /* ---------- Routing ---------- */
  function parseHash() {
    const raw = location.hash.replace(/^#/, '') || '/dashboard';
    const [path, qs] = raw.split('?');
    return { path, query: Object.fromEntries(new URLSearchParams(qs || '')) };
  }
  /* Phones: list tables marked cards-sm are shown as stacked cards (see styles.css). Each cell gets its
     column name as data-label, and the first real cell is the card's title. */
  function labelTables(root) {
    root.querySelectorAll('table.cards-sm:not([data-labelled]), table.cards-md:not([data-labelled])').forEach((t) => {
      const heads = [...t.querySelectorAll('thead th')].map((th) => (th.querySelector('.sr-only') ? '' : th.textContent.trim()));
      t.querySelectorAll('tbody tr').forEach((tr) => {
        let main = false;
        [...tr.children].forEach((td, i) => {
          if (heads[i] && !td.hasAttribute('data-label')) td.setAttribute('data-label', heads[i]);
          if (!main && !td.classList.contains('check')) { td.classList.add('cell-main'); main = true; }
        });
      });
      t.setAttribute('data-labelled', '');
    });
  }
  new MutationObserver(() => labelTables(document)).observe(document.documentElement, { childList: true, subtree: true });
  L.go = (hash) => { if (location.hash === hash) render(); else location.hash = hash; };
  L.refresh = () => render();
  L.setQuery = (query) => {
    const { path } = parseHash();
    const qs = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== '' && v != null)).toString();
    history.replaceState(null, '', `#${path}${qs ? `?${qs}` : ''}`);
  };

  const PUBLIC = ['/login', '/forgot'];
  const ROUTES = [
    { re: /^\/login$/, view: 'login', public: true },
    { re: /^\/forgot$/, view: 'forgot', public: true },
    { re: /^\/change-password$/, view: 'changePassword', bare: true },
    { re: /^\/dashboard$/, view: 'dashboard', nav: 'dashboard' },
    { re: /^\/students$/, view: 'students', nav: 'students' },
    { re: /^\/students\/(\d+)$/, view: 'student', nav: 'students', params: ['id'] },
    { re: /^\/reports$/, view: 'reports', nav: 'reports', staff: true },
    { re: /^\/repository$/, view: 'repository', nav: 'repository', staff: true },
    { re: /^\/marketing$/, view: 'marketing', nav: 'marketing', staff: true },
    { re: /^\/settings\/sources$/, view: 'sources', nav: 'sources', staff: true },
    { re: /^\/activity$/, view: 'activity', nav: 'activity', staff: true },
    { re: /^\/messages$/, view: 'messages', nav: 'messages' },
    { re: /^\/messages\/(\d+)$/, view: 'messages', nav: 'messages', params: ['cid'], staff: true },
    { re: /^\/settings\/users$/, view: 'users', nav: 'users', staff: true },
    { re: /^\/settings\/phases$/, view: 'phases', nav: 'phases', staff: true },
    { re: /^\/settings\/universities$/, view: 'universities', nav: 'universities', staff: true },
    { re: /^\/settings\/countries$/, view: 'countries', nav: 'countries', staff: true },
    { re: /^\/search$/, view: 'search', nav: 'search' },
    { re: /^\/outbox$/, view: 'outbox', nav: 'outbox', staff: true, demoOnly: true }
  ];

  L.onAuthError = (err) => {
    if (err.code === 'MUST_CHANGE_PASSWORD') { if (parseHash().path !== '/change-password') L.go('#/change-password'); return; }
    L.state.user = null;
    L.state.refs = null;
    if (!PUBLIC.includes(parseHash().path)) L.go('#/login');
  };

  /* Pages can register clean-up work (timers, listeners) that runs when the person leaves the page. */
  let leaveFns = [];
  L.onLeave = (fn) => leaveFns.push(fn);
  function runLeave() { const fns = leaveFns; leaveFns = []; fns.forEach((f) => { try { f(); } catch (e) { /* ignore */ } }); }

  /* Unread message badge in the menu, refreshed every 20 seconds and whenever a chat is read. */
  let unreadTimer = null;
  L.refreshUnread = async () => {
    if (!L.state.user || L.state.user.mustChangePassword) return;
    try {
      const { total } = await L.api.get('/chat/unread');
      L.state.unread = total;
      document.querySelectorAll('[data-unread]').forEach((b) => { b.textContent = total > 99 ? '99+' : String(total); b.hidden = !total; });
      const notice = document.querySelector('[data-unread-notice]');
      if (notice) notice.hidden = !total;
      const n = document.querySelector('[data-unread-count]');
      if (n) n.textContent = `${total} unread message${total === 1 ? '' : 's'}`;
    } catch (e) { /* signed out or offline */ }
  };
  function startUnreadPolling() {
    if (unreadTimer) return;
    unreadTimer = setInterval(L.refreshUnread, 20000);
    window.addEventListener('storage', L.refreshUnread);
  }
  function stopUnreadPolling() {
    clearInterval(unreadTimer); unreadTimer = null;
    window.removeEventListener('storage', L.refreshUnread);
  }

  let renderSeq = 0;
  async function render() {
    const seq = ++renderSeq;
    runLeave();
    const { path, query } = parseHash();
    const app = document.getElementById('app');
    document.getElementById('modal-root').innerHTML = '';
    const r = ROUTES.find((x) => x.re.test(path));
    if (!r) return L.go('#/dashboard');

    if (!r.public && !L.state.user) {
      try {
        const me = await L.api.get('/auth/me');
        L.state.user = me.user;
      } catch (e) {
        if (seq === renderSeq) L.go('#/login');
        return;
      }
    }
    const user = L.state.user;
    if (r.public && user && !user.mustChangePassword) return L.go('#/dashboard');
    if (user && user.mustChangePassword && r.view !== 'changePassword' && !r.public) return L.go('#/change-password');
    if (r.admin && user.role !== 'admin') return L.go('#/dashboard');
    if (r.staff && !L.isStaff(user)) return L.go('#/dashboard');
    if (r.demoOnly && !L.isDemo) return L.go('#/dashboard');

    const params = {};
    if (r.params) { const m = path.match(r.re); r.params.forEach((k, i) => { params[k] = m[i + 1]; }); }
    const ctx = { user, query, params, path };

    let target;
    if (r.public || r.bare) {
      app.innerHTML = '<div class="view"></div>';
      target = app.firstElementChild;
    } else {
      if (!app.querySelector('.shell')) app.innerHTML = shellHtml(user);
      else updateShell(user);
      markNav(r.nav);
      const gs = app.querySelector('#gs-q');
      if (gs && document.activeElement !== gs) gs.value = r.view === 'search' ? (query.q || '') : '';
      const main = app.querySelector('.page');
      main.innerHTML = '<div class="view"><div class="boot">Loading…</div></div>';
      target = main.firstElementChild;
      app.querySelector('.shell').classList.remove('nav-open');
    }
    try {
      if (!r.public && !r.bare) await L.loadRefs();
      if (seq !== renderSeq) return;
      await L.views[r.view](target, ctx);
      if (!r.public && !r.bare) { startUnreadPolling(); L.refreshUnread(); }
      const h1 = target.querySelector('h1');
      document.title = `${h1 ? h1.textContent + ' · ' : ''}Lehar · Samudra Global`;
    } catch (err) {
      if (err.status === 401 || err.code === 'MUST_CHANGE_PASSWORD') return;
      target.innerHTML = `<div class="card card-pad"><div class="notice err">${esc(err.message || 'Could not load this page.')}</div></div>`;
    }
  }

  /* ---------- Shell ---------- */
  function navLink(href, key, icon, label) {
    return `<a href="${href}" data-nav="${key}">${L.icon(icon)}<span>${esc(label)}</span></a>`;
  }
  function shellHtml(user) {
    return `<div class="shell" data-uid="${esc(user.id)}">
      <div class="page-waves" aria-hidden="true">${L.PAGE_WAVES}</div>
      <div class="side-col"><div class="side-track">
      <aside class="sidebar" aria-label="Main menu">
        <div class="brand"><a href="#/dashboard" aria-label="Lehar home">${L.logo({ variant: 'white', width: 150 })}</a><div class="by">An initiative of Samudra Global</div></div>
        <nav class="nav" data-nav-links>${navLinks(user)}</nav>
        <div class="side-waves" aria-hidden="true">${L.SIDE_WAVES}</div>
        <div class="me" data-me>${meHtml(user)}</div>
      </aside>
      </div><div class="side-foot"></div></div>
      <div class="main">
        <div class="topbar"><button class="icon-btn" data-action="open-nav" aria-label="Open menu">${L.icon('menu')}</button>
          <a href="#/dashboard" aria-label="Lehar home">${L.logo({ variant: 'white', width: 76, className: 'logo' })}</a></div>
        ${L.isDemo ? `<div class="demo-bar"><strong>Demo</strong><span>Sample data stays in this browser. Emails appear in the Demo outbox instead of being sent.</span>
          <button class="btn btn-sm" data-action="reset-demo">Reset demo data</button></div>` : ''}
        <div class="search-top"><form class="global-search" role="search" data-gsearch>
          <label for="gs-q" class="sr-only">Search the portal</label>${L.icon('search', 'icon')}
          <input id="gs-q" name="q" type="search" maxlength="100" autocomplete="off" placeholder="Search students, Student ID, phone, university, documents, messages"></form></div>
        <main class="page" id="main"></main>
      </div>
      ${L.wavesBackground('app-waves')}
    </div>`;
  }
  function navLinks(user) {
    let html = navLink('#/dashboard', 'dashboard', 'dashboard', 'Dashboard') +
      navLink('#/students', 'students', 'students', L.isStaff(user) ? 'Students' : 'My students') +
      `<a href="#/messages" data-nav="messages">${L.icon('chat')}<span>Messages</span><span class="nav-badge" data-unread hidden>0</span></a>`;
    if (L.isStaff(user)) {
      html += navLink('#/repository', 'repository', 'archive', 'Repository') +
        navLink('#/reports', 'reports', 'reports', 'Reports') +
        navLink('#/marketing', 'marketing', 'megaphone', 'Marketing') +
        navLink('#/activity', 'activity', 'clock', 'Activity log') +
        '<div class="group">Settings</div>' +
        navLink('#/settings/users', 'users', 'users', user.role === 'admin' ? 'Users' : 'Counsellors') +
        navLink('#/settings/phases', 'phases', 'phases', 'Journey phases') +
        navLink('#/settings/universities', 'universities', 'university', 'Universities') +
        navLink('#/settings/countries', 'countries', 'globe', 'Countries') +
        navLink('#/settings/sources', 'sources', 'tag', 'Lead sources');
      if (L.isDemo) html += navLink('#/outbox', 'outbox', 'mail', 'Demo outbox');
    }
    return html;
  }
  function meHtml(user) {
    return `<div class="name">${esc(user.name)}</div><div class="role">${esc(L.label(L.ROLES, user.role))} · ${esc(user.email)}</div>
      <div class="links"><button type="button" data-action="change-password">Change password</button><button type="button" data-action="logout">Sign out</button></div>`;
  }
  function updateShell(user) {
    const shell = document.querySelector('.shell');
    if (shell.dataset.uid !== String(user.id)) {
      shell.dataset.uid = String(user.id);
      shell.querySelector('[data-nav-links]').innerHTML = navLinks(user);
      shell.querySelector('[data-me]').innerHTML = meHtml(user);
    }
  }
  function markNav(key) {
    document.querySelectorAll('[data-nav]').forEach((a) => {
      const on = a.dataset.nav === key;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  // The search box at the top of every page
  document.addEventListener('submit', (e) => {
    const f = e.target.closest('[data-gsearch]');
    if (!f) return;
    e.preventDefault();
    const q = f.q.value.trim().slice(0, 100);
    if (q.length < 2) { L.toast('Type at least 2 letters to search.'); return; }
    L.go(`#/search?q=${encodeURIComponent(q)}`);
  });
  // Press / anywhere (outside a text box) to jump to the search box
  document.addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest('input, textarea, select, [contenteditable]') || document.querySelector('.modal')) return;
    const gs = document.getElementById('gs-q');
    if (gs) { e.preventDefault(); gs.focus(); gs.select(); }
  });

  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) {
      const shell = document.querySelector('.shell.nav-open');
      if (shell && !e.target.closest('.sidebar')) shell.classList.remove('nav-open');
      return;
    }
    const action = btn.dataset.action;
    if (action === 'open-nav') { e.stopPropagation(); document.querySelector('.shell').classList.add('nav-open'); }
    if (action === 'logout') {
      stopUnreadPolling();
      runLeave();
      await L.api.post('/auth/logout').catch(() => {});
      L.state.user = null; L.state.refs = null;
      document.getElementById('app').innerHTML = '';
      L.go('#/login');
    }
    if (action === 'change-password') L.go('#/change-password');
    if (action === 'reset-demo') {
      if (await L.confirm('Reset demo data?', 'This puts back the original sample students and signs you out. Changes you made in the demo will be lost.', { confirmLabel: 'Reset demo' })) {
        stopUnreadPolling();
        runLeave();
        L.apiDemo.reset();
        L.state.user = null; L.state.refs = null;
        document.getElementById('app').innerHTML = '';
        L.go('#/login');
      }
    }
  });

  window.addEventListener('hashchange', render);
  render();
})();
