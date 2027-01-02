/* Repository: students whose journey is over, with how it ended. Nothing here is ever deleted.
   Admin and Manager only; Counsellors never see these students. */
(function () {
  const L = window.L;
  const esc = L.esc;

  L.views.repository = async (el, ctx) => {
    const q = { q: ctx.query.q || '', outcome: ctx.query.outcome || '' };
    if (q.outcome && !L.OUTCOMES.some((o) => o[0] === q.outcome)) q.outcome = '';
    const all = await L.api.get('/students?repository=1');
    const counts = Object.fromEntries(L.OUTCOMES.map(([k]) => [k, all.students.filter((s) => s.closedOutcome === k).length]));
    const link = (outcome) => `#/repository${outcome || q.q ? `?${new URLSearchParams({ ...(outcome ? { outcome } : {}), ...(q.q ? { q: q.q } : {}) })}` : ''}`;

    el.innerHTML = `
      <div class="page-head"><div><h1>Repository</h1><p class="sub">Students whose journey is over, kept for good with everything on record</p></div></div>
      <section class="card" style="margin-bottom:16px"><div class="card-body">
        <div class="outcome-chips" aria-label="Filter by outcome">
          <a href="${esc(link(''))}" aria-current="${!q.outcome}">All <b>${all.students.length}</b></a>
          ${L.OUTCOMES.map(([k, t]) => `<a href="${esc(link(k))}" aria-current="${q.outcome === k}">${esc(t)} <b>${counts[k]}</b></a>`).join('')}
        </div>
        <form class="row" data-repo-search style="margin-top:14px;max-width:520px" role="search">
          <label for="rp-q" class="sr-only">Search the Repository</label>
          <input id="rp-q" name="q" type="search" maxlength="100" placeholder="Search name, Student ID, phone or email" value="${esc(q.q)}">
          <button class="btn" type="submit">Search</button></form>
      </div></section>
      <section class="card"><div data-results></div></section>`;

    const results = el.querySelector('[data-results]');
    const res = await L.api.get(`/students?${new URLSearchParams({ repository: '1', ...(q.outcome ? { outcome: q.outcome } : {}), ...(q.q ? { q: q.q } : {}) })}`);
    results.innerHTML = res.students.length ? `<div class="table-wrap"><table class="cards-sm">
      <thead><tr><th>Student</th><th>Outcome</th><th class="hide-sm hide-md">Last phase</th><th class="hide-sm">Counsellor</th><th>Closed on</th><th class="hide-sm hide-md">Note</th></tr></thead>
      <tbody>${res.students.map((s) => `<tr class="clickable" data-href="#/students/${s.id}">
        <td><div class="cell-title"><a href="#/students/${s.id}">${esc(s.fullName)}</a></div><div class="small soft">${s.studentCode ? `ID ${esc(s.studentCode)} · ` : ''}${esc(s.phone || '')}</div></td>
        <td>${L.outcomeBadge(s.closedOutcome)}</td>
        <td class="hide-sm hide-md">${L.phaseTag(s)}</td>
        <td class="hide-sm small">${esc(s.managerName || 'Not assigned')}</td>
        <td class="small nowrap">${esc(L.fmtDate(s.closedAt))}${s.closedByName ? `<div class="soft">by ${esc(s.closedByName)}</div>` : ''}</td>
        <td class="hide-sm hide-md small soft">${esc(s.closedNote || '')}</td></tr>`).join('')}</tbody></table></div>`
      : `<p class="empty">${all.students.length ? 'No students match.' : 'No one is in the Repository yet. Open a student and use Move to Repository when their journey is over.'}</p>`;

    el.querySelector('[data-repo-search]').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = String(new FormData(e.target).get('q') || '').trim();
      L.go(`#/repository?${new URLSearchParams({ ...(q.outcome ? { outcome: q.outcome } : {}), ...(v ? { q: v } : {}) })}`);
    });
    results.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      const tr = e.target.closest('tr[data-href]');
      if (tr) L.go(tr.dataset.href);
    });
  };
})();
