/* Helpers shared by the pages: today and the current semester (from data/calendar.js), the major /
   double major / minor pickers (from data/requirements.js and js/programs.js) and the "Data: ..."
   line. Load after whichever of those files a page uses. */
window.SUShared = (() => {
  'use strict';

  const REQUIREMENTS = window.SU_REQUIREMENTS || { terms: [], pools: [], programs: {}, catalog: {} };
  REQUIREMENTS.doubleMajors ||= {};
  REQUIREMENTS.minors ||= {};
  const PROGRAMS = window.SU_PROGRAMS || { faculties: [] };
  const KEYS = { program: 'su:program', dm: 'su:dm', minors: 'su:minors' };
  const DEFAULT_PROGRAM = 'ie'; // Industrial Engineering

  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  // Search text ignores spaces, case and accents: "cs201" finds "CS 201", "gul" finds "Gül".
  const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/ı/g, 'i').replace(/\s+/g, '').toUpperCase();
  // Requirement pages sometimes add a letter ("CIP 101N") to a course offered as "CIP 101".
  const baseCode = (code) => code.replace(/[A-Z]+$/, '');

  const programById = new Map();
  for (const f of PROGRAMS.faculties) for (const p of f.programs) programById.set(p.id, p);

  // A key is a degree program id ('cs'), or a double major / minor's SU code ('BAECON-DM', 'FIN-MINOR').
  const sourceOf = (key) => REQUIREMENTS.programs[key] || REQUIREMENTS.doubleMajors[key] || REQUIREMENTS.minors[key] || null;

  // What kind of requirement a category is, from its name on SU's pages.
  function categoryKind(cat) {
    const n = cat.name.toLowerCase();
    if (n.startsWith('required')) return 'required';
    if (n.includes('requirement')) return 'requirement'; // e.g. "Mathematics Requirement Courses"
    if (n.includes('core')) return 'core';
    if (n.includes('area')) return 'area';
    if (n.includes('university')) return 'university';
    if (n.includes('faculty')) return 'faculty';
    if (n.includes('free')) return 'free';
    return 'other';
  }
  const KIND_ORDER = ['required', 'requirement', 'core', 'area', 'university', 'faculty', 'free', 'other'];
  // Display order of requirement categories: the program's own courses first.
  const categoryRank = (cat) => KIND_ORDER.indexOf(categoryKind(cat));

  // A program's requirement categories in display order, from the newest year SU has published.
  function sortedCategories(key) {
    const terms = sourceOf(key)?.terms || {};
    const newest = REQUIREMENTS.terms.find((t) => terms[t.term]); // listed newest first
    if (!newest) return [];
    return terms[newest.term]
      .map((cat, i) => ({ ...cat, i, rank: categoryRank(cat), kind: categoryKind(cat), courses: REQUIREMENTS.pools[cat.pool] || [] }))
      .sort((a, b) => a.rank - b.rank || a.i - b.i);
  }

  // ---------- Major ----------
  function fillProgramOptions(select) {
    select.innerHTML = PROGRAMS.faculties.map((f) => `<optgroup label="${esc(f.name)}">`
      + f.programs.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')
      + '</optgroup>').join('');
  }

  const validProgram = (id) => (programById.has(id) ? id : DEFAULT_PROGRAM);
  function readProgram() {
    try { return validProgram(localStorage.getItem(KEYS.program)); } catch { return DEFAULT_PROGRAM; }
  }
  function saveProgram(id) {
    const pid = validProgram(id);
    try { localStorage.setItem(KEYS.program, pid); } catch { /* not saved */ }
    return pid;
  }

  // ---------- Double major and minors ----------
  function readExtras() {
    try {
      const dm = localStorage.getItem(KEYS.dm) || '';
      const minors = JSON.parse(localStorage.getItem(KEYS.minors) || '[]');
      return {
        dm: Object.hasOwn(REQUIREMENTS.doubleMajors, dm) ? dm : '',
        minors: Array.isArray(minors) ? minors.filter((m) => typeof m === 'string' && Object.hasOwn(REQUIREMENTS.minors, m)) : [],
      };
    } catch {
      return { dm: '', minors: [] };
    }
  }

  function saveExtras(extras) {
    try {
      localStorage.setItem(KEYS.dm, extras.dm || '');
      localStorage.setItem(KEYS.minors, JSON.stringify(extras.minors || []));
    } catch { /* not saved */ }
  }

  // The major, double major and minors picked, each with its categories.
  function chosenPrograms(programId) {
    const { dm, minors } = readExtras();
    return [
      { key: programId, title: 'Major' },
      ...(dm ? [{ key: dm, title: `${sourceOf(dm).name} (double major)` }] : []),
      ...minors.map((m) => ({ key: m, title: `${sourceOf(m).name} (minor)` })),
    ].map((p) => ({ ...p, cats: sortedCategories(p.key) }));
  }

  // The "Double major & minors" box in a page's side panel. onChange runs after a change.
  function mountExtras(box, programId, onChange) {
    const programName = programById.get(programId)?.name || '';
    let { dm, minors } = readExtras();
    // A double major can't be the major itself (left over after switching majors).
    if (dm && REQUIREMENTS.doubleMajors[dm].name === programName) { dm = ''; saveExtras({ dm, minors }); }
    const sortByName = (a, b) => a[1].name.localeCompare(b[1].name);
    const dmOptions = Object.entries(REQUIREMENTS.doubleMajors).sort(sortByName)
      .filter(([, p]) => p.name !== programName) // not your own major
      .map(([code, p]) => `<option value="${esc(code)}"${code === dm ? ' selected' : ''}>${esc(p.name)}</option>`).join('');
    const minorOptions = Object.entries(REQUIREMENTS.minors).sort(sortByName)
      .filter(([code]) => !minors.includes(code))
      .map(([code, p]) => `<option value="${esc(code)}">${esc(p.name)}</option>`).join('');
    const picked = [dm && `${REQUIREMENTS.doubleMajors[dm].name} (DM)`, ...minors.map((m) => REQUIREMENTS.minors[m].name)].filter(Boolean);

    box.innerHTML = `
      <details class="extras"${picked.length || box.dataset.open ? ' open' : ''}>
        <summary><span>Double major &amp; minors</span><span class="extras-sum">${esc(picked.join(' · ') || 'none')}</span></summary>
        <label class="extra-row"><span>Double major</span>
          <select class="dm-select" aria-label="Double major"><option value="">None</option>${dmOptions}</select></label>
        <label class="extra-row"><span>Minors</span>
          <select class="minor-add" aria-label="Add a minor"><option value="">Add a minor…</option>${minorOptions}</select></label>
        <div class="minor-chips">${minors.map((m) => `<span class="xchip">${esc(REQUIREMENTS.minors[m].name)}<button type="button" data-remove="${esc(m)}" aria-label="Remove ${esc(REQUIREMENTS.minors[m].name)} minor">×</button></span>`).join('')}</div>
      </details>`;

    const details = box.querySelector('details');
    details.addEventListener('toggle', () => { box.dataset.open = details.open ? '1' : ''; });
    const changed = (next) => { saveExtras(next); mountExtras(box, programId, onChange); onChange(); };
    box.querySelector('.dm-select').addEventListener('change', (e) => changed({ dm: e.target.value, minors }));
    box.querySelector('.minor-add').addEventListener('change', (e) => {
      if (e.target.value) changed({ dm, minors: [...minors, e.target.value] });
    });
    box.querySelector('.minor-chips').addEventListener('click', (e) => {
      const b = e.target.closest('[data-remove]');
      if (b) changed({ dm, minors: minors.filter((m) => m !== b.dataset.remove) });
    });
  }

  // ---------- Today and the current semester ----------
  // ?today=2027-03-01 shows a page as on that day (for checking); otherwise the real date.
  const today = (() => {
    const asked = new URLSearchParams(location.search).get('today');
    const d = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? new Date(`${asked}T00:00:00`) : new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  })();

  // The semester whose classes are on, or between semesters the one that starts next:
  // { term: '202601', name: 'Fall 2026-2027' }. Null when every semester in the calendar is over.
  const TERM_SUFFIX = { fall: '01', spring: '02', summer: '03' };
  function currentTerm() {
    const cal = window.SU_CALENDAR;
    const t = (cal?.terms || []).find((x) => {
      const end = x.items.find((i) => i.kind === 'end');
      return end && new Date(`${end.end}T00:00:00`) >= today;
    });
    // SU's codes use the year the Fall starts in for all three semesters.
    return t ? { term: cal.year.slice(0, 4) + TERM_SUFFIX[t.key], name: t.name } : null;
  }

  // That semester's class schedule, when this site has it (else null).
  function currentSchedule() {
    const term = currentTerm()?.term;
    return [window.COURSE_DATA, ...Object.values(window.SU_SCHEDULES || {})]
      .find((d) => d?.courses && d.term === term) || null;
  }

  // ---------- Data sources ----------
  // Each page ends with a small "Data: ..." line saying where its numbers come from, with links
  // to SU's own pages. A page marks the spot with <p class="data-src" data-src="prereq"></p>.
  const srcLink = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
  const SRC = {
    classes: srcLink('https://suis.sabanciuniv.edu/prod/bwckschd.p_disp_dyn_sched', 'SU\'s class search'),
    degrees: srcLink('https://suis.sabanciuniv.edu/prod/SU_DEGREE.p_list_degree?P_LEVEL=UG&P_LANG=EN', 'SU\'s degree requirement pages'),
    catalog: srcLink('https://suis.sabanciuniv.edu/prod/bwckctlg.p_disp_dyn_ctlg', 'SU\'s course catalog'),
  };
  const SOURCE_LINES = {
    calendar: () => {
      const c = window.SU_CALENDAR || {};
      const src = c.source || {};
      return `Data: undergraduate dates from SU's academic calendar (${srcLink(src.tr || 'https://www.sabanciuniv.edu/tr/akademik-takvim', 'Türkçe')} · ${srcLink(src.en || 'https://www.sabanciuniv.edu/en/academic-calendar', 'English')})${c.fetched ? `, read on ${esc(c.fetched)}` : ''}. Only first and last days of classes, add-drop, withdrawal and holidays are shown; check SU's page for everything else.`;
    },
    prereq: () => `Data: prerequisites and registration limits from ${SRC.classes} and ${SRC.catalog}; course groups from ${SRC.degrees}.`,
  };
  for (const el of document.querySelectorAll('[data-src]')) {
    const line = SOURCE_LINES[el.dataset.src];
    if (line) el.innerHTML = line();
  }

  return {
    REQUIREMENTS, esc, fold, baseCode, today, currentTerm, currentSchedule,
    fillProgramOptions, readProgram, saveProgram, chosenPrograms, mountExtras,
  };
})();
