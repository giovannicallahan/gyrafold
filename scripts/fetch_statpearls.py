#!/usr/bin/env python3
"""Fetch StatPearls chapters as plain text for lesson writing and fact-checking.

Titles are looked up with the NCBI E-utilities search API; the chapter text comes from the
Europe PMC books API. Output: z-anatomy-src/sources/<NBK id>.txt (not committed) and index.json.
Usage: python3 scripts/fetch_statpearls.py "Neuroanatomy, Spinal Cord" "Anatomy, ... Sciatic Nerve" ...
"""
import json, re, sys, time, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "z-anatomy-src" / "sources"
EU = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/"

def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "lesson-source-fetch/1.0"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=25) as r: return r.read()
        except Exception as e:
            err = e; time.sleep(2 + 3 * attempt)
    raise err

def lookup(title):
    term = urllib.parse.quote(f'{title}[Title] AND statpearls[book]')
    ids = json.loads(get(f"{EU}esearch.fcgi?db=books&retmode=json&retmax=8&term={term}"))["esearchresult"]["idlist"]
    time.sleep(0.4)
    if not ids: return []
    res = json.loads(get(f"{EU}esummary.fcgi?db=books&retmode=json&id={','.join(ids)}"))["result"]
    time.sleep(0.4)
    return [res[i] for i in ids if res[i].get("rtype") == "chapter"]

def text_of(xml):
    root = ET.fromstring(xml)
    out = []
    def walk(e, depth):
        tag = e.tag.split("}")[-1]
        if tag in ("ref-list", "back", "fig", "table-wrap", "notes"): return
        if tag == "title": out.append("\n" + "#" * min(depth, 4) + " " + "".join(e.itertext()).strip()); return
        if tag == "p": out.append(re.sub(r"\s+", " ", "".join(e.itertext())).strip()); return
        for c in e: walk(c, depth + (1 if tag == "sec" else 0))
    body = next((e for e in root.iter() if e.tag.split("}")[-1] == "body"), root)
    walk(body, 1)
    return "\n".join(x for x in out if x.strip())

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    idx_path = OUT / "index.json"
    index = json.loads(idx_path.read_text()) if idx_path.exists() else {}
    done = {v["query"] for v in index.values()}
    for q in sys.argv[1:]:
        if q in done: continue
        try: hits = lookup(q)
        except Exception as e: print("LOOKUP FAILED:", q, e, flush=True); continue
        if not hits: print("NOT FOUND:", q, flush=True); continue
        exact = [h for h in hits if h["title"].lower() == q.lower()]
        h = (exact or hits)[0]
        nbk = h["accessionid"]
        info = h.get("bookinfo", "")
        authors = (re.search(r"<Contributors>(.*?)</Contributors>", info) or [None, ""])[1]
        pub = (re.search(r"<PublicationStatement>(.*?)</PublicationStatement>", info) or [None, ""])[1]
        try: body = text_of(get(f"https://www.ebi.ac.uk/europepmc/webservices/rest/{nbk}/bookXML"))
        except Exception as e: print("NO TEXT:", q, nbk, e, flush=True); continue
        url = f"https://www.ncbi.nlm.nih.gov/books/{nbk}/"
        (OUT / f"{nbk}.txt").write_text(f"TITLE: {h['title']}\nAUTHORS: {authors}\nIN: StatPearls [Internet]. {pub}\nUPDATED: {h.get('pubdate','')}\nID: {nbk}\nURL: {url}\nLICENSE: CC BY-NC-ND 4.0 (as stated on the StatPearls page of NCBI Bookshelf)\n\n{body}\n")
        index[nbk] = {"title": h["title"], "authors": authors, "pub": pub, "updated": h.get("pubdate", ""), "url": url, "query": q, "chars": len(body)}
        print(f"{nbk}  {len(body):6d} chars  {h['title']}" + ("" if exact else f"   <- asked: {q}"), flush=True)
        idx_path.write_text(json.dumps(index, indent=1))
        time.sleep(1.5)

if __name__ == "__main__":
    main()
