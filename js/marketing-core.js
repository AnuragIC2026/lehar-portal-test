/* Marketing numbers per lead source. Shared by the server (server/src/routes/reports.js) and the demo,
   so both count the same way.
   - A lead counts under the source it was added with. A source that is no longer on the list counts under "Other",
     with the old source name shown as its detail. A lead with no source counts under "Not set".
   - Results: Active (journey still going), Enrolled (Enrolled = Yes), Admitted and joined, Lost (Repository outcomes
     that ended the journey without joining), Deferred and Wrong entries. Conversion = Admitted and joined ÷ leads. */
(function (root) {
  const LOST = ['not_admitted', 'withdrawn', 'did_not_join', 'visa_refused', 'no_response', 'other_consultant'];

  // Which source row and detail a lead belongs to. lead: { source, detail }
  function placeOf(lead, sources) {
    const raw = String(lead.source || '').trim();
    if (!raw) return { key: 'Not set', detail: null };
    const s = sources.find((x) => x.name.toLowerCase() === raw.toLowerCase());
    if (s) return { key: s.name, detail: s.detailLabel ? (String(lead.detail || '').trim() || 'Not given') : null };
    return { key: 'Other', detail: raw }; // an old source that is no longer on the list
  }

  // leads: [{ source, detail, enrolled, outcome, closed }]; sources: [{ name, detailLabel, active }] in order
  function summarize(leads, sources) {
    const blank = (name) => ({ name, leads: 0, active: 0, enrolled: 0, joined: 0, lost: 0, deferred: 0, wrong: 0, details: new Map() });
    const rows = new Map(sources.map((s) => [s.name, blank(s.name)]));
    for (const l of leads) {
      const { key, detail } = placeOf(l, sources);
      if (!rows.has(key)) rows.set(key, blank(key));
      const r = rows.get(key);
      const add = (t) => {
        t.leads++;
        if (!l.closed) t.active++;
        if (l.enrolled) t.enrolled++;
        if (l.outcome === 'joined') t.joined++;
        if (LOST.includes(l.outcome)) t.lost++;
        if (l.outcome === 'deferred') t.deferred++;
        if (l.outcome === 'duplicate') t.wrong++;
      };
      add(r);
      if (detail) {
        if (!r.details.has(detail)) r.details.set(detail, { detail, leads: 0, active: 0, enrolled: 0, joined: 0, lost: 0, deferred: 0, wrong: 0 });
        add(r.details.get(detail));
      }
    }
    const active = new Set(sources.filter((s) => s.active !== false).map((s) => s.name));
    const out = [...rows.values()]
      .filter((r) => r.leads || active.has(r.name))
      .map((r) => ({ ...r, conversion: r.leads ? Math.round((r.joined / r.leads) * 100) : null,
        details: [...r.details.values()].sort((a, b) => b.leads - a.leads || a.detail.localeCompare(b.detail)) }));
    const total = out.reduce((t, r) => { ['leads', 'active', 'enrolled', 'joined', 'lost', 'deferred', 'wrong'].forEach((k) => { t[k] += r[k]; }); return t; },
      { leads: 0, active: 0, enrolled: 0, joined: 0, lost: 0, deferred: 0, wrong: 0 });
    total.conversion = total.leads ? Math.round((total.joined / total.leads) * 100) : null;
    return { sources: out, total };
  }

  // Does a lead belong to this source row (and detail, if given)?
  function matches(lead, sources, key, detail) {
    const p = placeOf(lead, sources);
    return p.key === key && (!detail || p.detail === detail);
  }

  const api = { placeOf, summarize, matches, LOST };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.L.marketing = api;
})(typeof window !== 'undefined' ? window : globalThis);
