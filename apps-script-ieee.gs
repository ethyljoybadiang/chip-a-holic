// ===== Chip-A-Holic backend: registration + staff check-in + slot confirmation =====
// STANDALONE version for your IEEE Google account (script.google.com → New project).
// Your IEEE account must have EDITOR access to the Chip-A-Holic Sheet.

const SPREADSHEET_ID = '1IXC2lQshvTbot74ZjMtKmFczZNEhkj6-jYAf11w-swA'; // Chip-A-Holic: VLSI Workshop
const STAFF_PIN = 'CHANGE-ME';   // <-- set your own PIN and share it only with organizers
const REGISTRATION_OPEN = true;  // false = reject new online registrations (staff walk-ins still work)
// Slot confirmation (confirm.html). Selected people confirm by email before this time.
const CONFIRM_DEADLINE = new Date('2026-12-07T23:59:59+08:00'); // today, 11:59 PM PH time
const SELECTED_TABS = [   // where "selected" people are listed: tab, status column, value meaning selected
  { tab: 'Non-TIP Selected', statusCol: 'Status',           selected: 'Selected' },
  { tab: 'TIP',              statusCol: 'Status (Acc/Rej)', selected: 'Accept' }
];

const HEADERS = ['submittedAt','chipId','track','name','email','mobile','org','role','program',
                 'ieee','level','laptop','diet','privacy','release',
                 'checkedInAt','releaseSigned','checkedInBy','confirmedAt'];
const C = Object.fromEntries(HEADERS.map((h, i) => [h, i]));

function doPost(e) {
  const d = JSON.parse((e.postData && e.postData.contents) || '{}');
  if (!d.action) return register_(d);                         // public registration
  if (d.action === 'confirm') return out_(confirm_(d));       // public slot confirmation
  if (String(d.pin) !== STAFF_PIN) return out_({ ok: false, error: 'Wrong PIN' });
  switch (d.action) {
    case 'stats':   return out_(stats_());
    case 'search':  return out_(search_(d.q));
    case 'checkin': return out_(checkin_(d));
    case 'walkin':  return out_(walkin_(d));
  }
  return out_({ ok: false, error: 'Unknown action' });
}

function register_(d) {
  if (!REGISTRATION_OPEN) return out_({ ok: false, error: 'Registration closed' });
  withLock_(() => sheet_().appendRow(HEADERS.map(h => d[h] || '')));
  return out_({ ok: true });
}

function stats_() {
  const rows = rows_();
  const onsite = rows.filter(r => String(r.track).includes('Onsite'));
  return { ok: true,
    registered: rows.length,
    onsite: onsite.length,
    online: rows.length - onsite.length,
    checkedIn: rows.filter(r => r.checkedInAt).length,
    releaseSigned: rows.filter(r => r.releaseSigned === 'Yes').length };
}

function search_(q) {
  q = String(q || '').toLowerCase().trim();
  if (q.length < 2) return { ok: true, results: [] };
  const results = rows_().filter(r =>
    [r.name, r.chipId, r.email, r.org].some(v => String(v).toLowerCase().includes(q))
  ).slice(0, 20).map(pick_);
  return { ok: true, results };
}

function checkin_(d) {
  return withLock_(() => {
    const sh = sheet_(), rows = rows_(sh);
    const r = rows.find(x => x.chipId === d.chipId);
    if (!r) return { ok: false, error: 'Chip ID not found' };
    if (d.undo) {
      sh.getRange(r._row, C.checkedInAt + 1, 1, 3).setValues([['', '', '']]);
      r.checkedInAt = ''; r.releaseSigned = ''; r.checkedInBy = '';
    } else {
      if (r.checkedInAt) return { ok: true, already: true, record: pick_(r) };
      const now = new Date();
      sh.getRange(r._row, C.checkedInAt + 1, 1, 3)
        .setValues([[now, d.release ? 'Yes' : 'No', d.by || '']]);
      r.checkedInAt = now; r.releaseSigned = d.release ? 'Yes' : 'No'; r.checkedInBy = d.by || '';
    }
    return { ok: true, record: pick_(r) };
  });
}

