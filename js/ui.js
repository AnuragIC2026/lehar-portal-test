/* Shared helpers: escaping, formatting, logo, icons, modal, toast, labels. */
(function () {
  const L = (window.L = window.L || {});

  L.esc = function (v) {
    return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  };
  const esc = L.esc;

  /* ---------- Labels ---------- */
  L.PHASE_STATUS = [
    ['pending', 'Pending'], ['in_review', 'In review'], ['approved', 'Approved'], ['rejected', 'Rejected']
  ];
  L.APP_STATUS = [
    ['applied', 'Applied'], ['accepted', 'Accepted'], ['rejected', 'Rejected'], ['waitlisted', 'Waitlisted']
  ];
  L.DOC_STATUS = [['pending', 'Waiting for review'], ['approved', 'Approved'], ['rejected', 'Rejected']];
  L.ROLES = [['admin', 'Admin'], ['supervisor', 'Manager'], ['manager', 'Counsellor']]; // stored names: 'supervisor' is Manager, 'manager' is Counsellor
  L.isStaff = (u) => !!u && (u.role === 'admin' || u.role === 'supervisor'); // Admin or Manager: sees every student
  // Lead sources come from Settings, Lead sources (L.state.refs.sources)
  // Faint Lehar wave lines behind every page after sign-in. They stay still (no motion while reading)
  // and sit behind the cards, which are solid white, so text is never drawn over them.
  L.PAGE_WAVES = '<svg viewBox="0 0 1200 800" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><path d="M-480 70 C-389 61 -311 61 -220 70 C-129 79 -51 79 40 70 C131 61 209 61 300 70 C391 79 469 79 560 70 C651 61 729 61 820 70 C911 79 989 79 1080 70 C1171 61 1249 61 1340 70 C1431 79 1509 79 1600 70 C1691 61 1769 61 1860 70" fill="none" stroke="#2E6FD9" stroke-opacity="0.16" stroke-width="2" vector-effect="non-scaling-stroke"/><path d="M-350 96 C-259 89 -181 89 -90 96 C1 103 79 103 170 96 C261 89 339 89 430 96 C521 103 599 103 690 96 C781 89 859 89 950 96 C1041 103 1119 103 1210 96 C1301 89 1379 89 1470 96 C1561 103 1639 103 1730 96" fill="none" stroke="#2E6FD9" stroke-opacity="0.1" stroke-width="1.6" vector-effect="non-scaling-stroke"/><path d="M-540 300 C-435 288 -345 288 -240 300 C-135 312 -45 312 60 300 C165 288 255 288 360 300 C465 312 555 312 660 300 C765 288 855 288 960 300 C1065 312 1155 312 1260 300 C1365 288 1455 288 1560 300 C1665 312 1755 312 1860 300" fill="none" stroke="#2E6FD9" stroke-opacity="0.14" stroke-width="2" vector-effect="non-scaling-stroke"/><path d="M-390 330 C-285 320 -195 320 -90 330 C15 340 105 340 210 330 C315 320 405 320 510 330 C615 340 705 340 810 330 C915 320 1005 320 1110 330 C1215 340 1305 340 1410 330 C1515 320 1605 320 1710 330 C1815 340 1905 340 2010 330" fill="none" stroke="#F58220" stroke-opacity="0.16" stroke-width="1.8" vector-effect="non-scaling-stroke"/><path d="M-240 360 C-135 352 -45 352 60 360 C165 368 255 368 360 360 C465 352 555 352 660 360 C765 368 855 368 960 360 C1065 352 1155 352 1260 360 C1365 368 1455 368 1560 360 C1665 352 1755 352 1860 360" fill="none" stroke="#2E6FD9" stroke-opacity="0.1" stroke-width="1.6" vector-effect="non-scaling-stroke"/><path d="M-520 560 C-408 548 -312 548 -200 560 C-88 572 8 572 120 560 C232 548 328 548 440 560 C552 572 648 572 760 560 C872 548 968 548 1080 560 C1192 572 1288 572 1400 560 C1512 548 1608 548 1720 560 C1832 572 1928 572 2040 560" fill="none" stroke="#2E6FD9" stroke-opacity="0.14" stroke-width="2" vector-effect="non-scaling-stroke"/><path d="M-360 590 C-248 581 -152 581 -40 590 C72 599 168 599 280 590 C392 581 488 581 600 590 C712 599 808 599 920 590 C1032 581 1128 581 1240 590 C1352 599 1448 599 1560 590 C1672 581 1768 581 1880 590" fill="none" stroke="#2E6FD9" stroke-opacity="0.09" stroke-width="1.6" vector-effect="non-scaling-stroke"/><path d="M-600 690 C-478 674 -372 674 -250 690 C-128 706 -22 706 100 690 C222 674 328 674 450 690 C572 706 678 706 800 690 C922 674 1028 674 1150 690 C1272 706 1378 706 1500 690 C1622 674 1728 674 1850 690 C1972 706 2078 706 2200 690 L1900 800 L-700 800 Z" fill="#CFE2F7" fill-opacity=".55"/><path d="M-260 735 C-162 722 -78 722 20 735 C118 748 202 748 300 735 C398 722 482 722 580 735 C678 748 762 748 860 735 C958 722 1042 722 1140 735 C1238 748 1322 748 1420 735 C1518 722 1602 722 1700 735 C1798 748 1882 748 1980 735 L1900 800 L-560 800 Z" fill="#B3D1F2" fill-opacity=".45"/><path d="M-450 715 C-328 702 -222 702 -100 715 C22 728 128 728 250 715 C372 702 478 702 600 715 C722 728 828 728 950 715 C1072 702 1178 702 1300 715 C1422 728 1528 728 1650 715 C1772 702 1878 702 2000 715" fill="none" stroke="#F58220" stroke-opacity=".22" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>';
  L.SIDE_WAVES = '<svg viewBox="0 0 232 160" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><path d="M-260 60 C-214 52 -176 52 -130 60 C-84 68 -46 68 0 60 C46 52 84 52 130 60 C176 68 214 68 260 60 C306 52 344 52 390 60 C436 68 474 68 520 60" fill="none" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="1.6" vector-effect="non-scaling-stroke"/><path d="M-170 90 C-124 83 -86 83 -40 90 C6 97 44 97 90 90 C136 83 174 83 220 90 C266 97 304 97 350 90 C396 83 434 83 480 90 C526 97 564 97 610 90" fill="none" stroke="#FFFFFF" stroke-opacity="0.11" stroke-width="1.6" vector-effect="non-scaling-stroke"/><path d="M-80 120 C-34 114 4 114 50 120 C96 126 134 126 180 120 C226 114 264 114 310 120 C356 126 394 126 440 120 C486 114 524 114 570 120" fill="none" stroke="#FFFFFF" stroke-opacity="0.08" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>';
  L.INTAKE_SEASONS = ['Fall', 'Spring', 'Summer', 'Winter'];
  // "Fall 2027" -> { season: 'Fall', year: '2027' }; anything else is kept as it was typed
  L.parseIntake = (v) => {
    const m = /^\s*(Fall|Spring|Summer|Winter)\s+(\d{4})\s*$/i.exec(v || '');
    return m ? { season: m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), year: m[2] } : null;
  };
  // First, middle and last name. Older students only have a full name, so split it.
  L.nameParts = (s) => {
    if (s.firstName) return { first: s.firstName, middle: s.middleName || '', last: s.lastName || '' };
    const w = String(s.fullName || '').trim().split(/\s+/).filter(Boolean);
    return { first: w[0] || '', middle: w.length > 2 ? w.slice(1, -1).join(' ') : '', last: w.length > 1 ? w[w.length - 1] : '' };
  };
  L.COUNTRIES = ['USA', 'Canada', 'UK', 'Ireland', 'Germany', 'Sweden', 'Netherlands', 'France', 'Switzerland', 'Singapore', 'Australia', 'New Zealand', 'Other'];
  // University and country names: each word starts with a capital except small joining words (of, and, the),
  // short codes in capitals stay (USA, MIT). Same rule as server/src/textCase.js.
  const NAME_SMALL_WORDS = new Set(['a', 'an', 'and', 'at', 'by', 'de', 'del', 'della', 'der', 'des', 'di', 'du', 'for', 'in', 'la', 'le', 'of', 'on', 'or', 'the', 'to', 'und', 'van', 'von', 'y']);

  L.niceName = function (input) {
    const text = String(input || '').trim().replace(/\s+/g, ' ');
    if (!text) return '';
    const letters = text.replace(/[^A-Za-z]/g, '');
    const shouting = letters.length > 4 && letters === letters.toUpperCase() && text.includes(' ');
    const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    return text.split(' ').map((word, i) => word.split('-').map((part) => {
      const plain = part.replace(/[^A-Za-z]/g, '');
      if (!plain) return part;
      if (!shouting && plain.length > 1 && plain === plain.toUpperCase()) return part;      // USA, UK, MIT
      if (!shouting && /[a-z][A-Z]/.test(part)) return part;                                 // McGill
      const lower = part.toLowerCase();
      if (i > 0 && NAME_SMALL_WORDS.has(lower)) return lower;                                           // of, and, the
      const lead = part.match(/^[^A-Za-z]*/)[0];                                             // keep "(" or quotes in front
      return lead + cap(part.slice(lead.length)).replace(/'([a-z])/g, (m, c) => (c === 's' ? m : `'${c.toUpperCase()}`));
    }).join('-')).join(' ');
  };
  // Other names typed for a country on the list; the short name is kept (same as server/src/countries.js)
  L.COUNTRY_ALIASES = { 'united kingdom': 'UK', 'great britain': 'UK', 'britain': 'UK', 'u.k.': 'UK', 'u.k': 'UK',
    'united states': 'USA', 'united states of america': 'USA', 'us': 'USA', 'u.s.': 'USA', 'u.s': 'USA', 'u.s.a.': 'USA', 'u.s.a': 'USA', 'america': 'USA' };
  L.countryNice = (v) => { const n = L.niceName(v).slice(0, 60); return L.COUNTRY_ALIASES[n.toLowerCase()] || n; };
  // Every country to offer: the built-in ones plus those Admins and Managers added (no "Other")
  L.countryList = () => (L.state.refs && L.state.refs.countries) || L.COUNTRIES.filter((c) => c !== 'Other');
  L.DOC_TYPES = ['Passport', '10th marksheet', '12th marksheet', 'Semester wise marksheet', 'Degree certificate',
    'Provisional Degree Certificate (PDC)', 'Transcripts', 'IELTS / TOEFL / PTE scorecard', 'GRE / GMAT scorecard', 'APS certificate',
    'Resume / CV', 'Work experience letter', 'Internship letter', 'Extra curricular certificates', 'SOP', 'LOR',
    'Financial documents', 'Offer letter', 'Visa documents', 'Other'];
  L.label = (pairs, key) => (pairs.find((p) => p[0] === key) || [key, key])[1];
  L.statusBadge = (pairs, key) => `<span class="badge st-${esc(key)}">${esc(L.label(pairs, key))}</span>`;
  L.roleBadge = (role) => `<span class="badge plain role-${esc(role)}">${esc(L.label(L.ROLES, role))}</span>`;
  L.phasePill = (name) => name ? `<span class="badge phase-pill">${esc(name)}</span>` : '<span class="soft">-</span>';

  /* ---------- Phase colours ----------
     Each phase has a colour (Admin and Manager can change it in Journey phases).
     The visa outcome phase is shown as two rows: Visa approved (green) and Visa rejected (red).
     Students still waiting for the visa decision are counted with the phase just before it (Visa apply). */
  L.PHASE_COLORS = [['blue', 'Blue', '#1C3F94'], ['yellow', 'Yellow', '#F2B705'], ['orange', 'Orange', '#F58220'], ['green', 'Green', '#1E9E5A'],
    ['red', 'Red', '#D93838'], ['purple', 'Purple', '#7B3FB5'], ['teal', 'Teal', '#0E8C8C'], ['grey', 'Grey', '#8A94A6']];
  L.colorKey = (c) => (L.PHASE_COLORS.some((x) => x[0] === c) ? c : 'blue');
  L.colorHex = (c) => L.PHASE_COLORS.find((x) => x[0] === L.colorKey(c))[2];
  // Softer shades for chart bars, so the colours read clearly without being heavy
  L.PHASE_SOFT = { blue: '#8EA5DC', yellow: '#F6D873', orange: '#F8B47F', green: '#86CFA5', red: '#EF9A9A', purple: '#BB9BDF', teal: '#84C9C9', grey: '#C2C8D2' };
  L.colorSoft = (c) => L.PHASE_SOFT[L.colorKey(c)];
  const phaseRef = (id) => ((L.state && L.state.refs && L.state.refs.phases) || []).find((p) => p.id === id);
  // Tag for a student's current phase: "Visa approved" or "Visa rejected" once the visa decision is in.
  L.phaseTag = (s) => {
    const p = phaseRef(s.currentPhaseId);
    if (!p) return L.phasePill(s.currentPhaseName);
    if (p.isVisaResult && (s.currentPhaseStatus === 'approved' || s.currentPhaseStatus === 'rejected')) {
      const ok = s.currentPhaseStatus === 'approved';
      return `<span class="badge ph-${ok ? 'green' : 'red'}">${ok ? 'Visa approved' : 'Visa rejected'}</span>`;
    }
    return `<span class="badge ph-${L.colorKey(p.color)}">${esc(p.name)}</span>`;
  };
  L.enrolledBadge = (v) => (v ? '<span class="badge st-approved">Yes</span>' : '<span class="badge st-gray plain">No</span>');
  /* Export to Excel: pick how far back the sign-ins and activity go. Students, applications and reports are always complete. */
  L.exportPeriod = (choice, from, to) => {
    const today = L.todayIST();
    const back = (days) => { const d = new Date(`${today}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - days); return d.toISOString().slice(0, 10); };
    if (choice === '90') return { from: back(90), to: today, name: 'last-90-days' };
    if (choice === '365') return { from: back(365), to: today, name: 'last-1-year' };
    if (choice === 'custom') return { from, to, name: `${from}-to-${to}` };
    return { from: '', to: '', name: 'all-time' };
  };
  L.exportDialog = () => L.modal({
    title: 'Export to Excel', size: 'sm', submitLabel: 'Download',
    body: `<p class="small muted" style="margin-top:0">Students, applications and the reports are always complete. Choose how far back the sign-ins and the activity log should go.</p>
      <fieldset class="field" style="border:0;padding:0;margin:0"><legend class="sr-only">Period</legend>
        <label class="check-row"><input type="radio" name="period" value="90" checked> Last 90 days</label>
        <label class="check-row"><input type="radio" name="period" value="365"> Last 1 year</label>
        <label class="check-row"><input type="radio" name="period" value="all"> All time</label>
        <label class="check-row"><input type="radio" name="period" value="custom"> Choose dates</label></fieldset>
      <div class="grid grid-2" data-dates hidden style="margin-top:10px">
        <div class="field"><label for="ex-from">From</label><input id="ex-from" name="from" type="date"></div>
        <div class="field"><label for="ex-to">To</label><input id="ex-to" name="to" type="date" value="${L.todayIST()}"></div></div>`,
    onOpen: (box) => box.querySelectorAll('[name=period]').forEach((r) => r.addEventListener('change', () => {
      box.querySelector('[data-dates]').hidden = box.querySelector('[name=period]:checked').value !== 'custom';
    })),
    onSubmit: async (fd) => {
      const choice = fd.get('period');
      const from = String(fd.get('from') || ''), to = String(fd.get('to') || '');
      if (choice === 'custom') {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) throw new Error('Choose both dates.');
        if (from > to) throw new Error('The From date must be before the To date.');
      }
      L.api.exportExcel(L.exportPeriod(choice, from, to));
    }
  });
  /* Repository: how a journey ended. Same list as server/src/outcomes.js */
  L.OUTCOMES = [
    ['joined', 'Admitted and joined', 'success'], ['not_admitted', 'Not admitted', 'lost'], ['withdrawn', 'Withdrawn', 'lost'],
    ['did_not_join', 'Admitted, did not join', 'lost'], ['visa_refused', 'Visa refused', 'lost'], ['deferred', 'Deferred to a later intake', 'paused'],
    ['no_response', 'Stopped responding', 'lost'], ['other_consultant', 'Chose another consultant', 'lost'], ['duplicate', 'Duplicate or wrong entry', 'invalid']];
  L.outcomeBadge = (key) => {
    const o = L.OUTCOMES.find((x) => x[0] === key);
    if (!o) return '';
    const cls = { success: 'st-approved', lost: 'st-rejected', paused: 'st-amber', invalid: 'st-gray plain' }[o[2]];
    return `<span class="badge ${cls}">${esc(o[1])}</span>`;
  };
  L.phaseSwatch = (p) => `<span class="ph-swatch ph-${L.colorKey(p && p.color)}" aria-hidden="true"></span>`;
  /* Rows of the "Students by phase" chart and the phase filter, built from the phases in order.
     Each row has a key the student list understands: "12" (in phase 12), "12:approved", "12:rejected" or "12:waiting". */
  L.stages = (phases) => {
    const rows = [];
    phases.forEach((p) => {
      if (!p.isVisaResult) { rows.push({ key: String(p.id), label: p.name, color: L.colorKey(p.color), phaseId: p.id }); return; }
      const prev = rows[rows.length - 1];
      if (prev) prev.key += `,${p.id}:waiting`;
      else rows.push({ key: `${p.id}:waiting`, label: `${p.name}, waiting`, color: L.colorKey(p.color), phaseId: p.id });
      rows.push({ key: `${p.id}:approved`, label: 'Visa approved', color: 'green', phaseId: p.id });
      rows.push({ key: `${p.id}:rejected`, label: 'Visa rejected', color: 'red', phaseId: p.id });
    });
    return rows;
  };
  // How many students each row holds. byPhase: [{ id, students, approved, rejected, waiting }]
  L.stageValue = (row, byPhase) => row.key.split(',').reduce((n, t) => {
    const [id, part] = t.split(':');
    const p = byPhase.find((x) => String(x.id) === id);
    return n + (p ? Number(part ? p[part] || 0 : p.students || 0) : 0);
  }, 0);
  // Count students into the same shape as the server's byPhase (used where the counsellor's own list is counted).
  L.byPhaseFrom = (phases, students) => phases.map((p) => {
    const mine = students.filter((s) => s.currentPhaseId === p.id);
    const approved = mine.filter((s) => s.currentPhaseStatus === 'approved').length;
    const rejected = mine.filter((s) => s.currentPhaseStatus === 'rejected').length;
    return { id: p.id, students: mine.length, approved, rejected, waiting: mine.length - approved - rejected };
  });
  // Bars for the chart: phases that are in use or still have students.
  L.phaseChartRows = (phases, byPhase) => {
    const shown = phases.filter((p) => p.active || (byPhase.find((x) => x.id === p.id) || {}).students);
    return L.stages(shown).map((r) => ({ label: r.label, value: L.stageValue(r, byPhase), color: L.colorHex(r.color), href: `#/students?phase=${encodeURIComponent(r.key)}` }));
  };

  /* ---------- Dates (all values are IST strings "YYYY-MM-DD HH:MM:SS" or "YYYY-MM-DD") ---------- */
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function parts(s) {
    const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
    return m ? { y: +m[1], mo: +m[2], d: +m[3], h: m[4] != null ? +m[4] : null, mi: m[5] != null ? +m[5] : null } : null;
  }
  L.fmtDate = (s) => {
    const p = parts(s);
    return p ? `${p.d} ${MONTHS[p.mo - 1]} ${p.y}` : '-';
  };
  L.fmtDateTime = (s) => {
    const p = parts(s);
    if (!p) return '-';
    if (p.h == null) return L.fmtDate(s);
    const ampm = p.h >= 12 ? 'pm' : 'am';
    const h12 = p.h % 12 || 12;
    return `${p.d} ${MONTHS[p.mo - 1]} ${p.y}, ${h12}:${String(p.mi).padStart(2, '0')} ${ampm}`;
  };
  L.nowIST = () => {
    const d = new Date(Date.now() + 5.5 * 3600 * 1000);
    return d.toISOString().slice(0, 19).replace('T', ' ');
  };
  L.todayIST = () => L.nowIST().slice(0, 10);
  L.fmtSize = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
  L.initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

  /* ---------- Logo ----------
     Interim Lehar logo in Samudra colours (royal blue + orange, splash, waves below).
     When the final logo is agreed, replace these files and keep their names:
       assets/logo.svg        (light backgrounds: sign-in page)
       assets/logo-white.svg  (dark sidebar and mobile top bar)
       assets/favicon.svg     (browser tab icon)
     PNG works too: change the file names below to .png. */
  L.LOGO_FILES = { color: 'assets/logo.svg', white: 'assets/logo-white.svg' };
  L.logo = function ({ variant = 'color', width = 200, className = '' } = {}) {
    const src = L.LOGO_FILES[variant] || L.LOGO_FILES.color;
    return `<img src="${src}" alt="Lehar" width="${width}" class="${esc(className)}" style="height:auto;display:block">`;
  };

  /* ---------- Icons (inline stroke SVG) ---------- */
  const ICONS = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    students: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.6c2.6.2 4.6 1.9 5.3 5.4"/>',
    reports: '<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/>',
    users: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.2-6 8-6s7 2 8 6"/>',
    phases: '<circle cx="5" cy="6" r="2"/><circle cx="5" cy="18" r="2"/><path d="M5 8v8"/><path d="M10 6h10"/><path d="M10 18h10"/><path d="M10 12h10"/><circle cx="5" cy="12" r="2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9s1.3-6.4 3.8-9z"/>',
    university: '<path d="M3 9l9-5 9 5-9 5-9-5z"/><path d="M7 11.5V16c0 1.5 2.2 3 5 3s5-1.5 5-3v-4.5"/><path d="M21 9v6"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    archive: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9"/><path d="M10 13h4"/>',
    megaphone: '<path d="M3 11v3a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 8.5a5 5 0 0 1 0 7"/><path d="M18 6a8.5 8.5 0 0 1 0 12"/>',
    tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9z"/><circle cx="8" cy="8" r="1.5"/>',
    restore: '<path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.7"/><path d="M4 4v4.7h4.7"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    x: '<path d="M7 7l10 10M17 7L7 17"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 20h14"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h7M8.5 14h4.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z"/><path d="M14 3v5h5"/>'
  };
  L.icon = (name, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

  /* ---------- Options ---------- */
  L.options = (list, selected, { blank } = {}) => {
    const sel = Array.isArray(selected) ? selected.map(String) : [String(selected ?? '')];
    return (blank !== undefined ? `<option value="">${esc(blank)}</option>` : '') +
      list.map((o) => {
        const [v, t] = Array.isArray(o) ? o : [o, o];
        return `<option value="${esc(v)}"${sel.includes(String(v)) ? ' selected' : ''}>${esc(t)}</option>`;
      }).join('');
  };

  /* ---------- Toast ---------- */
  L.toast = (msg, kind = '') => {
    const root = document.getElementById('toast-root');
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => el.remove(), kind === 'err' ? 6000 : 3500);
  };
  L.fail = (err) => L.toast(err && err.message ? err.message : 'Something went wrong.', 'err');

  /* ---------- Modal ----------
     L.modal({ title, body, submitLabel, danger, size, onSubmit(form) => Promise })
     The body can hold a <form>; submit runs onSubmit with FormData. Returning false keeps it open. */
  L.modal = function ({ title, body, submitLabel = 'Save', cancelLabel = 'Cancel', danger = false, size = '', onSubmit, onOpen, hideSubmit = false }) {
    const root = document.getElementById('modal-root');
    const prevFocus = document.activeElement;
    root.innerHTML = `<div class="modal-back" data-close>
      <div class="modal ${size}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <form novalidate>
          <div class="modal-head"><h2 id="modal-title">${esc(title)}</h2>
            <button type="button" class="icon-btn" data-close aria-label="Close">${L.icon('close')}</button></div>
          <div class="modal-body">${body}<div class="error-text" data-error hidden></div></div>
          <div class="modal-foot">
            <button type="button" class="btn" data-close>${esc(cancelLabel)}</button>
            ${hideSubmit ? '' : `<button type="submit" class="btn ${danger ? 'btn-danger' : 'btn-primary'}">${esc(submitLabel)}</button>`}
          </div>
        </form>
      </div></div>`;
    const back = root.firstElementChild;
    const form = back.querySelector('form');
    const errEl = back.querySelector('[data-error]');
    const close = () => { root.innerHTML = ''; document.removeEventListener('keydown', onKey); if (prevFocus && prevFocus.focus) prevFocus.focus(); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    back.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]') && (e.target === back || e.target.closest('button[data-close]'))) close();
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!onSubmit) return close();
      const btn = form.querySelector('button[type=submit]');
      errEl.hidden = true;
      btn.disabled = true;
      try {
        const keep = await onSubmit(new FormData(form), form);
        if (keep !== false) close();
      } catch (err) {
        errEl.textContent = err.message || 'Something went wrong.';
        errEl.hidden = false;
      } finally {
        if (btn.isConnected) btn.disabled = false;
      }
    });
    const first = form.querySelector('input:not([type=hidden]), select, textarea');
    (first || form.querySelector('button')).focus();
    if (onOpen) onOpen(form);
    return { close, form };
  };

  L.confirm = (title, message, { confirmLabel = 'Confirm', danger = true } = {}) => new Promise((resolve) => {
    let done = false;
    const m = L.modal({ title, size: 'sm', body: `<p>${esc(message)}</p>`, submitLabel: confirmLabel, danger,
      onSubmit: async () => { done = true; resolve(true); } });
    const root = document.getElementById('modal-root');
    const obs = new MutationObserver(() => { if (!root.firstChild) { obs.disconnect(); if (!done) resolve(false); } });
    obs.observe(root, { childList: true });
    return m;
  });

  L.formObject = (fd) => {
    const out = {};
    for (const [k, v] of fd.entries()) {
      if (k.endsWith('[]')) (out[k.slice(0, -2)] = out[k.slice(0, -2)] || []).push(v);
      else out[k] = typeof v === 'string' ? v.trim() : v;
    }
    return out;
  };

  /* ---------- Permissions (mirror of the server rules, for showing or hiding buttons) ---------- */
  L.can = {
    manageSettings: (u) => L.isStaff(u),
    manageUsers: (u) => u.role === 'admin',
    addLead: (u) => L.isStaff(u), // only the Admin and Managers add leads
    enrolled: (u) => L.isStaff(u), // Student enrolled is for the Admin and Managers only
    editStudent: (u, s) => L.isStaff(u) || (u.role === 'manager' && s && s.managerId === u.id),
    delete: (u) => u.role === 'admin', // applications and documents
    deleteStudent: () => false, // students are never deleted; they go to the Repository
    repository: (u) => L.isStaff(u),
    marketing: (u) => L.isStaff(u),
    export: (u) => L.isStaff(u),
    assignManager: (u) => L.isStaff(u),
    seeAllStudents: (u) => L.isStaff(u),
    seeReports: (u) => L.isStaff(u),
    seeActivityLog: (u) => L.isStaff(u)
  };

  /* ---------- Sign-in log helpers ---------- */
  L.LOGIN_EVENTS = [['login', 'Signed in'], ['logout', 'Signed out'], ['failed', 'Failed sign-in']];
  L.loginBadge = (ev) => `<span class="badge ${ev === 'login' ? 'st-green' : ev === 'failed' ? 'st-red' : 'st-gray'}">${esc(L.label(L.LOGIN_EVENTS, ev))}</span>`;
  // "Chrome on Windows", "Safari on iPhone" … from a browser's user-agent text
  L.device = (ua) => {
    ua = String(ua || '');
    if (!ua) return 'Unknown device';
    const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
      : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
    const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
      : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'unknown system';
    return `${browser} on ${os}`;
  };

  /* ---------- Bars ---------- */
  L.bars = (rows, { hrefFor } = {}) => {
    const max = Math.max(1, ...rows.map((r) => r.value));
    return `<div class="bars">${rows.map((r) => {
      const pct = r.value ? Math.max(2, Math.round((r.value / max) * 100)) : 0;
      const link = r.href || (hrefFor ? hrefFor(r) : '');
      const tag = link ? 'a' : 'div';
      const href = link ? ` href="${esc(link)}"` : '';
      return `<${tag} class="bar-row${r.value ? '' : ' zero'}"${href} aria-label="${esc(r.label)}: ${r.value}">
        <span class="name" title="${esc(r.label)}">${esc(r.label)}</span>
        <span class="track"><span class="fill" style="width:${pct}%;${r.color && /^#[0-9A-Fa-f]{6}$/.test(r.color) ? `background:${r.color}` : ''}"></span></span>
        <span class="count">${r.value}</span></${tag}>`;
    }).join('')}</div>`;
  };
})();
