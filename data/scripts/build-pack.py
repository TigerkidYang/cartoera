"""Run from repository root with Python 3.10+, shapely>=2.1 and Pillow."""
import argparse
import csv
import gzip
import base64
import io
import json
import math
import sys
from pathlib import Path
from urllib.request import urlretrieve
from zipfile import ZipFile

import shapely as sh
from PIL import Image
from shapely.geometry import mapping, shape

raw = Path("data/raw")
raw.mkdir(parents=True, exist_ok=True)


def progress(message):
    print(message, file=sys.stderr, flush=True)


def padded_bounds(bounds, pad):
    west, south, east, north = bounds
    return [max(-180, west-pad), max(-85, south-pad),
            min(180, east+pad), min(85, north+pad)]


def fetch(name, url):
    path = raw / name
    if not path.exists():
        progress(f"Downloading {name} ...")
        temp = path.with_suffix(path.suffix + ".part")
        urlretrieve(url, temp)
        temp.replace(path)
    return path


def natural(name):
    path = fetch(name+".geojson", f"https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_{name}.geojson")
    return json.loads(path.read_bytes())["features"]


def parts(g, kind):
    if g.is_empty:
        return
    if g.geom_type == kind:
        yield g
    for part in getattr(g, "geoms", ()):
        yield from parts(part, kind)


def clip(f, props, window, mask=None, line=False):
    g = shape(f["geometry"])
    if not window.intersects(g):
        return
    if not g.is_valid:
        g = sh.make_valid(g)
    g = sh.set_precision(g.intersection(window), .001)
    if mask is not None:
        nearby = mask.query(g)
        if not len(nearby):
            return
        g = sh.intersection(g, sh.union_all(mask.geometries.take(nearby)))
    for part in parts(g, "LineString" if line else "Polygon"):
        part = sh.orient_polygons(part, exterior_cw=True)
        yield dict(type="Feature", properties=props, geometry=mapping(part))


def shade(bounds):
    archive = fetch("shade.zip", "https://naturalearth.s3.amazonaws.com/50m_raster/GRAY_50M_SR_OB.zip")
    with ZipFile(archive) as z:
        im = Image.open(io.BytesIO(z.read("GRAY_50M_SR_OB.tif")))
        a, b, c, d = bounds
        from math import floor, ceil
        x, y, u, v = floor((180+a)*30), floor((90-d)*30), ceil((180+c)*30), ceil((90-b)*30)
        buf = io.BytesIO()
        im.crop((x, y, u, v)).save(buf, format="PNG")
        return dict(origin=[x, y], png=base64.b64encode(buf.getvalue()).decode())



GEONAMES = "GeoNames (CC BY 4.0)"
PLEIADES = "Pleiades (CC BY 3.0)"
WAR = "The War Atlas (CC BY 4.0)"
CURATED = "CartoEra (MIT)"


def point(lon, lat, bounds):
    try:
        x, y = float(lon), float(lat)
    except (TypeError, ValueError):
        return
    a, b, c, d = bounds
    if a <= x <= c and b <= y <= d:
        return [x, y]


def interval(row):
    return {key: int(row[field]) for key, field in
            [('fromYear', 'minDate'), ('toYear', 'maxDate')] if row[field]}


def classical_rows(kind):
    name = f"pleiades-{kind}-latest.csv.gz"
    path = fetch(name, "https://atlantides.org/downloads/pleiades/dumps/" + name)
    with gzip.open(path, "rt", encoding="utf-8-sig", newline="") as stream:
        yield from csv.DictReader(stream)


