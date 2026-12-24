"""Write data/calendar.js: a lean undergraduate academic calendar.

Usage:
    python tools/build_calendar.py            this academic year (the one SU's page opens on)
    python tools/build_calendar.py 2027       the year starting in Fall 2027

Reads SU's public academic calendar, www.sabanciuniv.edu/tr/akademik-takvim (and the same page
in English, /en/academic-calendar), once per term: ?b=<year>&c=13 Fall, 14 Spring, 15 Summer.
Only the undergraduate column ("LİSANS") is kept, and only these rows, matched on the Turkish
name:
  - DERSLERİN BAŞLAMASI          first day of classes
  - DERS EKLEME-BIRAKMA          add-drop (not "Exchange Ders Ekleme-Bırakma")
  - any row with TATİL / Tatil   holidays and breaks
  - DERSTEN ÇEKİLME PERİYODU     withdrawal period
  - DERSLERİN SONA ERMESİ        last day of classes
The Turkish and English pages list the same rows in the same order; both names are kept.
"""
import datetime
import html
import json
import pathlib
import re
import sys
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGES = {"tr": "https://www.sabanciuniv.edu/tr/akademik-takvim", "en": "https://www.sabanciuniv.edu/en/academic-calendar"}
TERMS = [("13", "fall", "Fall", "Güz"), ("14", "spring", "Spring", "Bahar"), ("15", "summer", "Summer", "Yaz")]
UNDERGRAD = ("LİSANS", "UNDER G.")
MONTHS = {m: i + 1 for i, m in enumerate(["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"])}


def kind(tr):
    name = tr.strip()
    if name.startswith("DERSLERİN BAŞLAMASI"):
        return "start"
    if name.startswith("DERS EKLEME-BIRAKMA"):
        return "adddrop"
    if name.startswith("DERSTEN ÇEKİLME PERİYODU"):
        return "withdraw"
    if name.startswith("DERSLERİN SONA ERMESİ"):
        return "end"
    if "TATİL" in name or "Tatil" in name:
        return "holiday"
    return None


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (academic calendar reader)"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read().decode("utf-8", "replace")


def rows(page):
    """The calendar table as lists of cell texts; the first row is the header."""
    table = page[page.index("<table"):page.index("</table>")]
    text = lambda x: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", x))).strip()
    return [[text(c) for c in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", r, flags=re.S)]
            for r in re.findall(r"<tr[^>]*>(.*?)</tr>", table, flags=re.S)]


def parse_dates(text):
    """'09 Nov - 04 Dec 2026', '08-09 Oct 2026', '28 Sep 2026', '28 Dec 2026 - 03 Jan 2027'
    -> ('2026-11-09', '2026-12-04'). None when it isn't a date."""
    t = text.strip()
    m = re.fullmatch(r"(\d{1,2}) (\w{3})(?: (\d{4}))? - (\d{1,2}) (\w{3}) (\d{4})", t)
    if m:
        d1, m1, y1, d2, m2, y2 = m.groups()
        y1 = y1 or (y2 if MONTHS[m1] <= MONTHS[m2] else str(int(y2) - 1))
        return iso(y1, m1, d1), iso(y2, m2, d2)
    m = re.fullmatch(r"(\d{1,2})-(\d{1,2}) (\w{3}) (\d{4})", t)
    if m:
        d1, d2, mon, y = m.groups()
        return iso(y, mon, d1), iso(y, mon, d2)
    m = re.fullmatch(r"(\d{1,2}) (\w{3}) (\d{4})", t)
    if m:
        d, mon, y = m.groups()
        return iso(y, mon, d), iso(y, mon, d)
    return None


def iso(y, mon, d):
    return datetime.date(int(y), MONTHS[mon], int(d)).isoformat()


def term_rows(year, code):
    tr = rows(fetch(f"{PAGES['tr']}?b={year}&c={code}&d=tr"))
    en = rows(fetch(f"{PAGES['en']}?b={year}&c={code}&d=en"))
    if len(tr) != len(en):
        sys.exit(f"term {code}: the Turkish page has {len(tr)} rows, the English one {len(en)}")
    col = next((i for i, h in enumerate(tr[0]) if h == UNDERGRAD[0]), None)
    if col is None or en[0][col] != UNDERGRAD[1]:
        sys.exit(f"term {code}: no undergraduate column in {tr[0]} / {en[0]}")
    out = []
    for t, e in zip(tr[1:], en[1:]):
        k = kind(t[0])
        if not k or not t[col].strip():
            continue
        dates = parse_dates(e[col])
        if not dates:
            sys.exit(f"term {code}: can't read the date {e[col]!r} of {e[0]!r}")
        out.append({"kind": k, "tr": t[0], "en": e[0], "date": e[col], "start": dates[0], "end": dates[1]})
    return out


def main():
    first = fetch(PAGES["en"])
    shown = re.search(r"<b>(\d{4}) - (\d{4})</b>", first)
    year = int(sys.argv[1]) if len(sys.argv) > 1 else int(shown.group(1))
    terms = []
    for code, key, name, name_tr in TERMS:
        y = year if key == "fall" else year + 1
        items = term_rows(year, code)
        terms.append({"key": key, "name": f"{name} {year}-{year + 1}", "nameTr": f"{name_tr} Dönemi", "year": y, "items": items})
        print(f"{name}: {len(items)} rows: " + ", ".join(f"{i['kind']} {i['date']}" for i in items))
    out = {
        "year": f"{year}-{year + 1}",
        "fetched": datetime.date.today().isoformat(),
        "source": {"tr": f"{PAGES['tr']}?b={year}&c=16&d=tr", "en": f"{PAGES['en']}?b={year}&c=16&d=en"},
        "terms": terms,
    }
    path = ROOT / "data" / "calendar.js"
    path.write_text("window.SU_CALENDAR = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    print(f"{path}: {sum(len(t['items']) for t in terms)} rows")


if __name__ == "__main__":
    main()
