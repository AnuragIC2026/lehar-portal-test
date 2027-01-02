/* Search results: one search across students, applications, universities, documents and chat.
   The server (or the demo) only returns what the signed-in person is allowed to see. */
(function () {
  const L = window.L;
  const esc = L.esc;

  // Escape the text, then mark where the search words appear
  function mark(text, q) {
    const t = String(text == null ? '' : text);
    if (!q) return esc(t);
    const lower = t.toLowerCase(), needle = q.toLowerCase();
    let out = '', i = 0, at;
    while ((at = lower.indexOf(needle, i)) !== -1) {
      out += esc(t.slice(i, at)) + '<mark>' + esc(t.slice(at, at + needle.length)) + '</mark>';
      i = at + needle.length;
    }
    return out + esc(t.slice(i));
  }

  // Only groups with results are shown; when nothing matches at all, one clear message instead of five empty boxes
  function section(title, icon, group, rowHtml, empty) {
    const n = group.items.length;
    if (!n) return '';
    return `<section class="card search-group"><div class="card-head"><h2>${L.icon(icon, 'icon')} ${esc(title)} <span class="soft small">${n}${group.more ? '+' : ''}</span></h2></div>
      ${n ? `<ul class="search-list">${group.items.map(rowHtml).join('')}</ul>` : `<p class="empty">${esc(empty)}</p>`}
      ${group.more ? '<p class="small soft search-more">Showing the first 10. Add another word to narrow it down.</p>' : ''}</section>`;
  }

  L.views.search = async (el, ctx) => {
    const q = String(ctx.query.q || '').trim();
    if (q.length < 2) {
      el.innerHTML = `<div class="page-head"><div><h1>Search</h1><p class="sub">Type at least 2 letters in the search box above</p></div></div>`;
      return;
    }
    const r = await L.api.get(`/search?q=${encodeURIComponent(q)}`);
    const total = ['students', 'applications', 'universities', 'documents', 'messages'].reduce((n, k) => n + r[k].items.length, 0);
    const field = (x) => (x.field && x.snippet ? `<div class="small soft">${esc(x.field)}: ${mark(x.snippet, q)}</div>` : '');
    const uniLink = L.can.manageSettings(ctx.user);
    el.innerHTML = `
      <div class="page-head"><div><h1>Search results</h1><p class="sub">${total ? `${total} result${total === 1 ? '' : 's'} for “${esc(r.q)}”` : `Nothing found for “${esc(r.q)}”`}</p></div></div>
      ${total ? '' : `<section class="card"><div class="empty" style="padding:36px 20px">${L.icon('search', 'icon')}<p style="margin:10px 0 4px"><strong>Nothing matches “${esc(r.q)}”</strong></p>
        <p class="small soft" style="margin:0">Try part of a name, a Student ID, a phone number, a university, a file name or a word from a message.</p></div></section>`}
      <div class="search-results">
      ${section('Students', 'students', r.students, (s) => `<li><a href="#/students/${s.id}"><span class="cell-title">${mark(s.fullName, q)}</span>
          <span class="small soft"> · ${mark(s.studentCode || '', q)} · ${mark(s.phone || '', q)}${s.city ? ` · ${mark(s.city, q)}` : ''}</span></a>
          <div class="small soft">${s.inRepository ? '<span class="badge st-gray plain">Repository</span> ' : ''}${esc(s.phaseName || '')}${s.managerName ? ` · Counsellor: ${esc(s.managerName)}` : ''}</div>
          ${s.field && !['Name', 'Student ID', 'Phone', 'City'].includes(s.field) ? field(s) : ''}</li>`, 'No students match.')}
      ${section('Applications', 'university', r.applications, (a) => `<li><a href="#/students/${a.studentId}?tab=applications"><span class="cell-title">${mark(a.university, q)}</span>
          <span class="small soft"> · ${mark(a.country || '', q)}</span></a>
          <div class="small soft">${esc(a.studentName)} (${esc(a.studentCode || '')}) · ${esc(L.label(L.APP_STATUS, a.status) || a.status)}${a.course ? ` · ${mark(a.course, q)}` : ''}${a.intake ? ` · ${mark(a.intake, q)}` : ''}</div>
          ${a.field === 'Note' ? field(a) : ''}</li>`, 'No applications match.')}
      ${section('Universities', 'university', r.universities, (u) => `<li>${uniLink ? `<a href="#/settings/universities?country=${encodeURIComponent(u.country)}">` : '<span>'}<span class="cell-title">${mark(u.name, q)}</span>
          <span class="small soft"> · ${mark(u.country, q)}</span>${uniLink ? '</a>' : '</span>'}
          <div class="small soft">${u.applicationCount} application${u.applicationCount === 1 ? '' : 's'}${u.active ? '' : ' · Hidden from the list'}</div></li>`, 'No universities match.')}
      ${section('Documents', 'file', r.documents, (d) => `<li><a href="#/students/${d.studentId}?tab=documents"><span class="cell-title">${mark(d.docType, q)}</span>
          <span class="small soft"> · ${mark(d.originalName, q)}</span></a>
          <div class="small soft">${esc(d.studentName)} (${esc(d.studentCode || '')}) · ${esc(L.label(L.DOC_STATUS, d.status) || d.status)}</div>
          ${d.field === 'Review comment' ? field(d) : ''}</li>`, 'No documents match.')}
      ${section('Messages', 'chat', r.messages, (m) => `<li><a href="#/messages/${m.counsellorId}"><span class="cell-title">Chat with ${esc(m.counsellorName || 'counsellor')}</span>
          <span class="small soft"> · ${esc(m.senderName || 'Former user')}, ${esc(L.fmtDateTime(m.createdAt))}</span></a>
          ${field(m)}</li>`, 'No messages match.')}
      </div>`;
  };
})();
