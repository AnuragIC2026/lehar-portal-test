/* Students list with filters, and the add / edit lead form. */
(function () {
  const L = window.L;
  const esc = L.esc;
  L.views = L.views || {};

  /* ---------- Add / edit lead ---------- */
  L.leadForm = function (student, ctx, onDone) {
    const u = ctx.user;
    const s = student || { countries: [] };
    const nm = L.nameParts(s);
    // Intake is a season and a year. A value saved before the dropdowns (free text) is kept unless both are changed.
    const intake = L.parseIntake(s.intake);
    const thisYear = Number(L.nowIST().slice(0, 4));
    const years = Array.from({ length: 6 }, (_, i) => String(thisYear + i));
    if (intake && !years.includes(intake.year)) years.unshift(intake.year);
    const legacyIntake = s.intake && !intake ? s.intake : '';
    const managers = L.managers();
    // Country tick boxes: the full list, then Other. Admins and Managers type a new country next to Other;
    // it is added to the list for everyone. A Counsellor's Other is saved as "Other".
    const canAddCountry = L.can.manageSettings(u);
    // Lead sources from Settings; an old source a lead still has stays in the list for that lead
    const sources = (L.state.refs.sources || []).filter((x) => x.active || x.name === s.leadSource);
    const srcNames = sources.map((x) => x.name);
    if (s.leadSource && !srcNames.includes(s.leadSource)) srcNames.push(s.leadSource);
    const srcDetailLabel = (name) => (sources.find((x) => x.name === name) || {}).detailLabel || null;
    const countryList = L.countryList();
    const countryChecks = [...countryList, 'Other'].map((c) => `<label><input type="checkbox" name="countries[]" value="${esc(c)}"${(s.countries || []).includes(c) ? ' checked' : ''}${c === 'Other' ? ' data-other' : ''}> ${esc(c)}</label>`).join('');
    const extraCountries = (s.countries || []).filter((c) => c !== 'Other' && !countryList.includes(c));
    const managerField = L.can.assignManager(u) ? `<div class="field"><label for="lf-mgr">Assigned counsellor</label>
        <select id="lf-mgr" name="managerId">${L.options(managers.map((m) => [m.id, m.name]), s.managerId, { blank: 'Not assigned yet' })}</select></div>`
      : (u.role === 'manager' && !student ? '<div class="field"><span class="label-text">Assigned counsellor</span><span class="muted">You</span></div>' : '');
    L.modal({
      title: student ? `Edit ${student.fullName}` : 'Add lead',
      submitLabel: student ? 'Save changes' : 'Add lead',
      body: `<div class="form-grid">
        <div class="form-section">Contact</div>
        <div class="field"><label for="lf-first">First name <span class="req">*</span></label><input id="lf-first" name="firstName" type="text" required autocomplete="off" value="${esc(nm.first)}"></div>
        <div class="field"><label for="lf-middle">Middle name <span class="soft">(optional)</span></label><input id="lf-middle" name="middleName" type="text" autocomplete="off" value="${esc(nm.middle)}"></div>
        <div class="field"><label for="lf-last">Last name <span class="soft">(optional)</span></label><input id="lf-last" name="lastName" type="text" autocomplete="off" value="${esc(nm.last)}"></div>
        <div class="field"><label for="lf-phone">Phone <span class="req">*</span></label><input id="lf-phone" name="phone" type="tel" required value="${esc(s.phone || '')}"></div>
        <div class="field"><label for="lf-email">Email</label><input id="lf-email" name="email" type="email" value="${esc(s.email || '')}"></div>
        <div class="field"><label for="lf-city">City</label><input id="lf-city" name="city" type="text" value="${esc(s.city || '')}"></div>
        <div class="field"><label for="lf-src">Lead source</label><select id="lf-src" name="leadSource">${L.options(srcNames, s.leadSource, { blank: 'Choose…' })}</select></div>
        <div class="field" data-src-detail${srcDetailLabel(s.leadSource) ? '' : ' hidden'}><label for="lf-srcd"><span data-src-detail-label>${esc(srcDetailLabel(s.leadSource) || 'Details')}</span> <span class="req">*</span></label>
          <input id="lf-srcd" name="leadSourceDetail" type="text" maxlength="120" autocomplete="off" value="${esc(s.leadSourceDetail || '')}"></div>
        ${managerField || '<div></div>'}
        <div class="form-section">Preferences</div>
        <fieldset class="field full" style="border:0;padding:0;margin:0"><legend class="label-text" style="margin-bottom:6px">Target countries</legend><div class="checks">${countryChecks}</div>
          ${extraCountries.length ? `<input type="hidden" name="extraCountries" value="${esc(extraCountries.join(', '))}">` : ''}
          ${canAddCountry ? `<div class="field" data-other-box${(s.countries || []).includes('Other') ? '' : ' hidden'} style="margin-top:10px;max-width:420px"><label for="lf-other">Other country <span class="req">*</span></label>
            <input id="lf-other" name="otherCountry" type="text" autocomplete="off" placeholder="e.g. Japan">
            <span class="help">Type the country name. For more than one, separate them with commas. It is added to the list for next time.</span></div>`
          : '<span class="help">Country not listed? Tick Other and ask the Admin or a Manager to add it.</span>'}</fieldset>
        <div class="field"><label for="lf-course">Course</label><input id="lf-course" name="course" type="text" placeholder="e.g. MS Computer Science" value="${esc(s.course || '')}"></div>
        <fieldset class="field" style="border:0;padding:0;margin:0"><legend class="label-text">Intake</legend>
          <div class="pair"><select id="lf-intake" name="intakeSeason" aria-label="Intake season">${L.options(L.INTAKE_SEASONS, intake ? intake.season : '', { blank: 'Season' })}</select>
          <select name="intakeYear" aria-label="Intake year">${L.options(years, intake ? intake.year : '', { blank: 'Year' })}</select></div>
          ${legacyIntake ? `<span class="small soft">Saved earlier as “${esc(legacyIntake)}”. Pick a season and year to change it.</span>` : ''}</fieldset>
        <div class="field"><label for="lf-budget">Budget</label><input id="lf-budget" name="budget" type="text" placeholder="e.g. ₹30 to 40 lakh" value="${esc(s.budget || '')}"></div>
        ${student && L.can.enrolled(u) ? `<div class="field"><label for="lf-enr">Student enrolled</label><select id="lf-enr" name="enrolled">${L.options([['no', 'No'], ['yes', 'Yes']], s.enrolled ? 'yes' : 'no')}</select></div>` : '<div></div>'}
        <div class="form-section">Parent / guardian</div>
        <div class="field"><label for="lf-pn">Parent name</label><input id="lf-pn" name="parentName" type="text" value="${esc(s.parentName || '')}"></div>
        <div class="field"><label for="lf-pp">Parent phone</label><input id="lf-pp" name="parentPhone" type="tel" value="${esc(s.parentPhone || '')}"></div>
        <div class="field full"><label for="lf-notes">Notes</label><textarea id="lf-notes" name="notes">${esc(s.notes || '')}</textarea></div>
      </div>`,
      onOpen: (box) => {
        // A source like College leads asks one more question (its detail label)
        const src = box.querySelector('#lf-src');
        src.addEventListener('change', () => {
          const lab = srcDetailLabel(src.value);
          box.querySelector('[data-src-detail]').hidden = !lab;
          if (lab) { box.querySelector('[data-src-detail-label]').textContent = lab; box.querySelector('#lf-srcd').focus(); }
        });
        // Show the "Other country" box only while Other is ticked
        const other = box.querySelector('input[data-other]');
        const otherBox = box.querySelector('[data-other-box]');
        if (!other || !otherBox) return;
        other.addEventListener('change', () => {
          otherBox.hidden = !other.checked;
          if (other.checked) box.querySelector('#lf-other').focus();
        });
      },
      onSubmit: async (fd) => {
        const data = L.formObject(fd);
        data.countries = [...(data.countries || []), ...String(data.extraCountries || '').split(',').map((c) => c.trim()).filter(Boolean)];
        delete data.extraCountries;
        if (canAddCountry && data.countries.includes('Other')) {
          const typed = String(data.otherCountry || '').split(',').map((c) => c.trim().replace(/\s+/g, ' ')).filter(Boolean);
          if (!typed.length) throw new Error('Type the country name next to Other, or untick Other.');
          data.countries = [...data.countries.filter((c) => c !== 'Other'), ...typed];
        }
        delete data.otherCountry;
        if (!data.firstName) throw new Error('Enter the first name.');
        const season = data.intakeSeason || '', year = data.intakeYear || '';
        delete data.intakeSeason; delete data.intakeYear;
        if (!!season !== !!year) throw new Error('Choose both the intake season and year, or leave both empty.');
        if (season) data.intake = `${season} ${year}`;
        else if (!legacyIntake) data.intake = null;
        if (!data.phone) throw new Error('Enter a phone number.');
        if (data.email && !/^\S+@\S+\.\S+$/.test(data.email)) throw new Error('Enter a valid email or leave it blank.');
        if (data.enrolled !== undefined) data.enrolled = data.enrolled === 'yes';
        const detailLabel = srcDetailLabel(data.leadSource);
        if (detailLabel) {
          data.leadSourceDetail = String(data.leadSourceDetail || '').trim();
          if (!data.leadSourceDetail) throw new Error(`Please fill in “${detailLabel}” for this lead source.`);
        } else data.leadSourceDetail = null;
        if (data.managerId !== undefined) data.managerId = data.managerId ? Number(data.managerId) : null;
        const addsCountry = data.countries.some((c) => c !== 'Other' && !countryList.includes(c));
        if (student) {
          await L.api.patch(`/students/${student.id}`, data);
          if (addsCountry) await L.loadRefs(true); // new country now in every list
          L.toast('Details saved.');
          if (onDone) onDone(); else L.refresh();
        } else {
          const res = await L.api.post('/students', data);
          if (addsCountry) await L.loadRefs(true);
          L.toast('Lead added.');
          L.go(`#/students/${res.student.id}`);
        }
      }
    });
  };

  /* ---------- List ---------- */
  L.views.students = async (el, ctx) => {
    const u = ctx.user;
    const refs = L.state.refs;
    const q = { q: ctx.query.q || '', phase: ctx.query.phase || '', manager: ctx.query.manager || '', country: ctx.query.country || '', intake: ctx.query.intake || '', enrolled: ctx.query.enrolled || '' };
    // Phase filter: the same rows as the dashboard chart, so Visa approved and Visa rejected can be picked on their own
    const stages = L.stages(refs.phases.filter((p) => p.active || q.phase.split(',').some((t) => t.split(':')[0] === String(p.id))));
    if (q.phase && !stages.some((r) => r.key === q.phase)) q.phase = '';
    const all = await L.api.get('/students');
    const intakes = [...new Set(all.students.map((s) => s.intake).filter(Boolean))].sort();
    const showManager = L.can.seeAllStudents(u);

    el.innerHTML = `
      <div class="page-head">
        <div><h1>${L.isStaff(u) ? 'Students' : 'My students'}</h1><p class="sub">${u.role === 'manager' ? 'Students the Admin has assigned to you' : 'Every student and lead. Tick students to assign them to a counsellor.'}</p></div>
        <div class="actions">${L.can.addLead(u) ? `<button class="btn btn-primary" data-add>${L.icon('plus')}Add lead</button>` : ''}</div>
      </div>
      <section class="card">
        <form class="filters" data-filters role="search" aria-label="Filter students">
          <div class="field search"><label for="f-q" class="sr-only">Search</label><input id="f-q" name="q" type="search" placeholder="Search name, Student ID, phone, email or city" value="${esc(q.q)}"></div>
          <div class="field"><label for="f-phase" class="sr-only">Phase</label><select id="f-phase" name="phase">${L.options(stages.map((r) => [r.key, r.label]), q.phase, { blank: 'All phases' })}</select></div>
          ${showManager ? `<div class="field"><label for="f-mgr" class="sr-only">Counsellor</label><select id="f-mgr" name="manager">${L.options([...L.managers().map((m) => [m.id, m.name]), ['none', 'Not assigned']], q.manager, { blank: 'All counsellors' })}</select></div>` : ''}
          <div class="field"><label for="f-country" class="sr-only">Country</label><select id="f-country" name="country">${L.options([...L.countryList(), 'Other'], q.country, { blank: 'All countries' })}</select></div>
          <div class="field"><label for="f-intake" class="sr-only">Intake</label><select id="f-intake" name="intake">${L.options(intakes, q.intake, { blank: 'All intakes' })}</select></div>
          ${L.can.enrolled(u) ? `<div class="field"><label for="f-enr" class="sr-only">Student enrolled</label><select id="f-enr" name="enrolled">${L.options([['yes', 'Enrolled: Yes'], ['no', 'Enrolled: No']], q.enrolled, { blank: 'Enrolled: All' })}</select></div>` : ''}
        </form>
        ${showManager ? `<div class="bulk-bar" data-bulk hidden>
          <strong data-bulk-count>0 selected</strong>
          <label for="bulk-mgr" class="sr-only">Counsellor</label>
          <select id="bulk-mgr">${L.options(L.managers().map((m) => [m.id, m.name]), '', { blank: 'Choose a counsellor…' })}<option value="none">Remove counsellor (not assigned)</option></select>
          <button type="button" class="btn btn-primary btn-sm" data-bulk-assign>Assign</button>
          <button type="button" class="btn-link" data-bulk-clear>Clear selection</button>
        </div>` : ''}
        <div data-results><div class="empty">Loading…</div></div>
      </section>`;

    const form = el.querySelector('[data-filters]');
    const results = el.querySelector('[data-results]');
    async function load() {
      const data = L.formObject(new FormData(form));
      L.setQuery(data);
      const qs = new URLSearchParams(Object.entries(data).filter(([, v]) => v)).toString();
      const res = await L.api.get(`/students${qs ? `?${qs}` : ''}`);
      results.innerHTML = table(res.students, showManager, all.students.length, L.can.enrolled(u));
      updateBulk();
    }
    const selected = () => [...results.querySelectorAll('input[data-pick]:checked')].map((c) => Number(c.value));
    function updateBulk() {
      const bar = el.querySelector('[data-bulk]');
      if (!bar) return;
      const n = selected().length;
      bar.hidden = n === 0;
      bar.querySelector('[data-bulk-count]').textContent = `${n} selected`;
      const all = results.querySelector('input[data-pick-all]');
      const boxes = results.querySelectorAll('input[data-pick]');
      if (all) { all.checked = n > 0 && n === boxes.length; all.indeterminate = n > 0 && n < boxes.length; }
    }
    results.addEventListener('change', (e) => {
      if (e.target.matches('input[data-pick-all]')) results.querySelectorAll('input[data-pick]').forEach((c) => { c.checked = e.target.checked; });
      updateBulk();
    });
    const bulk = el.querySelector('[data-bulk]');
    if (bulk) {
      bulk.querySelector('[data-bulk-clear]').addEventListener('click', () => { results.querySelectorAll('input[data-pick]').forEach((c) => { c.checked = false; }); updateBulk(); });
      bulk.querySelector('[data-bulk-assign]').addEventListener('click', async (e) => {
        const v = bulk.querySelector('#bulk-mgr').value;
        if (!v) return L.toast('Choose a counsellor first.', 'err');
        e.target.disabled = true;
        try {
          const res = await L.api.post('/students/assign', { studentIds: selected(), managerId: v === 'none' ? null : Number(v) });
          L.toast(res.updated ? `${res.updated} student${res.updated === 1 ? '' : 's'} updated.` : 'Those students were already assigned there.');
          await load();
        } catch (err) { L.fail(err); } finally { e.target.disabled = false; }
      });
    }
    let timer;
    form.addEventListener('input', (e) => { clearTimeout(timer); timer = setTimeout(() => load().catch(L.fail), e.target.type === 'search' ? 250 : 0); });
    form.addEventListener('submit', (e) => { e.preventDefault(); load().catch(L.fail); });
    results.addEventListener('click', (e) => {
      if (e.target.closest('a, input, label, td.check, th.check')) return;
      const tr = e.target.closest('tr[data-id]');
      if (tr) L.go(`#/students/${tr.dataset.id}`);
    });
    const add = el.querySelector('[data-add]');
    if (add) add.addEventListener('click', () => L.leadForm(null, ctx));
    await load();
  };

  function table(list, showManager, total, showEnrolled) {
    if (!list.length) return `<div class="empty">${total ? 'No students match these filters.' : 'No students yet. Use “Add lead” to add the first one.'}</div>`;
    return `<div class="table-wrap"><table class="cards-sm">
      <caption class="sr-only">Students</caption>
      <thead><tr>${showManager ? '<th class="check"><input type="checkbox" data-pick-all aria-label="Select all students shown"></th>' : ''}<th>Student</th><th>Phase</th>${showEnrolled ? '<th>Enrolled</th>' : ''}${showManager ? '<th class="hide-sm">Counsellor</th>' : ''}<th class="hide-sm hide-md">Countries</th><th class="hide-sm hide-md">Intake</th>
        <th class="num">Docs to review</th><th class="num">Offers</th><th class="hide-sm hide-md">Updated</th></tr></thead>
      <tbody>${list.map((s) => `<tr class="clickable" data-id="${s.id}">
        ${showManager ? `<td class="check"><input type="checkbox" data-pick value="${s.id}" aria-label="Select ${esc(s.fullName)}"></td>` : ''}
        <td><div class="cell-title"><a href="#/students/${s.id}">${esc(s.fullName)}</a></div><div class="small soft">${s.studentCode ? `${esc(s.studentCode)} · ` : ''}${esc(s.phone || '')}${s.city ? ` · ${esc(s.city)}` : ''}</div></td>
        <td>${L.phaseTag(s)}</td>
        ${showEnrolled ? `<td>${L.enrolledBadge(s.enrolled)}</td>` : ''}
        ${showManager ? `<td class="hide-sm">${s.managerName ? esc(s.managerName) : '<span class="soft">Not assigned</span>'}</td>` : ''}
        <td class="hide-sm hide-md">${esc((s.countries || []).join(', ') || '-')}</td>
        <td class="hide-sm hide-md nowrap">${esc(s.intake || '-')}</td>
        <td class="num">${s.pendingDocs ? `<span class="badge st-in_review">${s.pendingDocs}</span>` : '<span class="soft">0</span>'}</td>
        <td class="num">${s.applicationCount ? `${s.acceptedCount} / ${s.applicationCount}` : '<span class="soft">-</span>'}</td>
        <td class="hide-sm hide-md small soft nowrap">${esc(L.fmtDate(s.updatedAt))}</td></tr>`).join('')}</tbody></table></div>
      <p class="small soft" style="padding:10px 16px">${list.length} student${list.length === 1 ? '' : 's'} shown. “Offers” is accepted out of applications made.</p>`;
  }
})();