def gazetteer(bounds, years, pleiades=True):
    progress("Reading GeoNames cities ...")
    cities = fetch("cities15000.zip", "https://download.geonames.org/export/dump/cities15000.zip")
    places = {}
    with ZipFile(cities) as archive, archive.open("cities15000.txt") as stream:
        for line in stream:
            r = line.decode().split("\t")
            coords = point(r[5], r[4], bounds)
            if coords:
                places[r[0]] = dict(id="geonames:" + r[0], name=r[1], coords=coords,
                                    countryCode=r[8], population=int(r[14] or 0),
                                    alternateNames=sorted(set([r[2], *r[3].split(",")]) - {"", r[1]}),
                                    source=GEONAMES)
    links = {}
    curated = Path(__file__).resolve().parents[1] / "curated/historical-names.json"
    for row in json.loads(curated.read_bytes())["places"]:
        if "geonames" in row:
            place = places.get(row["geonames"])
            if not place:
                continue
            place["source"] += " + " + CURATED
        elif point(*row["coords"], bounds):
            place = places[row["id"]] = dict(id=row["id"], coords=row["coords"], source=CURATED)
        else:
            continue
        local = row["localizedNames"]
        if "name" in place and place["name"] != local["en"]:
            place["alternateNames"].append(place["name"])
        place.update(name=local["en"], localizedNames=local, names=[])
        for entry in row.get("names", []):
            dates = {k: entry[k] for k in ("fromYear", "toYear") if k in entry}
            for lang in local:
                place["names"].append(dict(lang=lang, text=entry[lang], preferred=True,
                                           usage="period" if dates else "original", **dates))
        for pid in row.get("pleiades", []):
            links[pid] = place
    if pleiades:
        progress("Joining Pleiades places and names ...")
        selected = {}
        for r in classical_rows("places"):
            coords = point(r["reprLong"], r["reprLat"], bounds)
            dates = interval(r)
            if not coords or not any(dates.get("fromYear", -math.inf) <= y <= dates.get("toYear", math.inf)
                                     for y in years):
                continue
            pid = r["id"]
            key = "pleiades:" + pid
            if pid in links:
                place = links[pid]
                if PLEIADES not in place["source"]:
                    place["source"] += " + " + PLEIADES
                place.setdefault("classicalSites", []).append(dict(id=key, name=r["title"], coords=coords, **dates))
                place["alternateNames"].append(r["title"])
            else:
                place = places[key] = dict(id=key, name=r["title"], names=[], source=PLEIADES,
                                           coords=coords, **dates)
            selected[pid] = place
        for r in classical_rows("names"):
            pid = r["pid"].split("/")[-1]
            if pid in selected:
                variants = [r["nameAttested"], *r["nameTransliterated"].split(", ")]
                for text in dict.fromkeys(variants):
                    if text:
                        selected[pid]["names"].append(dict(text=text, lang=r["nameLanguage"] or "und",
                                                           usage="original", source="pleiades:" + pid,
                                                           **interval(r)))
    return list(places.values())


def battles(bounds, years, radius):
    progress("Filtering The War Atlas battles ...")
    path = fetch("battles.csv", "https://raw.githubusercontent.com/Purcell-Analytics/war_atlas_data/HEAD/battles.csv")
    targets = [y + (y < 0) for y in years]
    with path.open(encoding="utf-8-sig", newline="") as stream:
        for r in csv.DictReader(stream):
            coords = point(r["lng"], r["lat"], bounds)
            if coords and r["year"]:
                year = int(r["year"])
                if year and any(abs(year + (year < 0) - t) <= radius for t in targets):
                    yield dict(id=r["slug"], name=r["title"], year=year, war=r["war_slug"],
                               coords=coords, precision=r["coord_precision"], source=WAR)


def write_split(pack, out):
    def write(path, value):
        path.write_text(json.dumps(value, ensure_ascii=False, allow_nan=False,
                                   separators=(",", ":")), encoding="utf8")

    (out / "polities").mkdir(parents=True, exist_ok=True)
    metadata = dict(pack)
    slices = metadata.pop("polities")
    for year, rows in slices.items():
        write(out / "polities" / f"{int(year)}.json", rows)
    for key in ("land", "lakes", "rivers", "shade", "places", "events"):
        write(out / f"{key}.json", metadata.pop(key, None))
    write(out / "manifest.json", {"format": "cartoera-split-v1",
                                  "metadata": metadata, "years": list(map(int, slices))})


