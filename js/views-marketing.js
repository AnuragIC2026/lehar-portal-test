/* Marketing: leads and results per lead source, for a chosen period (by the date the lead was added).
   Admin and Manager only. The counting rules are in js/marketing-core.js. */
(function () {
  const L = window.L;
  const esc = L.esc;

  const PERIODS = [['month', 'This month'], ['3m', 'Last 3 months'], ['12m', 'Last 12 months'], ['all', 'All time'], ['custom', 'Choose dates']];
  function range(period, from, to) {
    const today = L.todayIST();
    const back = (months) => { const d = new Date(`${today}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - months); return d.toISOString().slice(0, 10); };
    if (period === 'month') return { from: `${today.slice(0, 8)}01`, to: today };
    if (period === '3m') return { from: back(3), to: today };
    if (period === '12m') return { from: back(12), to: today };
    if (period === 'custom') return { from: /^\d{4}-\d{2}-\d{2}$/.test(from) ? from : '', to: /^\d{4}-\d{2}-\d{2}$/.test(to) ? to : '' };
    return { from: '', to: '' };
  }
  const qs = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v)).toString();
  const pct = (v) => (v == null ? '-' : `${v}%`);

  L.views.marketing = async (el, ctx) => {
    const st = { period: PERIODS.some((p) => p[0] === ctx.query.period) ? ctx.query.period : '12m', from: ctx.query.from || '', to: ctx.query.to || '',
      source: ctx.query.source || '', detail: ctx.query.detail || '' };
    const r = range(st.period, st.from, st.to);
    const go = (patch) => L.go(`#/marketing?${qs({ ...st, ...patch })}`);
    const data = await L.api.get(`/reports/marketing?${qs(r)}`);
    const t = data.total;
    const kpi = (label, value, sub) => `<div class="card kpi"><div class="label">${esc(label)}</div><div class="value">${esc(String(value))}</div><div class="hint">${esc(sub)}</div></div>`;
    const cells = (x) => `<td class="num">${x.leads}</td><td class="num">${x.active}</td><td class="num">${x.enrolled}</td><td class="num">${x.joined}</td>
      <td class="num">${x.lost}</td><td class="num hide-sm">${x.deferred}</td><td class="num hide-sm">${x.wrong}</td><td class="num">${pct(x.leads ? Math.round((x.joined / x.leads) * 100) : null)}</td>`;

    el.innerHTML = `
      <div class="page-head"><div><h1>Marketing</h1><p class="sub">Where leads come from and how they turn out</p></div>
        <div class="actions"><button class="btn btn-primary" data-export>${L.icon('download')}Export to Excel</button></div></div>
      <section class="card" style="margin-bottom:16px"><div class="card-body">
        <div class="outcome-chips" aria-label="Period">${PERIODS.map(([k, label]) => `<a href="#/marketing?${esc(qs({ ...st, period: k }))}" aria-current="${st.period === k}">${esc(label)}</a>`).join('')}</div>
        ${st.period === 'custom' ? `<form class="row" data-dates style="margin-top:12px;gap:10px;align-items:flex-end">
          <div class="field"><label for="mk-from">From</label><input id="mk-from" name="from" type="date" value="${esc(st.from)}"></div>
          <div class="field"><label for="mk-to">To</label><input id="mk-to" name="to" type="date" value="${esc(st.to || L.todayIST())}"></div>
          <button class="btn" type="submit">Show</button></form>` : ''}
        <p class="small soft" style="margin:10px 0 0">${r.from || r.to ? `Leads added ${r.from ? `from ${esc(L.fmtDate(r.from))}` : ''} ${r.to ? `to ${esc(L.fmtDate(r.to))}` : ''}` : 'All leads since the start'}. Students in the Repository are counted too, so the results stay complete.</p>
      </div></section>
      <div class="grid grid-4" style="margin-bottom:16px">
        ${kpi('Leads', t.leads, 'Added in this period')}
        ${kpi('Still active', t.active, 'Journey still going')}
        ${kpi('Enrolled', t.enrolled, 'Marked Enrolled: Yes')}
        ${kpi('Admitted and joined', t.joined, `Conversion ${pct(t.conversion)} of leads`)}
      </div>
      <div class="grid grid-2">
        <section class="card"><div class="card-head"><h2>Leads per source</h2><span class="small muted">Click a source to see its leads</span></div>
          <div class="card-body">${data.sources.length ? L.bars(data.sources.map((x) => ({ label: x.name, value: x.leads, color: '#1C3F94', href: `#/marketing?${qs({ ...st, source: x.name, detail: '' })}` }))) : '<p class="empty">No lead sources yet.</p>'}</div></section>
        <section class="card"><div class="card-head"><h2>Admitted and joined per source</h2></div>
          <div class="card-body">${data.sources.length ? L.bars(data.sources.map((x) => ({ label: x.name, value: x.joined, color: '#1E9E5A', href: `#/marketing?${qs({ ...st, source: x.name, detail: '' })}` }))) : ''}</div></section>
      </div>
      <section class="card" style="margin-top:16px">
        <div class="card-head"><h2>Results per source</h2><a class="small" href="#/settings/sources">Edit the sources</a></div>
        <div class="table-wrap"><table><caption class="sr-only">Results per lead source</caption>
          <thead><tr><th>Source</th><th class="num">Leads</th><th class="num">Active</th><th class="num">Enrolled</th><th class="num">Admitted and joined</th><th class="num">Lost</th><th class="num hide-sm">Deferred</th><th class="num hide-sm">Wrong entries</th><th class="num">Conversion</th></tr></thead>
          <tbody>${data.sources.map((x) => `<tr class="clickable${st.source === x.name ? ' selected' : ''}" data-source="${esc(x.name)}"><td class="cell-title"><a href="#/marketing?${esc(qs({ ...st, source: x.name, detail: '' }))}">${esc(x.name)}</a></td>${cells(x)}</tr>
            ${x.details.map((d) => `<tr class="clickable sub-row" data-source="${esc(x.name)}" data-detail="${esc(d.detail)}"><td class="small"><a href="#/marketing?${esc(qs({ ...st, source: x.name, detail: d.detail }))}">${esc(d.detail)}</a></td>${cells(d)}</tr>`).join('')}`).join('')}
            <tr class="total-row"><td class="cell-title">Total</td>${cells(t)}</tr></tbody></table></div>
        <p class="small soft" style="margin:10px 16px 14px">Lost = Not admitted, Withdrawn, Admitted but did not join, Visa refused, Stopped responding or Chose another consultant. Conversion = Admitted and joined ÷ leads. A lead whose source is no longer on the list counts under Other.</p>
      </section>
      ${st.source ? '<section class="card" style="margin-top:16px" data-leads><div class="card-body"><p class="muted">Loading leads…</p></div></section>' : ''}`;

    el.querySelector('[data-export]').addEventListener('click', () => L.api.exportMarketing(r));
    const dates = el.querySelector('[data-dates]');
    if (dates) dates.addEventListener('submit', (e) => { e.preventDefault(); const fd = new FormData(dates); go({ from: fd.get('from'), to: fd.get('to') }); });
    el.querySelector('tbody').addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      const tr = e.target.closest('tr[data-source]');
      if (tr) go({ source: tr.dataset.source, detail: tr.dataset.detail || '' });
    });

    if (st.source) {
      const box = el.querySelector('[data-leads]');
      const { leads } = await L.api.get(`/reports/marketing/leads?${qs({ ...r, source: st.source, detail: st.detail })}`);
      box.innerHTML = `<div class="card-head"><h2>Leads from ${esc(st.source)}${st.detail ? `: ${esc(st.detail)}` : ''}</h2><a class="small" href="#/marketing?${esc(qs({ ...st, source: '', detail: '' }))}">Close</a></div>
        ${leads.length ? `<div class="table-wrap"><table class="cards-sm" class="cards-sm"><thead><tr><th>Student</th><th class="hide-sm">Detail</th><th>Added</th><th class="hide-sm">Counsellor</th><th>Status</th></tr></thead>
          <tbody>${leads.map((l) => `<tr class="clickable" data-href="#/students/${l.id}"><td><div class="cell-title"><a href="#/students/${l.id}">${esc(l.fullName)}</a></div><div class="small soft">${l.studentCode ? `ID ${esc(l.studentCode)} · ` : ''}${esc(l.phone || '')}</div></td>
            <td class="hide-sm small">${esc(l.detail || '')}</td><td class="small nowrap">${esc(L.fmtDate(l.createdAt))}</td><td class="hide-sm small">${esc(l.managerName || 'Not assigned')}</td>
            <td>${l.closedOutcome ? L.outcomeBadge(l.closedOutcome) : `<span class="small">${esc(l.phaseName || '')}</span>`}${l.enrolled ? ' <span class="badge st-approved">Enrolled</span>' : ''}</td></tr>`).join('')}</tbody></table></div>`
          : '<p class="empty">No leads from this source in this period.</p>'}`;
      box.addEventListener('click', (e) => { if (e.target.closest('a')) return; const tr = e.target.closest('tr[data-href]'); if (tr) L.go(tr.dataset.href); });
      box.scrollIntoView({ block: 'nearest' });
    }
  };
})();
