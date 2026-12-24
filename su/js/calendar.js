/* Academic calendar: a lean undergraduate version of SU's calendar (data/calendar.js, built by
   tools/build_calendar.py). One card per term; dates already past are greyed, and the line at the
   top says where today falls. */
(() => {
  'use strict';

  const CAL = window.SU_CALENDAR;
  const { esc, today } = window.SUShared;
  const $ = (sel) => document.querySelector(sel);
  if (!CAL || !Array.isArray(CAL.terms)) {
    $('#cal-terms').textContent = 'The calendar did not load.';
    return;
  }

  const DAY = 86400000;
  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  // Our names for the fixed rows (SU's English page writes them in capitals); holidays keep SU's.
  const LABEL = { start: 'First day of classes', end: 'Last day of classes', adddrop: 'Add-drop', withdraw: 'Withdrawal period (W)' };
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const day = (s) => new Date(`${s}T00:00:00`);
  const daysFrom = (iso) => Math.round((day(iso) - today) / DAY);
  const fmt = (s, year = true) => {
    const d = day(s);
    return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}${year ? ` ${d.getFullYear()}` : ''}`;
  };
  // "Mon 28 Sep 2026", "Thu 8 – Fri 9 Oct 2026", "Mon 9 Nov – Fri 4 Dec 2026"
  function when(it) {
    if (it.start === it.end) return fmt(it.start);
    const a = day(it.start);
    const b = day(it.end);
    if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) {
      return `${WEEKDAYS[a.getDay()]} ${a.getDate()} – ${fmt(it.end)}`;
    }
    return `${fmt(it.start, a.getFullYear() !== b.getFullYear())} – ${fmt(it.end)}`;
  }
  const length = (it) => Math.round((day(it.end) - day(it.start)) / DAY) + 1;
  const relative = (n) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 0 ? `in ${n} days` : `${-n} days ago`);
  // SU's English names, with any "Note: ..." split off.
  function title(it) {
    const [name, ...note] = it.en.split(/\s+Note:\s*/);
    return { name: LABEL[it.kind] || name.replace(/\s*\((National Holiday)\)/, ' · $1'), note: note.join(' '), tr: it.tr.split(/\s+Not:\s*/)[0] };
  }
  const status = (it) => (daysFrom(it.end) < 0 ? 'past' : daysFrom(it.start) <= 0 ? 'now' : 'future');

  function row(it, isNext) {
    const t = title(it);
    const s = status(it);
    const n = length(it);
    let tag = '';
    if (s === 'now') tag = `<span class="tag now">${n > 1 ? `on now · until ${fmt(it.end, false)}` : 'today'}</span>`;
    else if (isNext) tag = `<span class="tag next">next · ${relative(daysFrom(it.start))}</span>`;
    return `<li class="ev k-${it.kind} ${s}${isNext ? ' is-next' : ''}">
        <span class="ev-when">${esc(when(it))}${n > 1 ? `<small>${n} days</small>` : ''}</span>
        <span class="ev-what"><b>${esc(t.name)}</b>${tag}
          ${t.note ? `<small class="ev-note">${esc(t.note)}</small>` : ''}
          <small class="ev-tr" lang="tr">${esc(t.tr)}</small></span>
      </li>`;
  }

  // Where today falls: in a term's classes, between terms, or before / after the year.
  function nowLine(all, next) {
    const termNow = CAL.terms.find((t) => {
      const s = t.items.find((i) => i.kind === 'start');
      const e = t.items.find((i) => i.kind === 'end');
      return s && e && daysFrom(s.start) <= 0 && daysFrom(e.end) >= 0;
    });
    const on = all.filter((it) => status(it) === 'now');
    const parts = [`<b>Today</b> is ${esc(fmt(iso(today)))}.`];
    if (termNow) {
      const end = termNow.items.find((i) => i.kind === 'end');
      parts.push(`${esc(termNow.name)} classes are on; the last day of classes is ${esc(fmt(end.end))} (${relative(daysFrom(end.end))}).`);
    } else if (next) {
      parts.push('No classes right now.');
    }
    for (const it of on.filter((x) => x.kind !== 'start' && x.kind !== 'end')) parts.push(`${esc(title(it).name)} until ${esc(fmt(it.end))}.`);
    if (next && !(termNow && next.kind === 'end')) parts.push(`Next: <b>${esc(title(next).name)}</b>, ${esc(when(next))} (${relative(daysFrom(next.start))}).`);
    else if (!next) parts.push(`Every date of ${esc(CAL.year)} has passed. The next year's calendar will appear here once SU publishes it.`);
    return `<p>${parts.join(' ')}</p>`;
  }

  const all = CAL.terms.flatMap((t) => t.items);
  const next = all.filter((it) => daysFrom(it.start) > 0).sort((a, b) => a.start.localeCompare(b.start))[0] || null;
  $('.cal-year').textContent = CAL.year;
  $('#cal-now').innerHTML = nowLine(all, next);
  $('#cal-terms').innerHTML = CAL.terms.map((t) => {
    const done = t.items.length && t.items.every((it) => status(it) === 'past');
    return `<section class="term${done ? ' done' : ''}" aria-labelledby="t-${esc(t.key)}">
        <h3 id="t-${esc(t.key)}">${esc(t.name)} <small lang="tr">${esc(t.nameTr)}</small>${done ? '<span class="tag">over</span>' : ''}</h3>
        <ol class="evs">${t.items.map((it) => row(it, it === next)).join('')}</ol>
      </section>`;
  }).join('');
})();