def build(years, bounds, out, pad=15, pleiades=True, include_battles=True, radius=5, split=False):
    physical = padded_bounds(bounds, pad)
    progress(f"Cropping relief to {physical} ...")
    basemap = sh.box(*physical)
    window = sh.box(*bounds)
    pack = dict(source="Cliopatria", basemapSource="Natural Earth 50m (Public Domain)", bbox=bounds, polities={y: [] for y in years}, places=[], shade=shade(physical))
    for key, name in dict(land="land", lakes="lakes", rivers="rivers_lake_centerlines").items():
        progress(f"Clipping {key} ...")
        pack[key] = [part for f in natural(name) for part in clip(
            f, {"rank": f["properties"].get("scalerank", 0)}, basemap, line=key == "rivers")]
    mask = sh.STRtree([sh.set_precision(shape(f["geometry"]), .001) for f in pack["land"]])
    pack["places"] = gazetteer(physical, years, pleiades)
    pack["events"] = list(battles(bounds, years, radius)) if include_battles else []
    progress(f"Selected {len(pack['places'])} places and {len(pack['events'])} battles")
    archive = fetch("cliopatria.geojson.zip", "https://raw.githubusercontent.com/Seshat-Global-History-Databank/cliopatria/04b4e06bb4cce4f4834a057efbd23d4453619256/cliopatria.geojson.zip")
    progress("Clipping polities for years " + ", ".join(map(str, years)) + " ...")
    with ZipFile(archive).open("cliopatria.geojson") as stream:
        for line in stream:
            if not line.startswith(b'{ "type": "Feature"'):
                continue
            f = json.loads(line.rstrip(b", \r\n"))
            p = f["properties"]
            dates = [y for y in years if p["FromYear"] <= y <= p["ToYear"]]
            if dates and f["geometry"]:
                rows = list(clip(f, {"Name": p["Name"]}, window, mask))
                for y in dates:
                    pack["polities"][y].extend(rows)
    out.mkdir(exist_ok=True, parents=True)
    if split:
        write_split(pack, out)
        progress(f"Built {out / 'manifest.json'}")
        return
    path = out / "pack.json"
    progress(f"Writing pack manifest {path} ...")
    path.write_text(json.dumps(pack, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf8")
    for year, rows in pack["polities"].items():
        names = {row["properties"]["Name"] for row in rows}
        print(f"{year}: {len(names)} distinct polity names, {len(rows)} polygons", flush=True)
    print(f"Built {path.resolve()} ({path.stat().st_size:,} bytes)", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--split", action="store_true", help="Write lazy JSON chunks into a separate output directory")
    parser.add_argument("--years", required=True)
    parser.add_argument("--bbox", default="-180,-85,180,85")
    parser.add_argument("--pad", type=float, default=15,
                        help="Extra degrees around physical layers (default: 15)")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--no-pleiades", action="store_true")
    parser.add_argument("--no-battles", action="store_true")
    parser.add_argument("--event-window", type=int, default=5)
    args = parser.parse_args([v if not v.startswith("-") or v.startswith("--") or "," not in v else " "+v for v in sys.argv[1:]])
    a, b, c, d = map(float, args.bbox.split(","))
    if not (-180 <= a < c <= 180 and -85 <= b < d <= 85):
        parser.error("Expected west,south,east,north within -180,-85,180,85")
    if not math.isfinite(args.pad) or args.pad < 0:
        parser.error("--pad must be a finite nonnegative number")
    if args.event_window < 0:
        parser.error("Expected nonnegative --event-window")
    build(sorted(set(map(int, args.years.split(",")))), [a, b, c, d], args.out, args.pad,
          not args.no_pleiades, not args.no_battles, args.event_window, args.split)