function walkin_(d) {
  return withLock_(() => {
    const id = 'WALK-' + Math.random().toString(36).slice(2, 7).toUpperCase();
    const row = HEADERS.map(() => '');
    Object.assign(row, {
      [C.submittedAt]: new Date(), [C.chipId]: id, [C.track]: d.track || 'Hands-on Workshop + Talks (Onsite)',
      [C.name]: d.name || '', [C.email]: d.email || '', [C.mobile]: d.mobile || '', [C.org]: d.org || '',
      [C.privacy]: 'Yes (on-site)', [C.release]: 'Yes',
      [C.checkedInAt]: new Date(), [C.releaseSigned]: d.release ? 'Yes' : 'No', [C.checkedInBy]: d.by || ''
    });
    sheet_().appendRow(row);
    return { ok: true, chipId: id };
  });
}


// ---- slot confirmation (public; matched by email) ----
function confirm_(d) {
  const email = String(d.email || '').trim().toLowerCase();
  if (!email || email.indexOf('@') < 0) return { ok: false, error: 'Please enter the email you registered with.' };
  return withLock_(() => {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    let found = null, onList = false;
    for (const t of SELECTED_TABS) {
      const sh = ss.getSheetByName(t.tab); if (!sh) continue;
      const v = sh.getDataRange().getValues(); const h = v[0].map(x => String(x).trim());
      const se = h.indexOf(t.statusCol), ee = h.indexOf('Email'), ne = h.indexOf('Name');
      if (se < 0 || ee < 0) continue;
      for (let i = 1; i < v.length; i++) {
        if (String(v[i][ee]).trim().toLowerCase() !== email) continue;
        onList = true;
        if (String(v[i][se]).trim() === t.selected) { found = { sh, row: i + 1, h, name: v[i][ne] }; break; }
      }
      if (found) break;
    }
    if (!found) return { ok: true, status: onList ? 'waitlist' : 'notfound' };
    let cc = found.h.indexOf('Confirmed At');
    if (cc < 0) { cc = found.h.length; found.sh.getRange(1, cc + 1).setValue('Confirmed At'); }
    const cell = found.sh.getRange(found.row, cc + 1);
    if (cell.getValue()) return { ok: true, status: 'already', name: found.name };
    if (new Date() > CONFIRM_DEADLINE) return { ok: true, status: 'late', name: found.name };
    const now = new Date();
    cell.setValue(now);
    // also stamp the main registration list
    const main = sheet_(); const mv = main.getDataRange().getValues();
    if (String(mv[0][C.confirmedAt] || '') !== 'confirmedAt') main.getRange(1, C.confirmedAt + 1).setValue('confirmedAt');
    for (let i = 1; i < mv.length; i++)
      if (String(mv[i][C.email]).trim().toLowerCase() === email) main.getRange(i + 1, C.confirmedAt + 1).setValue(now);
    return { ok: true, status: 'confirmed', name: found.name };
  });
}

// ---- helpers ----
function sheet_() {
  const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('Sheet1') || SpreadsheetApp.openById(SPREADSHEET_ID).getSheets()[0];
  if (sh.getLastRow() === 0) sh.appendRow(HEADERS);
  return sh;
}
function rows_(sh) {
  sh = sh || sheet_();
  const v = sh.getDataRange().getValues();
  return v.slice(1).map((r, i) => {
    const o = { _row: i + 2 };
    HEADERS.forEach((h, j) => o[h] = r[j]);
    return o;
  });
}
function pick_(r) {
  return { chipId: r.chipId, name: r.name, org: r.org, track: r.track, laptop: r.laptop,
           checkedInAt: r.checkedInAt ? new Date(r.checkedInAt).toISOString() : '',
           releaseSigned: r.releaseSigned, checkedInBy: r.checkedInBy };
}
function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { return fn(); } finally { lock.releaseLock(); }
}
function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
