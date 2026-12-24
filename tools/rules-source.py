"""Fetch the public Rules index once, then cache its chapter pages privately."""
import argparse
from hashlib import sha256
from html import unescape
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
import time

BASE = "https://2e.aonprd.com/Rules.aspx"
LEGACY = {"Core Rulebook", "Bestiary", "Gamemastery Guide", "Advanced Player's Guide",
          "Guns & Gears", "Dark Archive", "Treasure Vault"}


def clean(text):
    return " ".join(unescape(re.sub("<[^>]+>", " ", text)).split())


def contents(text):
    headings, roots = {}, []
    for book, markup in re.findall(r"<summary[^>]*>(.*?)</summary>(.*?)</details>", text, re.S):
        book = clean(book)
        depth = 0
        for tag, key, title in re.findall(
                r'(</?ul\b[^>]*>)|<a href="Rules\.aspx\?ID=(\d+)[^"]*">(.*?)</a>', markup, re.S):
            if tag:
                depth += -1 if tag.startswith("</") else 1
            else:
                headings[key] = (book, clean(title))
                if depth == 0:
                    roots.append(key)
    if not roots:
        raise ValueError("No chapters found in Rules index")
    return headings, roots


def address(key):
    return BASE if key == "index" else f"{BASE}?ID={key}&NoRedirect=1"


def fetch(folder, key):
    path = folder / f"{key}.html"
    if not path.exists():
        time.sleep(1.25)
        page = subprocess.run(["curl", "-fsS", "--max-time", "45", "--max-filesize",
                               "10000000", address(key)], stdout=subprocess.PIPE, check=True).stdout
        if b'Rules.aspx?ID=' not in page:
            raise ValueError(f"Unexpected response to {address(key)}")
        path.write_bytes(page)
    return path.read_text(encoding="utf-8")


def download(folder):
    folder.mkdir(parents=True, exist_ok=True)
    headings, roots = contents(fetch(folder, "index"))
    print(f"{len(headings)} headings, {len(roots)} chapters", flush=True)
    for i, key in enumerate(roots, 1):
        try:
            fetch(folder, key)
            print(i, key, headings[key][0], flush=True)
        except (subprocess.CalledProcessError, ValueError) as error:
            print(key, error, flush=True)


class RulesHTML(HTMLParser):
    """Keep rule bodies only. A parent never inherits the text of its children."""
    def __init__(self):
        super().__init__()
        self.stack = []
        self.divs = []
        self.hidden = 0
        self.heading = None
        self.results = {}

    def handle_starttag(self, tag, attrs):
        attr = dict(attrs)
        if tag in ("script", "style", "noscript"):
            self.hidden += 1
        if tag == "div":
            cls = attr.get("class", "")
            self.divs.append(cls)
            if cls == "rule":
                self.stack.append({"id": None, "title": [], "text": []})
            if cls == "sources":
                self.hidden += 1
        if not self.stack or self.hidden:
            return
        current = self.stack[-1]
        if re.fullmatch("h[1-6]", tag) and not current["id"]:
            self.heading = tag
        if tag == "a" and self.heading:
            match = re.search(r"Rules\.aspx\?ID=(\d+)", attr.get("href", ""))
            if match:
                current["id"] = match[1]
        if tag in ("li", "br", "p", "tr", "div") or tag.startswith("h"):
            current["text"].append("\n")
        if tag in ("td", "th"):
            current["text"].append(" | ")
        if tag == "span" and "action" in attr.get("class", "").split():
            current["text"].append(" " + attr.get("title", "") + " ")

    def handle_data(self, data):
        if self.stack and not self.hidden:
            self.stack[-1]["title" if self.heading else "text"].append(data)

    def handle_endtag(self, tag):
        if tag in ("script", "style", "noscript"):
            self.hidden -= 1
        if tag == self.heading:
            self.heading = None
        if tag == "div" and self.divs:
            cls = self.divs.pop()
            if cls == "sources":
                self.hidden -= 1
            if cls == "rule":
                row = self.stack.pop()
                if row["id"]:
                    title = " ".join("".join(row["title"]).split())
                    lines = (" ".join(x.split()).strip(" |") for x in "".join(row["text"]).splitlines())
                    self.results[row["id"]] = title, "\n".join(x for x in lines if x)
        if self.stack and (tag in ("li", "p", "tr", "div") or tag.startswith("h")):
            self.stack[-1]["text"].append("\n")


def sections(html):
    result = RulesHTML()
    result.feed(html)
    result.close()
    return dict(sorted(result.results.items(), key=lambda item: int(item[0])))


def chunks(text):
    while len(text) > 1400:
        end = text.rfind("\n", 500, 1400)
        if end == -1:
            end = text.rfind(". ", 500, 1400)
            if end != -1:
                end += 1
        if end == -1:
            end = text.rfind(" ", 0, 1400)
        if end < 1:
            end = 1400
        yield text[:end].strip()
        text = text[end:].strip()
    if text:
        yield text


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def build(folder):
    cache = folder / "source"
    index = cache / "index.html"
    headings, roots = contents(index.read_text(encoding="utf-8"))
    books, chapters, seen, empty, records = {}, {}, set(), [], []
    current = {"Player Core", "GM Core", "Player Core 2", "Monster Core", "NPC Core"}
    for key in roots:
        path = cache / f"{key}.html"
        book = headings[key][0]
        edition = ("Legacy" if book in LEGACY else "Remaster" if book in current
                   or book.endswith("(Remastered)") else "Supplement")
        version = digest(path)
        parsed = sections(path.read_text(encoding="utf-8"))
        if key not in parsed:
            raise ValueError(f"Wrong chapter for {address(key)}")
        chapters[key] = dict(book=book, edition=edition, url=address(key), version=version)
        counts = books.setdefault(book, dict(edition=edition, headings=0, rules=0, passages=0))
        for rule_id, (title, body) in parsed.items():
            if rule_id in seen:
                continue
            seen.add(rule_id)
            counts["headings"] += int(rule_id in headings)
            counts["rules"] += 1
            if not body:
                empty.append(rule_id)
            for detail in chunks(body):
                counts["passages"] += 1
                records.append(dict(title=title, detail=detail, page=book, edition=edition,
                                    url=address(rule_id), version=version))
    missing = sorted(set(headings) - seen)
    if missing:
        raise ValueError(f"Incomplete snapshot. Missing {missing}")
    data = "".join(json.dumps(x, ensure_ascii=False)+"\n" for x in records)
    checksum = sha256(data.encode()).hexdigest()
    report = dict(index=BASE, indexHash=digest(index), headings=len(headings),
                  sections=len(seen), empty=empty, passages=len(records), checksum=checksum,
                  books=books, chapters=chapters)
    for name, value in [("library.jsonl", data), ("inventory.json", json.dumps(report, indent=2)+"\n")]:
        tmp = folder / (name+".tmp")
        tmp.write_text(value, encoding="utf-8")
        tmp.chmod(0o600)
        tmp.replace(folder / name)
    print(f"{len(books)} sources, {len(headings)} indexed headings, {len(seen)} sections, "
          f"{len(empty)} without standalone text, {len(records)} passages. SHA-256 {checksum}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fetch", action="store_true", help="Download missing public rule chapters")
    parser.add_argument("--folder", type=Path, default=Path(".data/rules"))
    options = parser.parse_args()
    if options.fetch:
        download(options.folder / "source")
    build(options.folder)
