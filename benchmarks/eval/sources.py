"""Check identity against the frozen upstream files independently of the importer."""
import csv
import gzip
import json
from pathlib import Path
from zipfile import ZipFile

raw = Path("data/raw")
pack = json.loads(Path("data/cache/eval-v02/pack.json").read_bytes())
points = {}
with ZipFile(raw / "cities15000.zip") as z, z.open("cities15000.txt") as cities:
    for line in cities:
        fields = line.decode().split("\t")
        points["geonames:" + fields[0]] = [float(fields[5]), float(fields[4])]
with gzip.open(raw / "pleiades-places-latest.csv.gz", "rt", encoding="utf-8-sig") as stream:
    for row in csv.DictReader(stream):
        if row["reprLong"] and row["reprLat"]:
            points["pleiades:" + row["id"]] = [float(row["reprLong"]), float(row["reprLat"])]
for p in json.loads(Path("data/curated/historical-names.json").read_bytes())["places"]:
    if "id" in p:
        points[p["id"]] = p["coords"]
for p in pack["places"]:
    for site in [p, *p.get("classicalSites", [])]:
        assert points[site["id"]] == site["coords"], site["id"]

with (raw / "battles.csv").open(encoding="utf-8-sig", newline="") as stream:
    events = {r["slug"]: r for r in csv.DictReader(stream)}
for e in pack["events"]:
    r = events[e["id"]]
    assert e["name"] == r["title"] and e["year"] == int(r["year"])
    assert e["coords"] == [float(r["lng"]), float(r["lat"])]

intervals = {}
with ZipFile(raw / "cliopatria.geojson.zip") as z, z.open("cliopatria.geojson") as stream:
    for line in stream:
        if line.startswith(b'{ "type": "Feature"'):
            prop = json.loads(line.rstrip(b", \r\n"))["properties"]
            intervals.setdefault(prop["Name"], []).append((prop["FromYear"], prop["ToYear"]))
for year, features in pack["polities"].items():
    for name in {f["properties"]["Name"] for f in features}:
        assert any(a <= int(year) <= b for a, b in intervals[name]), (year, name)
print("Verified upstream IDs, coordinates, events and political intervals")



# Keep dated classical attestations independent of the build and its joined records.
cases = json.loads(Path("benchmarks/eval/quality_cases.json").read_bytes())
gold = [t for t in cases["naming"] if t["kind"] == "classical"]
attestations = {t["id"]: [] for t in gold}
with gzip.open(raw / "pleiades-names-latest.csv.gz", "rt", encoding="utf-8-sig") as stream:
    for r in csv.DictReader(stream):
        key = "pleiades:" + r["pid"].split("/")[-1]
        if key in attestations:
            attestations[key].append({
                "from": int(r["minDate"] or -10000),
                "to": int(r["maxDate"] or 10000),
                "lang": r["nameLanguage"],
                "names": [r["nameAttested"], *r["nameTransliterated"].split(", ")],
            })
for t in gold:
    assert any(a["lang"] == "la" and a["from"] <= t["year"] <= a["to"]
               and set(a["names"]).intersection(t["accepted"]) for a in attestations[t["id"]])
Path("data/cache/eval-v02/attestations.json").write_text(json.dumps(attestations), encoding="utf8")

