/* Demo adapter: the whole API runs inside the browser on sample data saved in localStorage.
   It follows the same rules as the server (roles, permissions, activity log, email alerts),
   so the demo behaves like the real portal. Emails go to a "Demo outbox" page instead of being sent. */
(function () {
  const L = (window.L = window.L || {});
  const DATA_VERSION = 14; // bump when the sample data changes shape, so browsers start fresh
  const KEY = `lehar-demo-v${DATA_VERSION}`;
  const SESSION_KEY = 'lehar-demo-session';
  const MAX_STORED_FILE = 1.5 * 1024 * 1024;
  const MAX_UPLOAD = 10 * 1024 * 1024;
  const ALLOWED = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
  const STATUS_LABEL = { pending: 'Pending', in_review: 'In review', approved: 'Approved', rejected: 'Rejected',
    applied: 'Applied', accepted: 'Accepted', waitlisted: 'Waitlisted' };

  /* ---------- Store ---------- */
  let db = null;
  function load() {
    try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
    if (!db || db.v !== DATA_VERSION) { db = seed(); save(); }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); }
    catch (e) { throw httpErr(507, 'The demo storage in this browser is full. Use "Reset demo data" or upload smaller files.'); }
  }
  const nextId = (t) => (db.seq[t] = (db.seq[t] || 0) + 1);
  // Student ID: year the lead was added (IST) + 4 digit running number, restarting each 1 January.
  // 2027 starts at 0100, every other year at 0001 (same rule as server/src/studentCode.js).
  const CODE_START = { 2027: 100 };
  const nextStudentCode = (d, createdAt) => {
    const y = Number(String(createdAt).slice(0, 4));
    d.codeSeq = d.codeSeq || {};
    d.codeSeq[y] = d.codeSeq[y] ? d.codeSeq[y] + 1 : (CODE_START[y] || 1);
    return `${y}${String(d.codeSeq[y]).padStart(4, '0')}`;
  };
  const now = () => L.nowIST();
  function httpErr(status, message, code) { return Object.assign(new Error(message), { status, code }); }
  const sessionUser = () => {
    const id = Number(sessionStorage.getItem(SESSION_KEY));
    const u = db.users.find((x) => x.id === id);
    return u && u.active ? u : null;
  };
  const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, mustChangePassword: !!u.mustChange, active: !!u.active });

  /* ---------- Sample data ---------- */
  function daysAgo(n, hour = 11, min = 0) {
    const d = new Date(Date.now() + 5.5 * 3600 * 1000 - n * 86400000);
    d.setUTCHours(hour, min, 0, 0);
    return d.toISOString().slice(0, 19).replace('T', ' ');
  }
  function seed() {
    const s = { v: DATA_VERSION, seq: {}, users: [], phases: [], universities: [], countries: [], leadSources: [], students: [], studentPhases: [], applications: [], documents: [], activity: [], logins: [], chat: [], chatReads: {}, outbox: [], otps: [] };
    const id = (t) => (s.seq[t] = (s.seq[t] || 0) + 1);
    const user = (name, email, password, role) => { const u = { id: id('users'), name, email, password, role, mustChange: false, active: true, createdAt: daysAgo(60), lastLoginAt: null }; s.users.push(u); return u; };
    // The three demo logins
    const admin = user('Admin', 'admin@icsoln.com', 'Admin123', 'admin');
    const manager = user('Counsellor', 'counsellor@icsoln.com', 'Counsellor123', 'manager');
    // A second sample counsellor, to show several counsellors working side by side
    const priya = user('Priya Nair', 'priya@icsoln.com', 'Counsellor123', 'manager');
    // Manager: sees and runs everything like an Admin, but cannot manage users or delete
    const supervisor = user('Manager', 'manager@icsoln.com', 'Manager123', 'supervisor');

    [['Lead', 'blue'], ['Counselling', 'blue'], ['University shortlist', 'yellow'], ['Documents', 'yellow'], ['Applications', 'yellow'],
      ['Offer', 'orange'], ['Visa apply', 'orange'], ['Visa outcome', 'orange'], ['Pre-departure', 'purple'], ['Departed', 'purple']]
      .forEach(([name, color], i) => s.phases.push({ id: id('phases'), name, sortOrder: i + 1, color, isVisaResult: name === 'Visa outcome', active: true }));
    [['College leads', 'College name'], ['Referral', null], ['Facebook', null], ['Instagram', null], ['Other', 'Which source?']]
      .forEach(([name, detailLabel], i) => s.leadSources.push({ id: id('leadSources'), name, detailLabel, sortOrder: i + 1, active: true }));
    const P = (name) => s.phases.find((p) => p.name === name).id;

    [['Arizona State University', 'USA'], ['University of Texas at Dallas', 'USA'], ['Northeastern University', 'USA'], ['University of Illinois Chicago', 'USA'],
      ['University of Toronto', 'Canada'], ['University of Waterloo', 'Canada'], ['Conestoga College', 'Canada'],
      ['University of Manchester', 'UK'], ['University of Leeds', 'UK'], ['Coventry University', 'UK'],
      ['University College Dublin', 'Ireland'], ['Trinity College Dublin', 'Ireland'],
      ['Technical University of Munich', 'Germany'], ['RWTH Aachen University', 'Germany'],
      ['Monash University', 'Australia'], ['University of Melbourne', 'Australia'],
      ['University of Auckland', 'New Zealand'], ['National University of Singapore', 'Singapore'], ['University of Amsterdam', 'Netherlands']]
      .forEach(([name, country]) => s.universities.push({ id: id('universities'), name, country, active: true }));
    const U = (name) => s.universities.find((u) => u.name === name).id;

    const log = (studentId, userId, action, detail, at) => s.activity.push({ id: id('activity'), studentId, userId, action, detail, createdAt: at });
    const ORDER = s.phases.map((p) => p.id);

    // [name, phone, city, source, countries, course, intake, budget, parent, counsellor, phase, daysAgoAdded]
    const people = [
      ['Ananya Rao', '98450 11223', 'Bengaluru', 'College leads', ['USA'], 'MS Computer Science', 'Fall 2027', '₹40 to 50 lakh', 'Suresh Rao', manager, 'Lead', 2],
      ['Karthik Iyer', '99001 44556', 'Bengaluru', 'Instagram', ['Canada'], 'PG Diploma, Project Management', 'Fall 2027', '₹20 to 25 lakh', 'Lakshmi Iyer', priya, 'Counselling', 5],
      ['Meera Shetty', '98862 77889', 'Mangaluru', 'Referral', ['UK', 'Ireland'], 'MSc Data Science', 'Fall 2027', '₹25 to 30 lakh', 'Ramesh Shetty', manager, 'Documents', 12],
      ['Rohan Gowda', '97411 22334', 'Mysuru', 'College leads', ['Germany'], 'MSc Mechanical Engineering', 'Winter 2027', '₹15 to 20 lakh', 'Manjunath Gowda', priya, 'University shortlist', 20],
      ['Sneha Kulkarni', '98440 55667', 'Hubballi', 'Other', ['USA', 'Canada'], 'MS Business Analytics', 'Fall 2027', '₹40 lakh', 'Vinay Kulkarni', manager, 'Applications', 34],
      ['Aditya Menon', '99459 88990', 'Bengaluru', 'Facebook', ['Australia'], 'Master of IT', 'Spring 2027', '₹35 lakh', 'Sunil Menon', priya, 'Applications', 41],
      ['Divya Prakash', '97390 11447', 'Bengaluru', 'Referral', ['UK'], 'MSc Finance', 'Spring 2027', '₹30 lakh', 'Prakash K', manager, 'Offer', 55],
      ['Nikhil Reddy', '98455 66771', 'Kolar', 'College leads', ['Canada'], 'MEng Electrical', 'Spring 2027', '₹30 lakh', 'Srinivas Reddy', priya, 'Visa apply', 70],
      ['Pooja Hegde', '99860 33448', 'Udupi', 'Instagram', ['Ireland'], 'MSc Marketing', 'Spring 2027', '₹25 lakh', 'Ganesh Hegde', manager, 'Visa outcome', 90],
      ['Rahul Nayak', '98804 56123', 'Mangaluru', 'Instagram', ['Canada'], 'PG Diploma, Data Analytics', 'Spring 2027', '₹22 lakh', 'Prakash Nayak', priya, 'Visa outcome', 95],
      ['Kavya Joshi', '97425 31870', 'Dharwad', 'Referral', ['UK'], 'MSc International Business', 'Spring 2027', '₹28 lakh', 'Anil Joshi', manager, 'Visa outcome', 100],
      ['Varun Bhat', '97412 99001', 'Bengaluru', 'College leads', ['USA'], 'MS Data Science', 'Fall 2026', '₹45 lakh', 'Mohan Bhat', priya, 'Pre-departure', 150],
      ['Ishita Sharma', '98451 20202', 'Bengaluru', 'Referral', ['New Zealand'], 'Master of Engineering', 'Summer 2026', '₹28 lakh', 'Ajay Sharma', manager, 'Departed', 220],
      ['Farhan Ali', '99000 12121', 'Bengaluru', 'Facebook', ['Australia', 'New Zealand'], 'Master of Nursing', 'Summer 2027', '₹30 lakh', 'Imran Ali', null, 'Lead', 1],
      // Finished journeys, kept in the Repository
      ['Nithya Ramesh', '98453 70011', 'Bengaluru', 'College leads', ['Canada'], 'MSc Computer Science', 'Fall 2025', '₹35 lakh', 'Ramesh K', manager, 'Departed', 420],
      ['Sameer Khan', '99015 22890', 'Belagavi', 'Instagram', ['UK'], 'MBA', 'Spring 2026', '₹30 lakh', 'Arif Khan', priya, 'Applications', 260],
      ['Lavanya Gowda', '97316 44120', 'Mandya', 'Referral', ['Australia'], 'Master of Public Health', 'Fall 2026', '₹25 lakh', 'Shivanna Gowda', manager, 'Counselling', 180]
    ];
    // Lead source details (College leads asks the college, Other asks which source)
    const SRC_DETAIL = { 'Ananya Rao': 'Christ University', 'Rohan Gowda': 'NIE Mysuru', 'Nikhil Reddy': 'Christ University', 'Varun Bhat': 'RV College of Engineering',
      'Nithya Ramesh': 'RV College of Engineering', 'Sneha Kulkarni': 'Education fair, Hubballi' };
    const docsFor = ['Passport', '12th marksheet', 'Degree certificate', 'Transcripts', 'IELTS / TOEFL / PTE scorecard'];
    people.forEach((p, i) => {
      const [fullName, phone, city, leadSource, countries, course, intake, budget, parentName, mgr, phaseName, added] = p;
      const createdAt = daysAgo(added, 10 + (i % 6), (i * 7) % 60);
      const [firstName, lastName] = fullName.split(' ');
      const st = { id: id('students'), fullName, firstName, middleName: null, lastName, phone, email: `${fullName.split(' ')[0].toLowerCase()}.${fullName.split(' ')[1].toLowerCase()}@example.com`,
        city, leadSource, leadSourceDetail: SRC_DETAIL[fullName] || null, countries, course, intake, budget, parentName, parentPhone: phone.replace(/^9/, '8'), notes: null,
        enrolled: ['Pre-departure', 'Departed'].includes(phaseName) || fullName === 'Rahul Nayak',
        managerId: mgr ? mgr.id : null, currentPhaseId: P(phaseName), createdBy: (mgr || admin).id, createdAt, updatedAt: createdAt };
      s.students.push(st);
      log(st.id, (mgr || admin).id, 'lead_created', `Lead added (${leadSource}${SRC_DETAIL[fullName] ? `: ${SRC_DETAIL[fullName]}` : ''})`, createdAt);
      const reached = ORDER.indexOf(st.currentPhaseId);
      ORDER.slice(0, reached + 1).forEach((pid, k) => {
        const isCurrent = k === reached;
        const status = isCurrent ? (phaseName === 'Departed' ? 'approved' : 'in_review') : 'approved';
        const at = daysAgo(Math.max(0, added - Math.round(((k + 1) * added) / (reached + 2))), 12, 15);
        s.studentPhases.push({ studentId: st.id, phaseId: pid, status, note: null, updatedBy: (mgr || admin).id, updatedAt: at });
        if (k > 0) log(st.id, (mgr || admin).id, 'phase_moved', `Moved from ${s.phases[k - 1].name} to ${s.phases[k].name}`, at);
      });
      st.updatedAt = s.studentPhases.filter((x) => x.studentId === st.id).map((x) => x.updatedAt).sort().pop() || createdAt;
      if (reached >= 2) {
        docsFor.slice(0, phaseName === 'Documents' ? docsFor.length : Math.min(docsFor.length, reached + 1)).forEach((t, k) => {
          const pending = phaseName === 'Documents' && k >= 3;
          const at = daysAgo(Math.max(0, added - 6 - k), 15, 10 + k);
          s.documents.push({ id: id('documents'), studentId: st.id, phaseId: P('Documents'), docType: t,
            originalName: `${fullName.split(' ')[0]}_${t.replace(/[^A-Za-z0-9]+/g, '_')}.pdf`, mime: 'application/pdf', sizeBytes: 180000 + k * 53000,
            status: pending ? 'pending' : 'approved', reviewComment: null, uploadedBy: (mgr || admin).id, reviewedBy: pending ? null : (mgr || admin).id,
            createdAt: at, reviewedAt: pending ? null : at, dataUrl: null });
        });
      }
      if (reached >= ORDER.indexOf(P('Documents'))) {
        const at = daysAgo(Math.max(0, added - 20), 16, 40);
        s.documents.push({ id: id('documents'), studentId: st.id, phaseId: P('Documents'), docType: 'SOP', originalName: `${fullName.split(' ')[0]}_SOP_v2.pdf`,
          mime: 'application/pdf', sizeBytes: 96000, status: phaseName === 'Documents' ? 'pending' : 'approved', reviewComment: null,
          uploadedBy: (mgr || admin).id, reviewedBy: null, createdAt: at, reviewedAt: null, dataUrl: null });
      }
    });

    // Applications with university decisions
    const app = (studentName, uni, status, course, intake, applied, decided) => {
      const st = s.students.find((x) => x.fullName === studentName);
      s.applications.push({ id: id('applications'), studentId: st.id, universityId: U(uni), course, intake, status,
        appliedOn: applied ? daysAgo(applied).slice(0, 10) : null, decisionOn: decided ? daysAgo(decided).slice(0, 10) : null, note: null,
        updatedBy: st.managerId || admin.id, createdAt: daysAgo(applied || 1), updatedAt: daysAgo(decided || applied || 1) });
      log(st.id, st.managerId || admin.id, 'application_added', `Application added: ${uni}, Applied`, daysAgo(applied || 1));
      if (status !== 'applied') log(st.id, st.managerId || admin.id, 'application_status', `${uni}: Applied → ${STATUS_LABEL[status]}`, daysAgo(decided || 1));
    };
    app('Sneha Kulkarni', 'Arizona State University', 'applied', 'MS Business Analytics', 'Fall 2027', 10);
    app('Sneha Kulkarni', 'Northeastern University', 'applied', 'MS Business Analytics', 'Fall 2027', 8);
    app('Sneha Kulkarni', 'University of Toronto', 'applied', 'MMA', 'Fall 2027', 6);
    app('Aditya Menon', 'Monash University', 'accepted', 'Master of IT', 'Feb 2027', 30, 9);
    app('Aditya Menon', 'University of Melbourne', 'waitlisted', 'Master of IT', 'Feb 2027', 30, 7);
    app('Divya Prakash', 'University of Manchester', 'accepted', 'MSc Finance', 'Jan 2027', 45, 20);
    app('Divya Prakash', 'University of Leeds', 'accepted', 'MSc Finance', 'Jan 2027', 45, 18);
    app('Divya Prakash', 'Coventry University', 'rejected', 'MSc Finance', 'Jan 2027', 44, 25);
    app('Nikhil Reddy', 'University of Waterloo', 'rejected', 'MEng Electrical', 'Jan 2027', 60, 35);
    app('Nikhil Reddy', 'Conestoga College', 'accepted', 'PG Diploma, Electrical', 'Jan 2027', 58, 30);
    app('Pooja Hegde', 'University College Dublin', 'accepted', 'MSc Marketing', 'Jan 2027', 75, 50);
    app('Pooja Hegde', 'Trinity College Dublin', 'rejected', 'MSc Marketing', 'Jan 2027', 75, 48);
    app('Varun Bhat', 'University of Texas at Dallas', 'accepted', 'MS Data Science', 'Fall 2026', 140, 110);
    app('Varun Bhat', 'University of Illinois Chicago', 'accepted', 'MS Data Science', 'Fall 2026', 140, 105);
    app('Varun Bhat', 'Northeastern University', 'rejected', 'MS Data Science', 'Fall 2026', 139, 112);
    app('Ishita Sharma', 'University of Auckland', 'accepted', 'Master of Engineering', 'Jul 2026', 200, 170);

    // A few outcomes and notes
    const sp = (name, phase, status, note) => {
      const st = s.students.find((x) => x.fullName === name);
      const row = s.studentPhases.find((x) => x.studentId === st.id && x.phaseId === P(phase));
      row.status = status; row.note = note;
    };
    sp('Varun Bhat', 'Visa outcome', 'approved', 'F-1 visa approved at Chennai consulate.');
    sp('Ishita Sharma', 'Visa outcome', 'approved', 'Student visa granted.');
    sp('Pooja Hegde', 'Visa outcome', 'in_review', 'Biometrics done; waiting for decision.');
    sp('Rahul Nayak', 'Visa outcome', 'approved', 'Study permit approved.');
    sp('Kavya Joshi', 'Visa outcome', 'rejected', 'Refused on funds. Planning to reapply with a fresh bank statement.');
    sp('Meera Shetty', 'Documents', 'in_review', 'Transcripts and IELTS scorecard still to check.');
    sp('Karthik Iyer', 'Counselling', 'in_review', 'Second counselling session booked with parents.');
    // Close the finished journeys (they stay in the Repository with all their history)
    [['Nithya Ramesh', 'joined', 'Joined University of Waterloo, Fall 2025 intake.', 300], ['Sameer Khan', 'not_admitted', 'All four universities said no. Not reapplying this year.', 200],
      ['Lavanya Gowda', 'withdrawn', 'Family decided she will study in India.', 150]].forEach(([name, outcome, note, ago]) => {
      const st = s.students.find((x) => x.fullName === name);
      Object.assign(st, { closedOutcome: outcome, closedNote: note, closedAt: daysAgo(ago, 15, 20), closedBy: admin.id });
      const o = L.OUTCOMES.find((x) => x[0] === outcome);
      log(st.id, admin.id, 'student_closed', `Moved to the Repository: ${o[1]}. Note: ${note}`, st.closedAt);
    });
    const meera = s.students.find((x) => x.fullName === 'Meera Shetty');
    const rejectedDoc = s.documents.find((d) => d.studentId === meera.id && d.docType === 'Degree certificate');
    if (rejectedDoc) { rejectedDoc.status = 'rejected'; rejectedDoc.reviewComment = 'Scan is cut off at the bottom. Please re-upload the full page.'; }

    // Admin set up the two counsellors
    log(null, admin.id, 'user_created', 'Added Counsellor Counsellor (counsellor@icsoln.com)', daysAgo(60, 10, 5));
    log(null, admin.id, 'user_created', 'Added Counsellor Priya Nair (priya@icsoln.com)', daysAgo(60, 10, 9));

    // Sign-in history for the last 10 days
    const ua = {
      win: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
      mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
      android: 'Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'
    };
    const ev = (u, event, at, agent, ip) => s.logins.push({ id: id('logins'), userId: u ? u.id : null, email: u ? u.email : 'unknown@gmail.com', event, ip, userAgent: agent, createdAt: at });
    const nowHour = Number(new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(11, 13));
    for (let d = 9; d >= 1; d--) {
      if (d % 7 === 0) continue; // a day off
      ev(manager, 'login', daysAgo(d, 9, 30 + d), ua.win, '106.51.72.18');
      ev(manager, 'logout', daysAgo(d, 18, 10 + d), ua.win, '106.51.72.18');
      ev(priya, 'login', daysAgo(d, 10, 5 + d), d % 2 ? ua.android : ua.mac, '49.207.193.4');
      if (d % 3) ev(priya, 'logout', daysAgo(d, 17, 40), d % 2 ? ua.android : ua.mac, '49.207.193.4');
      ev(admin, 'login', daysAgo(d, 11, 15), ua.mac, '103.86.181.20');
    }
    ev(priya, 'failed', daysAgo(3, 10, 2), ua.android, '49.207.193.4');
    ev(null, 'failed', daysAgo(2, 23, 47), ua.win, '185.220.101.9');
    if (nowHour >= 1) ev(manager, 'login', daysAgo(0, Math.max(0, nowHour - 1), 12), ua.win, '106.51.72.18');
    s.logins.sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1)).forEach((l, i) => { l.id = i + 1; });
    s.seq.logins = s.logins.length;
    s.users.forEach((u) => { const last = s.logins.filter((l) => l.userId === u.id && l.event === 'login').pop(); u.lastLoginAt = last ? last.createdAt : null; });

    // Sample chats: one conversation per counsellor with the Admin team
    const say = (cid, from, body, at) => { const m = { id: id('chat'), counsellorId: cid.id, senderId: from.id, body, createdAt: at }; s.chat.push(m); return m; };
    const c1 = say(manager, admin, 'Hi! Meera Shetty’s transcripts are still pending. Can you get them uploaded by Friday?', daysAgo(2, 11, 20));
    const c2 = say(manager, manager, 'Yes, her college is sending them on Thursday. I’ll upload them as soon as they arrive.', daysAgo(2, 11, 34));
    s.chatReads[`${admin.id}:${manager.id}`] = c2.id;
    const c3 = say(manager, admin, 'Thanks. Also, the new walk-in lead Ananya Rao wants MS in Computer Science in the USA. Please call her today.', daysAgo(0, 9, 5));
    s.chatReads[`${manager.id}:${manager.id}`] = c2.id; // c3 is unread for the counsellor
    say(priya, priya, 'Hello Admin, could you assign the new Instagram lead (Farhan Ali) to me? He asked for Australia and New Zealand.', daysAgo(0, 10, 15));
    s.chatReads[`${priya.id}:${priya.id}`] = s.seq.chat;
    void c1; void c3;

    s.activity.sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
    s.activity.forEach((a, i) => { a.id = i + 1; });
    s.seq.activity = s.activity.length;
    // Student IDs for the sample students, oldest first
    [...s.students].sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.id - b.id)).forEach((st) => { st.studentCode = nextStudentCode(s, st.createdAt); });
    return s;
  }

  /* ---------- Rules shared with the server ---------- */
  const isStaff = (u) => u.role === 'admin' || u.role === 'supervisor'; // Admin or Manager
  const viewAll = (u) => isStaff(u);
  // Counsellors never see students in the Repository (closedAt set)
  const visibleStudents = (u) => db.students.filter((s) => viewAll(u) || (s.managerId === u.id && !s.closedAt));
  const activeStudents = (u) => visibleStudents(u).filter((s) => !s.closedAt);
  function studentFor(u, id, { edit = false } = {}) {
    const s = db.students.find((x) => x.id === Number(id));
    if (!s || (!viewAll(u) && (s.managerId !== u.id || s.closedAt))) throw httpErr(404, 'Student not found.');
    if (edit && !(isStaff(u) || (u.role === 'manager' && s.managerId === u.id))) throw httpErr(403, 'You can view this student but not change them.');
    return s;
  }
  const ROLE_NAME = { admin: 'Admin', supervisor: 'Manager', manager: 'Counsellor' };
  const ROLE_KEYS = Object.keys(ROLE_NAME);
  const requireRole = (u, ...roles) => { if (!roles.includes(u.role)) throw httpErr(403, 'You do not have permission to do this.'); };
  const userName = (id) => (db.users.find((u) => u.id === id) || {}).name || null;
  const phaseById = (id) => db.phases.find((p) => p.id === id);
  const uniById = (id) => db.universities.find((u) => u.id === id);
  function log(studentId, userId, action, detail) {
    db.activity.push({ id: nextId('activity'), studentId, userId, action, detail, createdAt: now() });
    const s = db.students.find((x) => x.id === studentId);
    if (s) s.updatedAt = now();
  }
  function recordLogin(u, email, event) {
    db.logins = db.logins || [];
    db.logins.push({ id: nextId('logins'), userId: u ? u.id : null, email: String(email || '').slice(0, 190), event,
      ip: 'demo (this browser)', userAgent: navigator.userAgent.slice(0, 250), createdAt: now() });
  }
  function notify({ student, actor, subject, title, lines, important = false }) {
    const to = [];
    const mgr = db.users.find((u) => u.id === student.managerId && u.active);
    if (mgr && mgr.id !== actor.id) to.push(mgr.email);
    if (important) db.users.filter((u) => isStaff(u) && u.active && u.id !== actor.id).forEach((u) => to.push(u.email));
    const recipients = [...new Set(to)];
    if (!recipients.length) return;
    db.outbox.unshift({ id: nextId('outbox'), to: recipients, subject: `[Lehar] ${subject}: ${student.fullName}`, title,
      lines: [...lines, `By ${actor.name}`], studentId: student.id, createdAt: now() });
    db.outbox = db.outbox.slice(0, 200);
  }
  const joinName = (...parts) => parts.filter(Boolean).join(' ');
  const clean = (v) => { const t = String(v ?? '').trim(); return t === '' ? null : t; };
  function cleanStudent(body) {
    const out = {};
    ['firstName', 'middleName', 'lastName', 'phone', 'email', 'city', 'leadSource', 'leadSourceDetail', 'course', 'intake', 'budget', 'parentName', 'parentPhone', 'notes'].forEach((k) => {
      if (body[k] !== undefined) out[k] = clean(body[k]);
    });
    if (body.countries !== undefined) out.countries = (Array.isArray(body.countries) ? body.countries : String(body.countries || '').split(','))
      .map((c) => String(c).trim()).filter(Boolean);
    return out;
  }
  function validManager(id) {
    if (id === null || id === undefined || id === '') return null;
    const m = db.users.find((u) => u.id === Number(id) && u.role === 'manager' && u.active);
    return m ? m.id : undefined;
  }
  const PHASE_STATUSES = ['pending', 'in_review', 'approved', 'rejected'];
  const PHASE_COLOR_KEYS = ['blue', 'yellow', 'orange', 'green', 'red', 'purple', 'teal', 'grey'];
  const APP_STATUSES = ['applied', 'accepted', 'rejected', 'waitlisted'];

  function studentListItem(s) {
    const p = phaseById(s.currentPhaseId);
    const apps = db.applications.filter((a) => a.studentId === s.id);
    const row = db.studentPhases.find((x) => x.studentId === s.id && x.phaseId === s.currentPhaseId);
    const oc = L.OUTCOMES.find((o) => o[0] === s.closedOutcome);
    return { ...s, managerName: userName(s.managerId), currentPhaseName: p ? p.name : null, currentPhaseStatus: row ? row.status : null,
      closedOutcome: s.closedOutcome || null, closedOutcomeLabel: oc ? oc[1] : null, closedNote: s.closedNote || null, closedAt: s.closedAt || null, closedByName: s.closedBy ? userName(s.closedBy) : null,
      pendingDocs: db.documents.filter((d) => d.studentId === s.id && d.status === 'pending').length,
      applicationCount: apps.length, acceptedCount: apps.filter((a) => a.status === 'accepted').length };
  }

  /* ---------- Routes ---------- */
  const routes = [];
  const route = (method, pattern, fn, { auth = true } = {}) => {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
    routes.push({ method, re, keys, fn, auth });
  };

  // Auth
  route('POST', '/auth/login', (b) => {
    const email = String(b.email || '').trim().toLowerCase();
    const u = db.users.find((x) => x.email === email);
    if (!u || !u.active || u.password !== String(b.password || '')) {
      recordLogin(u, email, 'failed'); save();
      throw httpErr(401, 'Email or password is incorrect.');
    }
    u.lastLoginAt = now();
    recordLogin(u, email, 'login');
    sessionStorage.setItem(SESSION_KEY, String(u.id));
    save();
    return { user: publicUser(u) };
  }, { auth: false });
  route('POST', '/auth/logout', () => {
    const u = sessionUser();
    if (u) { recordLogin(u, u.email, 'logout'); save(); }
    sessionStorage.removeItem(SESSION_KEY);
    return { ok: true };
  }, { auth: false });
  route('GET', '/auth/me', () => {
    const u = sessionUser();
    if (!u) throw httpErr(401, 'Please sign in.');
    return { user: publicUser(u) };
  }, { auth: false });
  route('POST', '/auth/change-password', (b) => {
    const u = sessionUser();
    if (!u) throw httpErr(401, 'Please sign in.');
    if (u.password !== String(b.currentPassword || '')) throw httpErr(400, 'Your current password is incorrect.');
    if (!b.newPassword || b.newPassword.length < 8) throw httpErr(400, 'New password must be at least 8 characters.');
    if (b.newPassword === b.currentPassword) throw httpErr(400, 'Choose a password different from the current one.');
    u.password = b.newPassword; u.mustChange = false; save();
    return { user: publicUser(u) };
  }, { auth: false });
  route('POST', '/auth/forgot', (b) => {
    const email = String(b.email || '').trim().toLowerCase();
    const u = db.users.find((x) => x.email === email && x.active);
    let demoCode = null;
    if (u) {
      demoCode = String(Math.floor(Math.random() * 1000000)).padStart(6, '0');
      db.otps = db.otps.filter((o) => o.userId !== u.id);
      db.otps.push({ userId: u.id, otp: demoCode, expires: Date.now() + 10 * 60000, attempts: 0 });
      db.outbox.unshift({ id: nextId('outbox'), to: [u.email], subject: 'Your Lehar password reset code', title: 'Password reset code',
        lines: [`Your code is ${demoCode}. It expires in 10 minutes.`], createdAt: now() });
      save();
    }
    return { ok: true, message: 'If that email has an account, a code has been sent.', demoCode };
  }, { auth: false });
  route('POST', '/auth/reset', (b) => {
    const email = String(b.email || '').trim().toLowerCase();
    const u = db.users.find((x) => x.email === email && x.active);
    const o = u && db.otps.find((x) => x.userId === u.id && x.expires > Date.now());
    if (!b.newPassword || b.newPassword.length < 8) throw httpErr(400, 'New password must be at least 8 characters.');
    if (!o || o.attempts >= 5 || o.otp !== String(b.otp || '').trim()) {
      if (o) o.attempts++;
      save();
      throw httpErr(400, 'The code is wrong or has expired. Request a new one.');
    }
    u.password = b.newPassword; u.mustChange = false;
    db.otps = db.otps.filter((x) => x !== o);
    save();
    return { ok: true };
  }, { auth: false });

  // Users
  const tempPassword = () => `Lehar-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  route('GET', '/users/lite', () => ({ users: db.users.map((u) => ({ id: u.id, name: u.name, role: u.role, active: u.active })).sort((a, b) => a.name.localeCompare(b.name)) }));
  route('GET', '/users', (b, q, u) => {
    requireRole(u, 'admin', 'supervisor'); // Managers get a read-only list of the Counsellors
    const cutoff = daysAgo(30, 0, 0);
    return { users: db.users.filter((x) => u.role === 'admin' || x.role === 'manager').map((x) => ({ ...publicUser(x), studentCount: db.students.filter((s) => s.managerId === x.id).length, lastLoginAt: x.lastLoginAt,
      logins30d: db.logins.filter((l) => l.userId === x.id && l.event === 'login' && l.createdAt >= cutoff).length, createdAt: x.createdAt })) };
  });
  route('POST', '/users', (b, q, u) => {
    requireRole(u, 'admin');
    const name = String(b.name || '').trim();
    const email = String(b.email || '').trim().toLowerCase();
    if (!name || !/^\S+@\S+\.\S+$/.test(email) || !ROLE_KEYS.includes(b.role)) throw httpErr(400, 'Enter a name, a valid email and a role.');
    if (db.users.some((x) => x.email === email)) throw httpErr(409, 'Someone already has an account with that email.');
    const password = tempPassword();
    const nu = { id: nextId('users'), name, email, password, role: b.role, mustChange: true, active: true, createdAt: now(), lastLoginAt: null };
    db.users.push(nu);
    log(null, u.id, 'user_created', `Added ${ROLE_NAME[b.role]} ${name} (${email})`);
    db.outbox.unshift({ id: nextId('outbox'), to: [email], subject: 'Your Lehar Portal account', title: 'Welcome to Lehar',
      lines: [`Email: ${email}`, `Temporary password: ${password}`, 'You will be asked to set your own password when you sign in.'], createdAt: now() });
    save();
    return { user: publicUser(nu), tempPassword: password };
  });
  route('PATCH', '/users/:id', (b, q, u, p) => {
    requireRole(u, 'admin');
    const t = db.users.find((x) => x.id === Number(p.id));
    if (!t) throw httpErr(404, 'User not found.');
    if (b.role !== undefined && !ROLE_KEYS.includes(b.role)) throw httpErr(400, 'Unknown role.');
    if (t.id === u.id && ((b.role && b.role !== 'admin') || b.active === false)) throw httpErr(400, 'You cannot remove your own Admin access.');
    const what = [];
    if (b.name !== undefined && String(b.name).trim() && String(b.name).trim() !== t.name) what.push(`name to ${String(b.name).trim()}`);
    if (b.role !== undefined && b.role !== t.role) what.push(`role to ${ROLE_NAME[b.role]}`);
    if (b.active !== undefined && !!b.active !== t.active) what.push(b.active ? 'reactivated' : 'deactivated');
    if (what.length) log(null, u.id, 'user_updated', `${t.name}: ${what.join(', ')}`);
    if (b.name !== undefined) t.name = String(b.name).trim() || t.name;
    if (b.role !== undefined) { t.role = b.role; if (b.role !== 'manager') db.students.forEach((s) => { if (s.managerId === t.id) s.managerId = null; }); }
    if (b.active !== undefined) t.active = !!b.active;
    save();
    return { user: publicUser(t) };
  });
  route('POST', '/users/:id/reset-password', (b, q, u, p) => {
    requireRole(u, 'admin');
    const t = db.users.find((x) => x.id === Number(p.id));
    if (!t) throw httpErr(404, 'User not found.');
    const password = tempPassword();
    t.password = password; t.mustChange = true;
    log(null, u.id, 'password_reset', `Reset password for ${t.name}`);
    db.outbox.unshift({ id: nextId('outbox'), to: [t.email], subject: 'Your Lehar password was reset', title: 'Password reset by Admin',
      lines: [`Temporary password: ${password}`], createdAt: now() });
    save();
    return { ok: true, tempPassword: password };
  });
  route('DELETE', '/users/:id', (b, q, u, p) => {
    requireRole(u, 'admin');
    const id = Number(p.id);
    if (id === u.id) throw httpErr(400, 'You cannot delete your own account.');
    if (!db.users.some((x) => x.id === id)) throw httpErr(404, 'User not found.');
    db.students.forEach((s) => { if (s.managerId === id) s.managerId = null; });
    const gone = db.users.find((x) => x.id === id);
    log(null, u.id, 'user_deleted', `Deleted ${gone.name} (${gone.email})`);
    db.users = db.users.filter((x) => x.id !== id);
    save();
    return { ok: true };
  });

  // Phases
  route('GET', '/settings/phases', () => ({ phases: [...db.phases].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id) }));
  route('POST', '/settings/phases', (b, q, u) => {
    requireRole(u, 'admin', 'supervisor');
    const name = String(b.name || '').trim();
    if (!name) throw httpErr(400, 'Enter a phase name.');
    if (b.color !== undefined && !PHASE_COLOR_KEYS.includes(b.color)) throw httpErr(400, 'Pick one of the colours on the list.');
    const ph = { id: nextId('phases'), name: name.slice(0, 80), sortOrder: Math.max(0, ...db.phases.map((x) => x.sortOrder)) + 1, color: b.color || 'blue', isVisaResult: false, active: true };
    db.phases.push(ph); save();
    return { id: ph.id };
  });
  route('PATCH', '/settings/phases/:id', (b, q, u, p) => {
    requireRole(u, 'admin', 'supervisor');
    const ph = phaseById(Number(p.id));
    if (!ph) throw httpErr(404, 'Phase not found.');
    if (b.name !== undefined) { const n = String(b.name).trim(); if (!n) throw httpErr(400, 'Phase name cannot be empty.'); ph.name = n; }
    if (b.color !== undefined) { if (!PHASE_COLOR_KEYS.includes(b.color)) throw httpErr(400, 'Pick one of the colours on the list.'); ph.color = b.color; }
    if (b.active !== undefined) ph.active = !!b.active;
    if (b.isVisaResult !== undefined) { if (b.isVisaResult) db.phases.forEach((x) => { x.isVisaResult = false; }); ph.isVisaResult = !!b.isVisaResult; }
    save();
    return { ok: true };
  });
  route('POST', '/settings/phases/reorder', (b, q, u) => {
    requireRole(u, 'admin', 'supervisor');
    (b.ids || []).forEach((id, i) => { const ph = phaseById(Number(id)); if (ph) ph.sortOrder = i + 1; });
    save();
    return { ok: true };
  });
  route('DELETE', '/settings/phases/:id', (b, q, u, p) => {
    requireRole(u, 'admin', 'supervisor');
    const id = Number(p.id);
    const used = db.students.some((s) => s.currentPhaseId === id) || db.studentPhases.some((x) => x.phaseId === id);
    if (used) { const ph = phaseById(id); if (ph) ph.active = false; save(); return { ok: true, hidden: true, message: 'This phase has student history, so it was hidden instead of deleted.' }; }
    db.phases = db.phases.filter((x) => x.id !== id); save();
    return { ok: true };
  });

  // Universities
  // Countries: built-in list plus those Admins and Managers added (same rules as server/src/countries.js)
  const BASE_COUNTRIES = L.COUNTRIES.filter((c) => c !== 'Other');
  const allCountries = () => [...BASE_COUNTRIES, ...[...(db.countries || [])].sort((a, b) => a.localeCompare(b))];
  function resolveCountries(list, u, keep = []) {
    const known = allCountries();
    const out = [];
    for (const raw of list || []) {
      const name = L.countryNice(raw);
      if (!name) continue;
      let found = name.toLowerCase() === 'other' ? 'Other'
        : known.find((k) => k.toLowerCase() === name.toLowerCase()) || keep.find((k) => k.toLowerCase() === name.toLowerCase());
      if (!found) {
        if (!isStaff(u)) throw httpErr(400, `“${name}” is not on the country list. Only the Admin or a Manager can add a new country.`);
        db.countries = db.countries || [];
        db.countries.push(name); known.push(name); found = name;
      }
      if (!out.includes(found)) out.push(found);
    }
    return out;
  }
  route('GET', '/settings/countries', () => ({ countries: allCountries() }));
  // Lead sources (same rules as server/src/routes/settings.js)
  const srcList = () => { db.leadSources = db.leadSources || []; return [...db.leadSources].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id); };
  const srcName = (v) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const srcLabel = (v) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 60) || null;
  const findSrc = (id) => { const x = (db.leadSources || []).find((y) => y.id === Number(id)); if (!x) throw httpErr(404, 'Source not found.'); return x; };
  route('GET', '/settings/sources', () => ({ sources: srcList().map((x) => ({ ...x, leadCount: db.students.filter((st) => st.leadSource === x.name).length })) }));
  route('POST', '/settings/sources', (b, q, u) => {
    requireRole(u, 'admin', 'supervisor');
    const name = srcName(b.name);
    if (!name) throw httpErr(400, 'Enter the source name.');
    if (srcList().some((x) => x.name.toLowerCase() === name.toLowerCase())) throw httpErr(409, `${name} is already on the list.`);
    const x = { id: nextId('leadSources'), name, detailLabel: srcLabel(b.detailLabel), sortOrder: Math.max(0, ...srcList().map((y) => y.sortOrder)) + 1, active: true };
    db.leadSources.push(x); save();
    return { id: x.id };
  });
  route('PATCH', '/settings/sources/:id', (b, q, u, p) => {
    requireRole(u, 'admin', 'supervisor');
    const x = findSrc(p.id);
    let renamed = 0;
    if (b.name !== undefined) {
      const name = srcName(b.name);
      if (!name) throw httpErr(400, 'The source name cannot be empty.');
      if (srcList().some((y) => y.id !== x.id && y.name.toLowerCase() === name.toLowerCase())) throw httpErr(409, `${name} is already on the list.`);
      if (name !== x.name) { db.students.filter((st) => st.leadSource === x.name).forEach((st) => { st.leadSource = name; renamed++; }); x.name = name; }
    }
    if (b.detailLabel !== undefined) x.detailLabel = srcLabel(b.detailLabel);
    if (b.active !== undefined) x.active = !!b.active;
    if (b.direction === 'up' || b.direction === 'down') {
      const list = srcList(); const i = list.indexOf(x), j = b.direction === 'up' ? i - 1 : i + 1;
      if (j >= 0 && j < list.length) { [list[i], list[j]] = [list[j], list[i]]; list.forEach((y, k) => { y.sortOrder = k + 1; }); }
    }
    save();
    return { ok: true, message: renamed ? `Renamed. ${renamed} lead${renamed === 1 ? '' : 's'} updated.` : 'Saved.' };
  });
  route('DELETE', '/settings/sources/:id', (b, q, u, p) => {
    requireRole(u, 'admin', 'supervisor');
    const x = findSrc(p.id);
    const used = db.students.filter((st) => st.leadSource === x.name).length;
    if (used) { x.active = false; save(); return { ok: true, hidden: true, message: `${used} lead${used === 1 ? '' : 's'} came from ${x.name}, so it was hidden instead of removed.` }; }
    db.leadSources = db.leadSources.filter((y) => y.id !== x.id); save();
    return { ok: true };
  });
  // Marketing (counting rules shared with the server: js/marketing-core.js)
  const dateOk = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
  function marketingData(q) {
    const leads = db.students.filter((st) => (!dateOk(q.from) || st.createdAt >= `${q.from} 00:00:00`) && (!dateOk(q.to) || st.createdAt <= `${q.to} 23:59:59`))
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
      .map((st) => ({ st, source: st.leadSource, detail: st.leadSourceDetail, enrolled: !!st.enrolled, outcome: st.closedOutcome || null, closed: !!st.closedAt }));
    return { leads, sources: srcList() };
  }
  const leadOut = (l, sources) => {
    const pl = L.marketing.placeOf(l, sources), st = l.st, o = L.OUTCOMES.find((x) => x[0] === st.closedOutcome);
    return { id: st.id, studentCode: st.studentCode, fullName: st.fullName, phone: st.phone, email: st.email, source: pl.key, detail: pl.detail, enrolled: !!st.enrolled,
      closedOutcome: st.closedOutcome || null, closedOutcomeLabel: o ? o[1] : null, phaseName: (phaseById(st.currentPhaseId) || {}).name || null, managerName: userName(st.managerId), createdAt: st.createdAt };
  };
  route('GET', '/reports/marketing', (b, q, u) => { requireRole(u, 'admin', 'supervisor'); const { leads, sources } = marketingData(q); return L.marketing.summarize(leads, sources); });
  route('GET', '/reports/marketing/leads', (b, q, u) => {
    requireRole(u, 'admin', 'supervisor');
    const { leads, sources } = marketingData(q);
    return { leads: leads.filter((l) => L.marketing.matches(l, sources, String(q.source || ''), q.detail || null)).map((l) => leadOut(l, sources)) };
  });
  route('POST', '/settings/countries', (b, q, u) => {
    requireRole(u, 'admin', 'supervisor');
    const raw = String(b.name ?? '');
    if (raw.includes(',')) throw httpErr(400, 'Add one country at a time, without commas.');
    const name = L.countryNice(raw);
    if (!name) throw httpErr(400, 'Enter the country name.');
    if (name.toLowerCase() === 'other') throw httpErr(400, '“Other” is already an option in the lead form. Enter the country name.');
    const existing = allCountries().find((c) => c.toLowerCase() === name.toLowerCase());
    if (existing) throw httpErr(409, `${existing} is already on the list.`);
    db.countries = db.countries || [];
    db.countries.push(name); save();
    return { ok: true, name, message: `${name} added. It now shows in the lead form and the filters.` };
  });

  // Search across the portal (same rules as server/src/routes/search.js): each person only finds what they can see
  route('GET', '/search', (b, q, u) => {
    const text = String(q.q || '').trim().replace(/\s+/g, ' ');
    if (text.length < 2) throw httpErr(400, 'Type at least 2 letters to search.');
    if (text.length > 100) throw httpErr(400, 'Please search with fewer than 100 letters.');
    const needle = text.toLowerCase();
    const has = (v) => v != null && String(Array.isArray(v) ? v.join(', ') : v).toLowerCase().includes(needle);
    const matchOf = (row, fields) => {
      for (const [k, label] of fields) {
        const t = row[k] == null ? '' : String(Array.isArray(row[k]) ? row[k].join(', ') : row[k]);
        const at = t.toLowerCase().indexOf(needle);
        if (at === -1) continue;
        const from = Math.max(0, at - 40), to = Math.min(t.length, at + needle.length + 60);
        return { field: label, snippet: `${from > 0 ? '…' : ''}${t.slice(from, to)}${to < t.length ? '…' : ''}` };
      }
      return { field: null, snippet: null };
    };
    const N = 10;
    const group = (rows, map) => ({ more: rows.length > N, items: rows.slice(0, N).map(map) });
    const mine = visibleStudents(u);
    const mineIds = new Set(mine.map((s) => s.id));
    const SF = [['fullName', 'Name'], ['studentCode', 'Student ID'], ['phone', 'Phone'], ['email', 'Email'], ['city', 'City'], ['countries', 'Countries'],
      ['course', 'Course'], ['intake', 'Intake'], ['leadSource', 'Lead source'], ['leadSourceDetail', 'Source detail'], ['parentName', 'Parent name'], ['parentPhone', 'Parent phone'], ['notes', 'Notes']];
    const students = mine.filter((s) => SF.some(([k]) => has(s[k]))).sort((a, c) => (a.updatedAt < c.updatedAt ? 1 : -1));
    const apps = db.applications.filter((a) => mineIds.has(a.studentId)).map((a) => { const un = uniById(a.universityId) || {}; return { ...a, university: un.name, country: un.country }; })
      .filter((a) => ['university', 'country', 'course', 'intake', 'note'].some((k) => has(a[k])));
    const unis = db.universities.filter((x) => (isStaff(u) || x.active) && (has(x.name) || has(x.country))).sort((a, c) => a.name.localeCompare(c.name));
    const docs = db.documents.filter((d) => mineIds.has(d.studentId) && (has(d.docType) || has(d.originalName) || has(d.reviewComment))).sort((a, c) => c.id - a.id);
    const msgs = db.chat.filter((m) => (isStaff(u) || m.counsellorId === u.id) && has(m.body)).sort((a, c) => c.id - a.id);
    const stu = (id) => db.students.find((s) => s.id === id) || {};
    return {
      q: text,
      students: group(students, (s) => ({ id: s.id, studentCode: s.studentCode, fullName: s.fullName, phone: s.phone, city: s.city,
        phaseName: (phaseById(s.currentPhaseId) || {}).name || null, managerName: userName(s.managerId), inRepository: !!s.closedAt, ...matchOf(s, SF) })),
      applications: group(apps, (a) => ({ id: a.id, studentId: a.studentId, studentName: stu(a.studentId).fullName, studentCode: stu(a.studentId).studentCode,
        university: a.university, country: a.country, status: a.status, course: a.course, intake: a.intake,
        ...matchOf(a, [['university', 'University'], ['country', 'Country'], ['course', 'Course'], ['intake', 'Intake'], ['note', 'Note']]) })),
      universities: group(unis, (x) => ({ id: x.id, name: x.name, country: x.country, active: x.active, applicationCount: db.applications.filter((a) => a.universityId === x.id).length })),
      documents: group(docs, (d) => ({ id: d.id, studentId: d.studentId, studentName: stu(d.studentId).fullName, studentCode: stu(d.studentId).studentCode,
        docType: d.docType, originalName: d.originalName, status: d.status, createdAt: d.createdAt,
        ...matchOf(d, [['docType', 'Type'], ['originalName', 'File name'], ['reviewComment', 'Review comment']]) })),
      messages: group(msgs, (m) => ({ id: m.id, counsellorId: m.counsellorId, counsellorName: userName(m.counsellorId), senderName: userName(m.senderId),
        createdAt: m.createdAt, ...matchOf(m, [['body', 'Message']]) })),
    };
  });
  const demoCountryName = (v) => { const t = L.countryNice(v); return allCountries().find((k) => k.toLowerCase() === t.toLowerCase()) || t; };
  route('GET', '/settings/countries/details', (b, q, u) => {
    requireRole(u, 'admin', 'supervisor');
    return { countries: allCountries().map((name) => ({ id: (db.countries || []).includes(name) ? name : null, name, builtIn: !(db.countries || []).includes(name),
      studentCount: db.students.filter((s) => (s.countries || []).includes(name)).length, universityCount: db.universities.filter((x) => x.country === name).length })) };
  });
  function demoReplaceCountry(from, to, u) {
    let students = 0, universities = 0, kept = 0;
    db.students.forEach((s) => {
      if (!(s.countries || []).includes(from)) return;
      s.countries = [...new Set(s.countries.map((c) => (c === from ? to : c)))]; students++;
      log(s.id, u.id, 'details_changed', `Country renamed: ${from} → ${to}`);
    });
    db.universities.forEach((x) => {
      if (x.country !== from) return;
      if (db.universities.some((y) => y !== x && y.country === to && y.name.toLowerCase() === x.name.toLowerCase())) { kept++; return; }
      x.country = to; universities++;
    });
    return { students, universities, kept };
  }
  route('PATCH', '/settings/countries/:id', (b, q, u, p) => {
    requireRole(u, 'admin', 'supervisor');
    const from = decodeURIComponent(p.id);
    if (!(db.countries || []).includes(from)) throw httpErr(404, 'Only countries added in the portal can be renamed.');
    const to = L.countryNice(b.name);
    if (!to) throw httpErr(400, 'Enter the country name.');
    const existing = allCountries().find((c) => c.toLowerCase() === to.toLowerCase() && c !== from);
    const target = existing || to;
    const r = demoReplaceCountry(from, target, u);
    db.countries = db.countries.filter((c) => c !== from);
    if (!existing) db.countries.push(target);
    save();
    const note = r.kept ? ` ${r.kept} universit${r.kept === 1 ? 'y was' : 'ies were'} already listed under ${target}, so ${r.kept === 1 ? 'it was' : 'they were'} left as ${from}.` : '';
    return { ok: true, merged: !!existing, name: target, message: `${existing ? `Merged into ${target}` : `Renamed to ${target}`}. Updated ${r.students} student${r.students === 1 ? '' : 's'} and ${r.universities} universit${r.universities === 1 ? 'y' : 'ies'}.${note}` };
  });
  route('DELETE', '/settings/countries/:id', (b, q, u, p) => {
    requireRole(u, 'admin', 'supervisor');
    const name = decodeURIComponent(p.id);
    if (!(db.countries || []).includes(name)) throw httpErr(404, 'Only countries added in the portal can be removed.');
    const st = db.students.filter((s) => (s.countries || []).includes(name)).length, un = db.universities.filter((x) => x.country === name).length;
    if (st || un) throw httpErr(409, `${name} is used by ${st} student${st === 1 ? '' : 's'} and ${un} universit${un === 1 ? 'y' : 'ies'}. Rename it to the right country instead; that moves them over.`);
    db.countries = db.countries.filter((c) => c !== name); save();
    return { ok: true };
  });

  route('GET', '/settings/universities', () => ({
    universities: [...db.universities].sort((a, b) => a.country.localeCompare(b.country) || a.name.localeCompare(b.name))
      .map((x) => ({ ...x, applicationCount: db.applications.filter((a) => a.universityId === x.id).length }))
  }));
  route('POST', '/settings/universities', (b, q, u) => {
    requireRole(u, 'admin', 'supervisor');
    const name = L.niceName(b.name);
    const country = demoCountryName(b.country);
    if (!name || !country) throw httpErr(400, 'Enter the university name and country.');
    const existing = db.universities.find((x) => x.name.toLowerCase() === name.toLowerCase() && x.country.toLowerCase() === country.toLowerCase());
    if (existing) throw Object.assign(httpErr(409, 'That university is already on the list.'), { data: { id: existing.id } });
    const un = { id: nextId('universities'), name, country, active: true };
    db.universities.push(un); save();
    return { id: un.id };
  });
  route('PATCH', '/settings/universities/:id', (b, q, u, p) => {
    requireRole(u, 'admin', 'supervisor');
    const un = uniById(Number(p.id));
    if (!un) throw httpErr(404, 'University not found.');
    if (b.name !== undefined) { if (!String(b.name).trim()) throw httpErr(400, 'Name and country cannot be empty.'); un.name = L.niceName(b.name); }
    if (b.country !== undefined) { if (!String(b.country).trim()) throw httpErr(400, 'Name and country cannot be empty.'); un.country = demoCountryName(b.country); }
    if (b.active !== undefined) un.active = !!b.active;
    save();
    return { ok: true };
  });
  route('DELETE', '/settings/universities/:id', (b, q, u, p) => {
    requireRole(u, 'admin', 'supervisor');
    const id = Number(p.id);
    if (db.applications.some((a) => a.universityId === id)) { const un = uniById(id); if (un) un.active = false; save(); return { ok: true, hidden: true, message: 'Students have applied here, so it was hidden instead of deleted.' }; }
    db.universities = db.universities.filter((x) => x.id !== id); save();
    return { ok: true };
  });

  // Students
  route('GET', '/students', (b, q, u) => {
    let list = visibleStudents(u);
    // Active students by default; ?repository=1 lists the Repository (Admin and Manager only)
    if (q.repository === '1') {
      if (!isStaff(u)) throw httpErr(403, 'Only the Admin or a Manager can open the Repository.');
      list = list.filter((s) => s.closedAt);
      if (q.outcome) { if (!L.OUTCOMES.some((o) => o[0] === q.outcome)) throw httpErr(400, 'Unknown outcome.'); list = list.filter((s) => s.closedOutcome === q.outcome); }
    } else list = list.filter((s) => !s.closedAt);
    if (q.q) { const t = q.q.toLowerCase(); list = list.filter((s) => [s.fullName, s.studentCode, s.phone, s.email, s.city].some((v) => String(v || '').toLowerCase().includes(t))); }
    if (q.phase) {
      // Same filter as the server: "12", "12:approved", "12:rejected", "12:waiting", or several joined by commas
      const tokens = String(q.phase).slice(0, 200).split(',').map((t) => /^(\d{1,9})(?::(approved|rejected|waiting))?$/.exec(t.trim()));
      if (tokens.length > 6 || tokens.some((m) => !m)) throw httpErr(400, 'Unknown phase filter.');
      const statusOf = (s) => { const r = db.studentPhases.find((x) => x.studentId === s.id && x.phaseId === s.currentPhaseId); return r ? r.status : 'pending'; };
      const okPart = (st, part) => (part === 'waiting' ? st === 'pending' || st === 'in_review' : st === part);
      list = list.filter((s) => tokens.some((m) => s.currentPhaseId === Number(m[1]) && (!m[2] || okPart(statusOf(s), m[2]))));
    }
    if (q.manager === 'none') list = list.filter((s) => !s.managerId);
    else if (q.manager) list = list.filter((s) => s.managerId === Number(q.manager));
    if (q.country) list = list.filter((s) => (s.countries || []).some((c) => c.toLowerCase() === q.country.toLowerCase()));
    if (q.intake) list = list.filter((s) => s.intake === q.intake);
    if (q.enrolled === 'yes') list = list.filter((s) => s.enrolled);
    else if (q.enrolled === 'no') list = list.filter((s) => !s.enrolled);
    return { students: [...list].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)).map(studentListItem) };
  });
  // Duplicate check (same rule as the server): same phone (last 10 digits) or same email means the same student.
  const phoneKey = (v) => { const d = String(v || '').replace(/\D/g, ''); return d.length > 10 ? d.slice(-10) : d; };
  function checkDuplicate(u, phone, email, exceptId = 0) {
    const pk = phoneKey(phone), em = String(email || '').trim().toLowerCase();
    const d = db.students.find((x) => x.id !== exceptId && ((pk && phoneKey(x.phone) === pk) || (em && String(x.email || '').trim().toLowerCase() === em)));
    if (!d) return;
    const field = pk && phoneKey(d.phone) === pk ? 'phone number' : 'email';
    if (viewAll(u) || (d.managerId === u.id && !d.closedAt)) {
      const where = d.closedAt && viewAll(u) ? ' They are in the Repository; open them and use Restore if they have come back.' : ' Open that student instead of adding a new one.';
      throw Object.assign(httpErr(409, `This ${field} is already used by ${d.fullName} (Student ID ${d.studentCode}).${where}`, 'duplicate'), { data: { studentId: d.id } });
    }
    throw httpErr(409, `This student is already registered (same ${field}). Please check with the Admin or Manager.`, 'duplicate');
  }

  route('POST', '/students', (b, q, u) => {
    requireRole(u, 'admin', 'supervisor'); // only the Admin and Managers add leads
    const f = cleanStudent(b);
    if (!f.firstName || !f.phone) throw httpErr(400, 'First name and phone are required.');
    f.fullName = joinName(f.firstName, f.middleName, f.lastName);
    let managerId;
    if (u.role === 'manager') managerId = u.id;
    else { managerId = validManager(b.managerId); if (managerId === undefined) throw httpErr(400, 'Choose an active counsellor.'); }
    checkDuplicate(u, f.phone, f.email);
    if (f.countries) f.countries = resolveCountries(f.countries, u);
    const first = [...db.phases].filter((x) => x.active).sort((a, c) => a.sortOrder - c.sortOrder)[0];
    const st = { id: nextId('students'), fullName: null, firstName: null, middleName: null, lastName: null, phone: null, email: null, city: null, leadSource: null, countries: [], course: null, intake: null,
      budget: null, parentName: null, parentPhone: null, notes: null, ...f, enrolled: false, managerId, currentPhaseId: first ? first.id : null, createdBy: u.id, createdAt: now(), updatedAt: now() };
    st.studentCode = nextStudentCode(db, st.createdAt);
    db.students.push(st);
    log(st.id, u.id, 'lead_created', `Lead added (${st.leadSource || 'source not set'})`);
    notify({ student: st, actor: u, subject: 'New lead', title: 'New lead assigned',
      lines: [`Phone: ${st.phone}`, `Interested in: ${st.countries.join(', ') || '-'} · ${st.course || '-'} · ${st.intake || '-'}`], important: true });
    save();
    return { student: studentListItem(st) };
  });
  route('GET', '/students/:id', (b, q, u, p) => {
    const s = studentFor(u, p.id);
    const phases = [...db.phases].sort((a, c) => a.sortOrder - c.sortOrder || a.id - c.id)
      .map((ph) => ({ ph, row: db.studentPhases.find((x) => x.studentId === s.id && x.phaseId === ph.id) }))
      .filter(({ ph, row }) => ph.active || row || ph.id === s.currentPhaseId)
      .map(({ ph, row }) => ({ id: ph.id, name: ph.name, active: ph.active, isVisaResult: ph.isVisaResult, status: row ? row.status : 'pending',
        note: row ? row.note : null, updatedAt: row ? row.updatedAt : null, updatedByName: row ? userName(row.updatedBy) : null }));
    const applications = db.applications.filter((a) => a.studentId === s.id).sort((a, c) => (a.createdAt < c.createdAt ? 1 : -1))
      .map((a) => { const un = uniById(a.universityId) || {}; return { ...a, universityName: un.name, country: un.country, updatedByName: userName(a.updatedBy) }; });
    const documents = db.documents.filter((d) => d.studentId === s.id).sort((a, c) => (a.createdAt < c.createdAt ? 1 : -1))
      .map((d) => { const { dataUrl, ...rest } = d; return { ...rest, phaseName: d.phaseId ? (phaseById(d.phaseId) || {}).name : null, uploadedByName: userName(d.uploadedBy), reviewedByName: userName(d.reviewedBy) }; });
    const activity = db.activity.filter((a) => a.studentId === s.id).sort((a, c) => c.id - a.id).slice(0, 200)
      .map((a) => ({ id: a.id, action: a.action, detail: a.detail, userName: userName(a.userId), createdAt: a.createdAt }));
    return { student: studentListItem(s), phases, applications, documents, activity };
  });
  route('PATCH', '/students/:id', (b, q, u, p) => {
    const s = studentFor(u, p.id, { edit: true });
    const f = cleanStudent(b);
    if ('firstName' in f && !f.firstName) throw httpErr(400, 'First name cannot be empty.');
    if (['firstName', 'middleName', 'lastName'].some((k) => k in f)) {
      const cur = L.nameParts(s);
      const first = 'firstName' in f ? f.firstName : cur.first, middle = 'middleName' in f ? f.middleName : (cur.middle || null), last = 'lastName' in f ? f.lastName : (cur.last || null);
      Object.assign(f, { firstName: first, middleName: middle, lastName: last, fullName: joinName(first, middle, last) });
    }
    if ('phone' in f && !f.phone) throw httpErr(400, 'Phone cannot be empty.');
    const newPhone = 'phone' in f && phoneKey(f.phone) !== phoneKey(s.phone) ? f.phone : null;
    const newEmail = 'email' in f && String(f.email || '').toLowerCase() !== String(s.email || '').toLowerCase() ? f.email : null;
    if (newPhone || newEmail) checkDuplicate(u, newPhone, newEmail, s.id);
    if (f.countries) f.countries = resolveCountries(f.countries, u, s.countries || []);
    const LABEL = { fullName: 'name', leadSource: 'lead source', leadSourceDetail: 'lead source detail', parentName: 'parent name', parentPhone: 'parent phone' };
    const short = (v) => { v = Array.isArray(v) ? v.join(', ') : v; return v == null || v === '' ? '-' : String(v).length > 60 ? `${String(v).slice(0, 57)}…` : String(v); };
    const changes = Object.keys(f).filter((k) => !['firstName', 'middleName', 'lastName'].includes(k) && JSON.stringify(s[k] ?? null) !== JSON.stringify(f[k]))
      .map((k) => (k === 'notes' ? 'notes' : `${LABEL[k] || k.replace(/([A-Z])/g, ' $1').toLowerCase()}: ${short(s[k])} → ${short(f[k])}`));
    let reassigned = false;
    if (b.enrolled !== undefined) {
      if (!isStaff(u)) throw httpErr(403, 'Only the Admin or a Manager can change Enrolled.');
      if (typeof b.enrolled !== 'boolean') throw httpErr(400, 'Enrolled must be Yes or No.');
      if (!!s.enrolled !== b.enrolled) { changes.push(`student enrolled: ${s.enrolled ? 'Yes' : 'No'} → ${b.enrolled ? 'Yes' : 'No'}`); f.enrolled = b.enrolled; }
    }
    if (b.managerId !== undefined && isStaff(u)) {
      const m = validManager(b.managerId);
      if (m === undefined) throw httpErr(400, 'Choose an active counsellor.');
      if (m !== s.managerId) { f.managerId = m; reassigned = true; changes.push(`counsellor: ${userName(s.managerId) || 'not assigned'} → ${userName(m) || 'not assigned'}`); }
    }
    Object.assign(s, f);
    if (changes.length) log(s.id, u.id, 'details_updated', `Updated ${changes.join('; ')}`);
    if (reassigned && s.managerId) notify({ student: s, actor: u, subject: 'Student assigned to you', title: 'Student assigned to you',
      lines: [`Current phase: ${(phaseById(s.currentPhaseId) || {}).name || 'none'}`] });
    save();
    return { student: studentListItem(s) };
  });
  // Students are never deleted; a finished journey goes to the Repository
  route('DELETE', '/students/:id', () => { throw httpErr(405, 'Students are never deleted. Use Move to Repository instead.'); });
  route('POST', '/students/:id/close', (b, q, u, p) => {
    requireRole(u, 'admin', 'supervisor');
    const s = studentFor(u, p.id);
    if (s.closedAt) throw httpErr(409, 'This student is already in the Repository.');
    const o = L.OUTCOMES.find((x) => x[0] === String(b.outcome || ''));
    if (!o) throw httpErr(400, 'Choose how the journey ended.');
    const note = String(b.note ?? '').trim().slice(0, 500) || null;
    Object.assign(s, { closedOutcome: o[0], closedNote: note, closedAt: now(), closedBy: u.id, updatedAt: now() });
    log(s.id, u.id, 'student_closed', `Moved to the Repository: ${o[1]}${note ? `. Note: ${note}` : ''}`);
    save();
    return { ok: true };
  });
  route('POST', '/students/:id/restore', (b, q, u, p) => {
    requireRole(u, 'admin', 'supervisor');
    const s = studentFor(u, p.id);
    if (!s.closedAt) throw httpErr(409, 'This student is already active.');
    const o = L.OUTCOMES.find((x) => x[0] === s.closedOutcome);
    Object.assign(s, { closedOutcome: null, closedNote: null, closedAt: null, closedBy: null, updatedAt: now() });
    log(s.id, u.id, 'student_restored', `Restored from the Repository (was: ${o ? o[1] : 'unknown'})`);
    save();
    return { ok: true };
  });

  // Journey
  route('POST', '/students/:id/move', (b, q, u, p) => {
    const s = studentFor(u, p.id, { edit: true });
    const ph = db.phases.find((x) => x.id === Number(b.phaseId) && x.active);
    if (!ph) throw httpErr(400, 'Choose an active phase.');
    if (ph.id === s.currentPhaseId) return { ok: true };
    const from = (phaseById(s.currentPhaseId) || {}).name || 'none';
    s.currentPhaseId = ph.id;
    let row = db.studentPhases.find((x) => x.studentId === s.id && x.phaseId === ph.id);
    if (!row) { row = { studentId: s.id, phaseId: ph.id, status: 'in_review', note: null, updatedBy: u.id, updatedAt: now() }; db.studentPhases.push(row); }
    else if (row.status === 'pending') { row.status = 'in_review'; row.updatedBy = u.id; row.updatedAt = now(); }
    log(s.id, u.id, 'phase_moved', `Moved from ${from} to ${ph.name}`);
    notify({ student: s, actor: u, subject: `Moved to ${ph.name}`, title: 'Phase changed', lines: [`From ${from} to ${ph.name}`] });
    save();
    return { ok: true };
  });
  route('PUT', '/students/:id/phases/:phaseId', (b, q, u, p) => {
    const s = studentFor(u, p.id, { edit: true });
    const ph = phaseById(Number(p.phaseId));
    if (!ph) throw httpErr(404, 'Phase not found.');
    if (!PHASE_STATUSES.includes(b.status)) throw httpErr(400, 'Unknown status.');
    const note = b.note === undefined ? null : clean(b.note);
    let row = db.studentPhases.find((x) => x.studentId === s.id && x.phaseId === ph.id);
    const prevStatus = row ? row.status : 'pending';
    const prevNote = row ? row.note : null;
    if (!row) { row = { studentId: s.id, phaseId: ph.id }; db.studentPhases.push(row); }
    Object.assign(row, { status: b.status, note, updatedBy: u.id, updatedAt: now() });
    if (prevStatus !== b.status || prevNote !== note) {
      const detail = `${ph.name}: ${STATUS_LABEL[prevStatus]} → ${STATUS_LABEL[b.status]}${note ? `: “${note}”` : ''}`;
      log(s.id, u.id, 'phase_status', detail);
      if (prevStatus !== b.status) {
        const important = ph.isVisaResult && (b.status === 'approved' || b.status === 'rejected');
        notify({ student: s, actor: u, subject: important ? `Visa ${b.status === 'approved' ? 'approved' : 'rejected'}` : `${ph.name} ${STATUS_LABEL[b.status].toLowerCase()}`,
          title: important ? 'Visa outcome' : 'Phase status changed', lines: [detail], important });
      }
    }
    save();
    return { ok: true };
  });

  // Applications
  function cleanApp(b) {
    const out = {};
    ['course', 'intake', 'note'].forEach((k) => { if (b[k] !== undefined) out[k] = clean(b[k]); });
    for (const k of ['appliedOn', 'decisionOn']) {
      if (b[k] === undefined) continue;
      const v = String(b[k] || '').trim();
      if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw httpErr(400, 'Dates must be YYYY-MM-DD.');
      out[k] = v || null;
    }
    if (b.status !== undefined) { if (!APP_STATUSES.includes(b.status)) throw httpErr(400, 'Unknown application status.'); out.status = b.status; }
    return out;
  }
  // A university in a new country adds that country to the student (same as the server)
  const addAppCountry = (s, country) => {
    const c = String(country || '').trim();
    if (!c || (s.countries || []).some((x) => x.toLowerCase() === c.toLowerCase())) return false;
    s.countries = [...(s.countries || []), c];
    return true;
  };
  route('POST', '/students/:id/applications', (b, q, u, p) => {
    const s = studentFor(u, p.id, { edit: true });
    const un = db.universities.find((x) => x.id === Number(b.universityId) && x.active);
    if (!un) throw httpErr(400, 'Choose a university from the list.');
    const f = cleanApp({ status: 'applied', ...b });
    const a = { id: nextId('applications'), studentId: s.id, universityId: un.id, course: null, intake: null, status: 'applied', appliedOn: null, decisionOn: null, note: null,
      ...f, updatedBy: u.id, createdAt: now(), updatedAt: now() };
    db.applications.push(a);
    const added = addAppCountry(s, un.country);
    const detail = `Application added: ${un.name} (${un.country}), ${STATUS_LABEL[a.status]}${added ? `. ${un.country} added to countries` : ''}`;
    log(s.id, u.id, 'application_added', detail);
    notify({ student: s, actor: u, subject: `Application: ${un.name}`, title: 'Application added', lines: [detail], important: a.status !== 'applied' });
    save();
    return { id: a.id };
  });
  const findApp = (id) => { const a = db.applications.find((x) => x.id === Number(id)); if (!a) throw httpErr(404, 'Application not found.'); return a; };
  route('PATCH', '/students/applications/:appId', (b, q, u, p) => {
    const a = findApp(p.appId);
    const s = studentFor(u, a.studentId, { edit: true });
    const f = cleanApp(b);
    const un = uniById(a.universityId);
    if (b.universityId !== undefined && Number(b.universityId) !== a.universityId) {
      const nu = db.universities.find((x) => x.id === Number(b.universityId) && x.active);
      if (!nu) throw httpErr(400, 'Choose a university from the list.');
      f.universityId = nu.id;
      if (addAppCountry(s, nu.country)) log(s.id, u.id, 'student_updated', `${nu.country} added to countries (new application university)`);
    }
    if (!Object.keys(f).length) return { ok: true };
    const prev = a.status;
    Object.assign(a, f, { updatedBy: u.id, updatedAt: now() });
    if (f.status && f.status !== prev) {
      const detail = `${un.name}: ${STATUS_LABEL[prev]} → ${STATUS_LABEL[f.status]}`;
      log(s.id, u.id, 'application_status', detail);
      notify({ student: s, actor: u, subject: `${STATUS_LABEL[f.status]} by ${un.name}`, title: 'University decision', lines: [detail], important: f.status !== 'applied' });
    } else log(s.id, u.id, 'application_updated', `Updated application: ${un.name}`);
    save();
    return { ok: true };
  });
  route('DELETE', '/students/applications/:appId', (b, q, u, p) => {
    requireRole(u, 'admin');
    const a = findApp(p.appId);
    studentFor(u, a.studentId);
    db.applications = db.applications.filter((x) => x.id !== a.id);
    log(a.studentId, u.id, 'application_deleted', `Deleted application: ${(uniById(a.universityId) || {}).name}`);
    save();
    return { ok: true };
  });

  // Documents
  route('POST', '/students/:id/documents', async (b, q, u, p) => {
    const s = studentFor(u, p.id, { edit: true });
    const file = b.file;
    if (!file || !file.name) throw httpErr(400, 'Choose a file to upload.');
    if (!ALLOWED.includes(file.type)) throw httpErr(400, 'Only PDF, JPG, PNG, WEBP, DOC and DOCX files can be uploaded.');
    if (file.size > MAX_UPLOAD) throw httpErr(400, 'File is larger than 10 MB.');
    const docType = String(b.docType || '').trim();
    if (!docType) throw httpErr(400, 'Choose the document type.');
    let dataUrl = null;
    if (file.size <= MAX_STORED_FILE) {
      dataUrl = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
    }
    const phaseId = b.phaseId && phaseById(Number(b.phaseId)) ? Number(b.phaseId) : null;
    const d = { id: nextId('documents'), studentId: s.id, phaseId, docType, originalName: file.name.slice(0, 250), mime: file.type, sizeBytes: file.size,
      status: 'pending', reviewComment: null, uploadedBy: u.id, reviewedBy: null, createdAt: now(), reviewedAt: null, dataUrl };
    db.documents.push(d);
    const detail = `Uploaded ${docType}: ${file.name}`;
    log(s.id, u.id, 'document_uploaded', detail);
    notify({ student: s, actor: u, subject: `${docType} uploaded`, title: 'Document waiting for review', lines: [detail] });
    try { save(); } catch (e) { d.dataUrl = null; save(); }
    return { id: d.id, storedFile: !!d.dataUrl };
  });
  const findDoc = (id) => { const d = db.documents.find((x) => x.id === Number(id)); if (!d) throw httpErr(404, 'Document not found.'); return d; };
  route('PATCH', '/documents/:docId/review', (b, q, u, p) => {
    const d = findDoc(p.docId);
    const s = studentFor(u, d.studentId, { edit: true });
    if (!['approved', 'rejected', 'pending'].includes(b.status)) throw httpErr(400, 'Unknown status.');
    const comment = clean(b.comment);
    if (b.status === 'rejected' && !comment) throw httpErr(400, 'Add a comment saying why it was rejected.');
    Object.assign(d, { status: b.status, reviewComment: comment, reviewedBy: u.id, reviewedAt: now() });
    const label = { approved: 'Approved', rejected: 'Rejected', pending: 'Back to pending' }[b.status];
    const detail = `${d.docType} (${d.originalName}): ${label}${comment ? `: “${comment}”` : ''}`;
    log(s.id, u.id, 'document_reviewed', detail);
    notify({ student: s, actor: u, subject: `${d.docType} ${label.toLowerCase()}`, title: 'Document reviewed', lines: [detail] });
    save();
    return { ok: true };
  });
  route('DELETE', '/documents/:docId', (b, q, u, p) => {
    requireRole(u, 'admin');
    const d = findDoc(p.docId);
    studentFor(u, d.studentId);
    db.documents = db.documents.filter((x) => x.id !== d.id);
    log(d.studentId, u.id, 'document_deleted', `Deleted ${d.docType}: ${d.originalName}`);
    save();
    return { ok: true };
  });

  // Reports
  function summary(u) {
    const everyone = visibleStudents(u);
    const students = everyone.filter((s) => !s.closedAt); // pipeline and totals: active only
    const ids = new Set(students.map((s) => s.id));
    const allIds = new Set(everyone.map((s) => s.id));
    const byPhase = [...db.phases].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
      .map((p) => {
        const here = students.filter((s) => s.currentPhaseId === p.id);
        const st = (s) => (db.studentPhases.find((x) => x.studentId === s.id && x.phaseId === p.id) || {}).status;
        const approved = here.filter((s) => st(s) === 'approved').length, rejected = here.filter((s) => st(s) === 'rejected').length;
        return { id: p.id, name: p.name, active: p.active, color: p.color, isVisaResult: p.isVisaResult, students: here.length, approved, rejected, waiting: here.length - approved - rejected };
      });
    const managers = db.users.filter((x) => x.role === 'manager' && x.active && (u.role !== 'manager' || x.id === u.id)).sort((a, b) => a.name.localeCompare(b.name));
    const byManager = managers.map((m) => {
      const mine = db.students.filter((s) => s.managerId === m.id && !s.closedAt).map((s) => s.id);
      const apps = db.applications.filter((a) => mine.includes(a.studentId));
      return { id: m.id, name: m.name, students: mine.length,
        pendingDocs: db.documents.filter((d) => mine.includes(d.studentId) && d.status === 'pending').length,
        awaitingDecision: apps.filter((a) => a.status === 'applied').length, accepted: apps.filter((a) => a.status === 'accepted').length };
    });
    const apps = db.applications.filter((a) => allIds.has(a.studentId));
    const tally = (keyFn, extra) => {
      const map = new Map();
      apps.forEach((a) => {
        const un = uniById(a.universityId) || { name: '?', country: '?' };
        const k = keyFn(un);
        if (!map.has(k)) map.set(k, { ...extra(un), applied: 0, accepted: 0, rejected: 0, waitlisted: 0, total: 0 });
        const t = map.get(k); t[a.status]++; t.total++;
      });
      return [...map.values()].map((t) => ({ ...t, acceptanceRate: t.accepted + t.rejected ? Math.round((t.accepted / (t.accepted + t.rejected)) * 100) : null }))
        .sort((a, b) => b.total - a.total);
    };
    const visaPhase = db.phases.find((p) => p.isVisaResult);
    const visa = { approved: 0, rejected: 0, pending: 0, in_review: 0 };
    if (visaPhase) db.studentPhases.filter((x) => x.phaseId === visaPhase.id && allIds.has(x.studentId)).forEach((x) => { visa[x.status]++; });
    visa.approvalRate = visa.approved + visa.rejected ? Math.round((visa.approved / (visa.approved + visa.rejected)) * 100) : null;
    const cutoff = (() => { const d = new Date(Date.now() + 5.5 * 3600 * 1000 - 30 * 86400000); return d.toISOString().slice(0, 19).replace('T', ' '); })();
    const sources = {};
    students.forEach((s) => { const k = s.leadSource || 'Not set'; sources[k] = (sources[k] || 0) + 1; });
    return {
      totals: { students: students.length, new30d: students.filter((s) => s.createdAt >= cutoff).length,
        pendingDocs: db.documents.filter((d) => ids.has(d.studentId) && d.status === 'pending').length },
      byPhase, byManager, unassigned: u.role === 'manager' ? 0 : db.students.filter((s) => !s.managerId && !s.closedAt).length,
      byCountry: tally((un) => un.country, (un) => ({ name: un.country })),
      byUniversity: tally((un) => `${un.name}||${un.country}`, (un) => ({ name: un.name, country: un.country })),
      visa,
      leadSources: Object.entries(sources).map(([source, n]) => ({ source, students: n })).sort((a, b) => b.students - a.students),
      outcomes: L.OUTCOMES.map(([key, label, group]) => ({ key, label, group, students: everyone.filter((s) => s.closedOutcome === key).length }))
    };
  }
  route('GET', '/reports/summary', (b, q, u) => { requireRole(u, 'admin', 'supervisor'); return summary(u); });
  // Activity: recent changes for everyone (their own students), full logs for Admin
  route('GET', '/activity/recent', (b, q, u) => {
    const ids = new Set(visibleStudents(u).map((s) => s.id));
    const limit = Math.min(Number(q.limit) || 20, 100);
    return { activity: db.activity.filter((a) => ids.has(a.studentId)).sort((a, b) => b.id - a.id).slice(0, limit)
      .map((a) => ({ ...a, userName: userName(a.userId), studentName: (db.students.find((s) => s.id === a.studentId) || {}).fullName })) };
  });
  // Admins see everyone's sign-ins and changes; Managers see only the Counsellors'.
  const seesLogOf = (u, userId) => u.role === 'admin' || userRole(userId) === 'manager';
  const inRange = (row, q) => (!q.userId || row.userId === Number(q.userId))
    && (!/^\d{4}-\d{2}-\d{2}$/.test(q.from || '') || row.createdAt >= `${q.from} 00:00:00`)
    && (!/^\d{4}-\d{2}-\d{2}$/.test(q.to || '') || row.createdAt <= `${q.to} 23:59:59`);
  const userRole = (id) => (db.users.find((x) => x.id === id) || {}).role || null;
  route('GET', '/activity/log', (b, q, u) => {
    requireRole(u, 'admin', 'supervisor');
    const term = String(q.q || '').toLowerCase();
    const studentName = (id) => (db.students.find((s) => s.id === id) || {}).fullName || null;
    const list = db.activity.filter((a) => seesLogOf(u, a.userId) && inRange(a, q) && (!term || String(a.detail || '').toLowerCase().includes(term)
      || String(studentName(a.studentId) || '').toLowerCase().includes(term))).sort((a, b) => b.id - a.id);
    const limit = Math.min(Number(q.limit) || 50, 200), offset = Math.max(Number(q.offset) || 0, 0);
    return { total: list.length, items: list.slice(offset, offset + limit).map((a) => ({ id: a.id, studentId: a.studentId, studentName: studentName(a.studentId),
      action: a.action, detail: a.detail, userId: a.userId, userName: userName(a.userId), userRole: userRole(a.userId), createdAt: a.createdAt })) };
  });
  route('GET', '/activity/logins', (b, q, u) => {
    requireRole(u, 'admin', 'supervisor');
    const list = (db.logins || []).filter((l) => seesLogOf(u, l.userId) && inRange(l, q) && (!['login', 'logout', 'failed'].includes(q.event) || l.event === q.event)).sort((a, b) => b.id - a.id);
    const limit = Math.min(Number(q.limit) || 50, 200), offset = Math.max(Number(q.offset) || 0, 0);
    return { total: list.length, items: list.slice(offset, offset + limit).map((l) => ({ ...l, userName: userName(l.userId), userRole: userRole(l.userId) })) };
  });
  route('GET', '/activity/counsellors', (b, q, u) => {
    requireRole(u, 'admin', 'supervisor');
    const today = L.todayIST();
    const people = (role) => db.users.filter((x) => x.role === role)
      .map((x) => {
        const acts = db.activity.filter((a) => a.userId === x.id);
        return { id: x.id, name: x.name, email: x.email, active: x.active, lastLoginAt: x.lastLoginAt,
          students: db.students.filter((s) => s.managerId === x.id && !s.closedAt).length,
          loginsToday: (db.logins || []).filter((l) => l.userId === x.id && l.event === 'login' && l.createdAt.startsWith(today)).length,
          actionsToday: acts.filter((a) => a.createdAt.startsWith(today)).length,
          lastActionAt: acts.map((a) => a.createdAt).sort().pop() || null };
      })
      .sort((a, c) => (c.active - a.active) || String(c.lastLoginAt || '').localeCompare(String(a.lastLoginAt || '')) || a.name.localeCompare(c.name));
    const out = { counsellors: people('manager') };
    if (u.role === 'admin') out.managers = people('supervisor');
    return out;
  });
  route('POST', '/students/assign', (b, q, u) => {
    requireRole(u, 'admin', 'supervisor');
    const ids = [...new Set((Array.isArray(b.studentIds) ? b.studentIds : []).map(Number).filter(Boolean))];
    if (!ids.length) throw httpErr(400, 'Choose at least one student.');
    const managerId = validManager(b.managerId);
    if (managerId === undefined) throw httpErr(400, 'Choose an active counsellor.');
    const c = db.users.find((x) => x.id === managerId);
    const changed = db.students.filter((s) => ids.includes(s.id) && s.managerId !== managerId);
    changed.forEach((s) => { s.managerId = managerId; log(s.id, u.id, 'details_updated', c ? `Assigned to ${c.name}` : 'Counsellor removed (not assigned)'); });
    if (c && changed.length && c.id !== u.id) {
      db.outbox.unshift({ id: nextId('outbox'), to: [c.email], subject: `[Lehar] ${changed.length} student${changed.length === 1 ? '' : 's'} assigned to you`,
        title: 'Students assigned to you', lines: [...changed.map((s) => s.fullName), `By ${u.name}`], createdAt: now() });
    }
    save();
    return { ok: true, updated: changed.length };
  });
  // Chat: one conversation per counsellor (identified by the counsellor's id) with the Admin team
  const chatThread = (u, cid) => {
    cid = Number(cid);
    if (u.role === 'manager' && cid !== u.id) throw httpErr(404, 'Conversation not found.');
    const c = db.users.find((x) => x.id === cid && x.role === 'manager');
    if (!c) throw httpErr(404, 'Conversation not found.');
    return c;
  };
  const readOf = (userId, cid) => (db.chatReads || {})[`${userId}:${cid}`] || 0;
  const setRead = (userId, cid, id) => { db.chatReads = db.chatReads || {}; const k = `${userId}:${cid}`; db.chatReads[k] = Math.max(db.chatReads[k] || 0, id); };
  const unreadIn = (u, cid) => (db.chat || []).filter((m) => m.counsellorId === cid && m.id > readOf(u.id, cid)
    && (isStaff(u) ? m.senderId === cid : m.senderId !== u.id)).length;
  const chatMsg = (m) => { const s2 = db.users.find((x) => x.id === m.senderId); return { ...m, senderName: s2 ? s2.name : 'Former user', senderRole: s2 ? s2.role : null }; };
  route('GET', '/chat/unread', (b, q, u) => {
    const cids = isStaff(u) ? db.users.filter((x) => x.role === 'manager').map((x) => x.id) : [u.id];
    return { total: cids.reduce((n, cid) => n + unreadIn(u, cid), 0) };
  });
  route('GET', '/chat/threads', (b, q, u) => {
    requireRole(u, 'admin', 'supervisor');
    const threads = db.users.filter((x) => x.role === 'manager').map((c) => {
      const msgs = (db.chat || []).filter((m) => m.counsellorId === c.id);
      const last = msgs[msgs.length - 1];
      return { counsellorId: c.id, name: c.name, email: c.email, active: c.active, unread: unreadIn(u, c.id),
        lastMessage: last ? { body: last.body.slice(0, 140), senderId: last.senderId, senderName: userName(last.senderId), createdAt: last.createdAt } : null };
    }).filter((t) => t.active || t.lastMessage)
      .sort((a, c) => String(c.lastMessage ? c.lastMessage.createdAt : '').localeCompare(String(a.lastMessage ? a.lastMessage.createdAt : '')) || a.name.localeCompare(c.name));
    return { threads };
  });
  route('GET', '/chat/threads/:cid/messages', (b, q, u, p) => {
    const c = chatThread(u, p.cid);
    const all = (db.chat || []).filter((m) => m.counsellorId === c.id);
    const limit = Math.min(Number(q.limit) || 60, 200);
    let rows;
    if (Number(q.after)) rows = all.filter((m) => m.id > Number(q.after)).slice(0, limit);
    else { const pool = Number(q.before) ? all.filter((m) => m.id < Number(q.before)) : all; rows = pool.slice(-limit); }
    const otherReadId = isStaff(u) ? readOf(c.id, c.id)
      : Math.max(0, ...db.users.filter((x) => isStaff(x)).map((a) => readOf(a.id, c.id)));
    return { counsellor: { id: c.id, name: c.name, email: c.email, active: c.active }, messages: rows.map(chatMsg), otherReadId,
      hasOlder: !Number(q.after) && rows.length > 0 && all.some((m) => m.id < rows[0].id) };
  });
  route('POST', '/chat/threads/:cid/messages', (b, q, u, p) => {
    const c = chatThread(u, p.cid);
    const body = String(b.body || '').replace(/\r\n/g, '\n').trim();
    if (!body) throw httpErr(400, 'Type a message first.');
    if (body.length > 2000) throw httpErr(400, 'Messages can be up to 2000 characters.');
    if (!c.active) throw httpErr(400, 'This counsellor account is deactivated.');
    db.chat = db.chat || [];
    const m = { id: nextId('chat'), counsellorId: c.id, senderId: u.id, body, createdAt: now() };
    db.chat.push(m);
    setRead(u.id, c.id, m.id);
    save();
    return { message: chatMsg(m) };
  });
  route('POST', '/chat/threads/:cid/read', (b, q, u, p) => {
    const c = chatThread(u, p.cid);
    if (Number(b.lastId) > 0) { setRead(u.id, c.id, Number(b.lastId)); save(); }
    return { ok: true };
  });
  route('GET', '/demo/outbox', (b, q, u) => { requireRole(u, 'admin', 'supervisor'); return { emails: db.outbox }; });

  /* ---------- Dispatcher ---------- */
  async function request(method, fullPath, body) {
    if (!db) load();
    else { try { const fresh = JSON.parse(localStorage.getItem(KEY)); if (fresh && fresh.v === DATA_VERSION) db = fresh; } catch (e) { /* keep memory copy */ } }
    const [path, qs] = fullPath.split('?');
    const q = Object.fromEntries(new URLSearchParams(qs || ''));
    for (const r of routes) {
      if (r.method !== method) continue;
      const m = path.match(r.re);
      if (!m) continue;
      const params = {};
      r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
      await new Promise((res) => setTimeout(res, 60));
      let user = null;
      if (r.auth) {
        user = sessionUser();
        if (!user) { const e = httpErr(401, 'Please sign in.'); if (L.onAuthError) L.onAuthError(e); throw e; }
        if (user.mustChange) { const e = httpErr(403, 'Please set a new password first.', 'MUST_CHANGE_PASSWORD'); if (L.onAuthError) L.onAuthError(e); throw e; }
      }
      const result = await r.fn(body || {}, q, user, params);
      return JSON.parse(JSON.stringify(result));
    }
    throw httpErr(404, 'Not found.');
  }

  /* ---------- Sample PDF for seeded documents (they have no real file) ---------- */
  function samplePdf(doc, student) {
    const lines = ['Lehar demo document', '', `Type: ${doc.docType}`, `Student: ${student ? student.fullName : ''}`, `File: ${doc.originalName}`, '',
      'This is placeholder sample data in the Lehar demo.', 'Files you upload yourself open as the real file.'];
    const text = lines.map((l, i) => `BT /F1 ${i === 0 ? 20 : 12} Tf 72 ${740 - i * 22} Td (${l.replace(/[()\\]/g, '\\$&').replace(/[^\x20-\x7E]/g, '-')}) Tj ET`).join('\n');
    const objs = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
      `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
    ];
    let out = '%PDF-1.4\n';
    const offsets = [];
    objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
    out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    return new Blob([out], { type: 'application/pdf' });
  }
  function dataUrlToBlob(dataUrl) {
    const [head, b64] = dataUrl.split(',');
    const mime = head.match(/data:([^;]+)/)[1];
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  L.apiDemo = {
    mode: 'demo',
    get: (p) => request('GET', p),
    post: (p, b) => request('POST', p, b ?? {}),
    put: (p, b) => request('PUT', p, b ?? {}),
    patch: (p, b) => request('PATCH', p, b ?? {}),
    del: (p) => request('DELETE', p),
    upload: (p, formData) => request('POST', p, Object.fromEntries(formData.entries())),
    openDocument(id, { download = false } = {}) {
      if (!db) load();
      const u = sessionUser();
      const d = db.documents.find((x) => x.id === Number(id));
      if (!u || !d) return L.toast('Document not found.', 'err');
      try { studentFor(u, d.studentId); } catch (e) { return L.toast(e.message, 'err'); }
      const blob = d.dataUrl ? dataUrlToBlob(d.dataUrl) : (d.mime === 'application/pdf' ? samplePdf(d, db.students.find((s) => s.id === d.studentId)) : null);
      if (!blob) return L.toast('This demo file was too large to keep in the browser, so only its details were saved.', 'err');
      const url = URL.createObjectURL(blob);
      if (download) {
        const a = document.createElement('a'); a.href = url; a.download = d.originalName; document.body.appendChild(a); a.click(); a.remove();
      } else window.open(url, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    },
    exportMarketing(period = {}) {
      if (!db) load();
      const u = sessionUser();
      if (!u || !isStaff(u)) return L.toast('You do not have access to export.', 'err');
      const { leads, sources } = marketingData(period);
      const sum = L.marketing.summarize(leads, sources);
      const res = (x) => [x.leads, x.active, x.enrolled, x.joined, x.lost, x.deferred, x.wrong];
      const resCols = [{ header: 'Leads', width: 8 }, { header: 'Active', width: 8 }, { header: 'Enrolled', width: 9 }, { header: 'Admitted and joined', width: 18 },
        { header: 'Lost', width: 7 }, { header: 'Deferred', width: 9 }, { header: 'Wrong entries', width: 13 }];
      const span = dateOk(period.from) || dateOk(period.to) ? `${period.from || 'start'}-to-${period.to || 'today'}` : 'all-time';
      const details = [];
      sum.sources.forEach((r) => r.details.forEach((d) => details.push([r.name, d.detail, ...res(d)])));
      L.xlsx.download(`lehar-marketing-${span}.xlsx`, [
        { name: 'Sources', columns: [{ header: 'Source', width: 20 }, ...resCols, { header: 'Conversion %', width: 13 }],
          rows: [...sum.sources.map((r) => [r.name, ...res(r), r.conversion ?? '']), ['Total', ...res(sum.total), sum.total.conversion ?? '']] },
        { name: 'Source details', columns: [{ header: 'Source', width: 18 }, { header: 'Detail', width: 30 }, ...resCols], rows: details },
        { name: 'Leads', columns: [{ header: 'Student ID', width: 12 }, { header: 'Name', width: 24 }, { header: 'Phone', width: 15 }, { header: 'Source', width: 16 },
          { header: 'Detail', width: 24 }, { header: 'Added on', width: 18 }, { header: 'Current phase', width: 18 }, { header: 'Counsellor', width: 18 }, { header: 'Enrolled', width: 10 }, { header: 'Outcome', width: 24 }],
          rows: leads.map((l) => { const a = leadOut(l, sources); return [a.studentCode, a.fullName, a.phone, a.source, a.detail, a.createdAt, a.phaseName, a.managerName, a.enrolled ? 'Yes' : 'No', a.closedOutcomeLabel]; }) }
      ]);
    },
    exportExcel(period = {}) {
      if (!db) load();
      const inPeriod = (t) => (!period.from || t >= `${period.from} 00:00:00`) && (!period.to || t <= `${period.to} 23:59:59`);
      const u = sessionUser();
      if (!u || !isStaff(u)) return L.toast('You do not have access to export.', 'err');
      const sum = summary(u);
      const ph = (id) => (phaseById(id) || {}).name || '';
      L.xlsx.download(`lehar-export-${L.todayIST()}-${period.name || 'all-time'}.xlsx`, [
        { name: 'Students', columns: [{ header: 'Student ID', width: 12 }, { header: 'Name', width: 24 }, { header: 'Phone', width: 15 }, { header: 'Email', width: 28 },
          { header: 'City', width: 14 }, { header: 'Lead source', width: 14 }, { header: 'Source detail', width: 20 }, { header: 'Countries', width: 22 }, { header: 'Course', width: 26 },
          { header: 'Intake', width: 12 }, { header: 'Budget', width: 14 }, { header: 'Parent', width: 18 }, { header: 'Parent phone', width: 15 },
          { header: 'Counsellor', width: 18 }, { header: 'Current phase', width: 18 }, { header: 'Enrolled', width: 10 }, { header: 'Applications', width: 12 }, { header: 'Accepted', width: 10 }, { header: 'Added on', width: 18 },
          { header: 'Status', width: 12 }, { header: 'Outcome', width: 24 }, { header: 'Closed on', width: 18 }, { header: 'Closing note', width: 36 }],
          rows: [...db.students].sort((a, b) => String(a.studentCode).localeCompare(String(b.studentCode))).map((s) => { const it = studentListItem(s); return [s.studentCode, s.fullName, s.phone, s.email, s.city, s.leadSource, s.leadSourceDetail,
            (s.countries || []).join(', '), s.course, s.intake, s.budget, s.parentName, s.parentPhone, it.managerName, ph(s.currentPhaseId), s.enrolled ? 'Yes' : 'No', it.applicationCount, it.acceptedCount, s.createdAt,
            s.closedAt ? 'Repository' : 'Active', it.closedOutcomeLabel, s.closedAt, s.closedNote]; }) },
        { name: 'Applications', columns: [{ header: 'Student ID', width: 12 }, { header: 'Student', width: 24 }, { header: 'University', width: 34 }, { header: 'Country', width: 14 }, { header: 'Course', width: 26 },
          { header: 'Intake', width: 12 }, { header: 'Status', width: 12 }, { header: 'Applied on', width: 12 }, { header: 'Decision on', width: 12 }, { header: 'Note', width: 30 }],
          rows: db.applications.map((a) => { const s = db.students.find((x) => x.id === a.studentId) || {}; const un = uniById(a.universityId) || {};
            return [s.studentCode, s.fullName, un.name, un.country, a.course, a.intake, STATUS_LABEL[a.status], a.appliedOn, a.decisionOn, a.note]; })
            .sort((a, b) => String(a[1]).localeCompare(String(b[1]))) },
        { name: 'Pipeline', columns: [{ header: 'Phase', width: 24 }, { header: 'Students', width: 12 }], rows: L.stages(sum.byPhase.filter((p) => p.active || p.students)).map((r) => [r.label, L.stageValue(r, sum.byPhase)]) },
        { name: 'Counsellors', columns: [{ header: 'Counsellor', width: 22 }, { header: 'Students', width: 10 }, { header: 'Documents to review', width: 20 },
          { header: 'Awaiting university decision', width: 28 }, { header: 'Offers accepted', width: 16 }],
          rows: sum.byManager.map((m) => [m.name, m.students, m.pendingDocs, m.awaitingDecision, m.accepted]) },
        { name: 'Results by university', columns: [{ header: 'University', width: 34 }, { header: 'Country', width: 14 }, { header: 'Applications', width: 13 },
          { header: 'Accepted', width: 10 }, { header: 'Rejected', width: 10 }, { header: 'Waitlisted', width: 11 }, { header: 'Waiting for decision', width: 20 }, { header: 'Acceptance rate %', width: 17 }],
          rows: sum.byUniversity.map((x) => [x.name, x.country, x.total, x.accepted, x.rejected, x.waitlisted, x.applied, x.acceptanceRate ?? '']) },
        { name: 'Sign-ins', columns: [{ header: 'When (IST)', width: 20 }, { header: 'Person', width: 22 }, { header: 'Email used', width: 28 },
          { header: 'Event', width: 16 }, { header: 'IP address', width: 18 }, { header: 'Browser / device', width: 60 }],
          rows: (db.logins || []).filter((l) => seesLogOf(u, l.userId) && inPeriod(l.createdAt)).sort((a, b) => b.id - a.id)
            .map((l) => [l.createdAt, userName(l.userId) || '', l.email, { login: 'Signed in', logout: 'Signed out', failed: 'Failed sign-in' }[l.event], l.ip, l.userAgent]) },
        { name: 'Activity log', columns: [{ header: 'When (IST)', width: 20 }, { header: 'Person', width: 22 }, { header: 'Student', width: 24 }, { header: 'What happened', width: 80 }],
          rows: db.activity.filter((a) => seesLogOf(u, a.userId) && inPeriod(a.createdAt)).sort((a, b) => b.id - a.id)
            .map((a) => [a.createdAt, userName(a.userId) || '', (db.students.find((s) => s.id === a.studentId) || {}).fullName || '', a.detail]) }
      ]);
    },
    reset() { localStorage.removeItem(KEY); sessionStorage.removeItem(SESSION_KEY); db = null; load(); },
    accounts: () => [
      { label: 'Admin', email: 'admin@icsoln.com', password: 'Admin123', note: '' },
      { label: 'Manager', email: 'manager@icsoln.com', password: 'Manager123', note: '' },
      { label: 'Counsellor', email: 'counsellor@icsoln.com', password: 'Counsellor123', note: '' }
    ]
  };
})();
