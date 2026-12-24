# SU

For Sabancı University students, live at https://erhun.me/su/ (GitHub Pages, as part of this
site): the academic calendar, room availability and a prerequisite flowchart.
The three pages use the site's default layout (its top bar and navigation on the left); the rest
is plain CSS and JavaScript in this folder, with no libraries and no server. Everything a student
chooses is saved in their own browser.

Moved here from the `DatartApps/su` repository, where a small Node server on Railway served the
same files at su.datart.tr.

## Run it

Serve the whole site with Jekyll (`bundle exec jekyll serve`) and open `/su/`. The pages have
front matter, so they no longer open straight from disk.

## Deploy

Push to `main`; GitHub Pages builds the three pages into the site's layout and copies the CSS,
JavaScript, data and fonts untouched. Each page links its CSS, JavaScript and data with the
build time added (`?v=…`), so a browser never runs a new page with old cached files. `su/tools/` and this README are left out of the published site
(`exclude` in `_config.yml`).

## The pages

A row of tabs under the site's top bar reads Academic calendar, Room availability, Prerequisites
(short names on a phone). On a phone, Room availability and Prerequisites also show a button there
(Filters, Options) that opens and closes their side panel; on a wider screen the panel is always open.

**The current semester** is worked out from the academic calendar (`currentTerm` in
`js/shared.js`): the semester whose classes are on or, between semesters, the one that starts
next. `?today=2027-03-10` on any page shows it as on another day.

### Academic calendar (`index.html`)

- A lean copy of SU's academic calendar: only the undergraduate column, and only the first day of
  classes, add-drop, any holiday, the withdrawal period and the last day of classes, per term
  (Fall, Spring, Summer). SU's Turkish name is shown under each row.
- A line at the top says where today falls (classes on or not, anything on now) and what comes
  next; dates already past are greyed.

### Room availability (`rooms.html`)

- Which rooms in FASS, FENS, SBS and UC are free each hour of the week, in the current semester. There
  is no semester switch.
- If this site has no class schedule for the current semester (Summer, until one is added), the page
  says so instead of showing another semester's rooms.

### Prerequisites (`prereq.html`)

- A flowchart of required, core and area courses: arrows go from a course to the courses it unlocks.
  Columns are years; dashed arrows mean "one of several options".
- Pick a major (Industrial Engineering until you choose) and, if you like, one double major and any
  number of minors. All of them are drawn together in one chart. A course that several of them list
  appears once, coloured by its strongest group (Required, then Core, then Area); its details say
  what it counts as in each. The choices are saved in the browser.
- Requirements are always the newest year SU has published; the year you started isn't asked.
- Prerequisites from other groups (university courses, MATH 101…) are shown as grey dashed boxes; switch them off in the side panel.
- Click a course to highlight everything it needs and everything it unlocks, and see the details
  (needs, who can register, unlocks, whether it is offered this semester). The search box finds a
  course in the chart.

## Update the course data

Every page ends with a small "Data: …" line naming its sources with links to SU's own pages, and
the day the class schedule was read (`fetched` in the data file). The wording lives in one place,
`SOURCE_LINES` in `js/shared.js`; the room page has its own in `js/rooms.js`.

`data/courses.js` holds Fall 2026-2027 (term `202601`), downloaded from SU's public class
search like the Spring schedule below. To refresh it:

```
python su/tools/build_schedule.py 202601 --current
```

`su/tools/build_data.py` still turns a JSON file or URL shaped like `{courses, instructors, places}`
into `courses.js`, if you ever need to load data from elsewhere.

Term codes: `YYYY01` Fall, `YYYY02` Spring, `YYYY03` Summer.

## Update the Spring class schedule

`data/schedule-<TERM>.js` comes from SU's public class search (`bwckschd.p_disp_dyn_sched`).
When a newer Spring term is published, download it and point the pages at it
(the `<script src="data/schedule-….js">` lines in `rooms.html` and `prereq.html`):

```
python su/tools/build_schedule.py 202702
```

## Update the room list

The Room availability page (`rooms.html`) shows which rooms in FASS, FENS, SBS and UC are free
each hour. A room counts as busy when a class meets there (from `data/courses.js` and
`data/schedule-*.js`); exams, events and one-off bookings aren't included. The rooms themselves
(type, seats, equipment) come from SU's public room search
(`suis.sabanciuniv.edu/HbbmInst/SABANCI_ROOMS.main_request`). To re-read them (under a minute):

```
python su/tools/build_rooms.py
```

## Update the academic calendar

`data/calendar.js` comes from SU's academic calendar
(`www.sabanciuniv.edu/tr/akademik-takvim` and the same page in English), read once per term. To
re-read this year, or the year starting in a given Fall:

```
python su/tools/build_calendar.py          # the year SU's page opens on
python su/tools/build_calendar.py 2027     # 2027-2028
```

## Update the degree requirements

`data/requirements.js` is read from SU's public degree pages
(`suis.sabanciuniv.edu/prod/SU_DEGREE.p_list_degree`; `P_PRG_TYPE=DM` lists double majors,
`P_PRG_TYPE=MINOR` minors) and course catalog pages.
A curriculum depends on the term a student was first admitted, so the file holds
one per Fall entry year. To re-read everything (newest Fall term, then how many years back;
takes about ten minutes):

```
python su/tools/build_requirements.py 202601 7
```

It maps codes that are really another course (`ALIASES`: PROJ 302 → PROJ 201) and keeps only
facts: requirement categories and minimum credits, course lists (identical
lists stored once), and for each course its name, SU and ECTS credits, Engineering and
Basic Science ECTS, and prerequisites. Spring and Summer admits aren't read.

Prerequisites come from SU's registration system (Banner), which is what registration checks:
the course's current class section first, then its Banner catalog entry. SU's public course
pages can be out of date (one said IE 304 needs IE 312; registration requires IE 311), so they are
used only for courses Banner no longer lists. Old codes that no longer exist (MS 301 → IE 311)
are dropped. To re-read only the prerequisites (a few minutes):

```
python su/tools/build_requirements.py --prereqs-only
```

## Files

- `index.html`, `js/calendar.js`, `css/calendar.css`, `data/calendar.js`: the Academic calendar (rebuild with `su/tools/build_calendar.py`)
- `rooms.html`, `js/rooms.js`, `css/rooms.css`, `data/rooms.js`: Room availability
- `prereq.html`, `js/prereq.js`, `css/prereq.css`: Prerequisites
- `js/shared.js`: the current semester, the program pickers and the "Data: …" lines, used by all pages
- `js/nav.js`: keeps the current page's tab in view when the tabs scroll on a phone
- `js/programs.js`: the major picker's list, with each program's SU code
- `css/style.css`: shared styling (how the app sits in the site's layout, page tabs, side panel)
- `data/courses.js`: Fall 2026-2027 sections (rebuild with `su/tools/build_schedule.py TERM --current`)
- `data/schedule-202602.js`: Spring 2026-2027 sections (rebuild with `su/tools/build_schedule.py`)
- `data/requirements.js`: requirements and course catalog (rebuild with `su/tools/build_requirements.py`)
