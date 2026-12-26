"""Run from repository root with Python 3.10+, shapely>=2.1 and Pillow."""
import argparse
import base64
import io
import json
import sys
from pathlib import Path
from urllib.request import urlretrieve
from zipfile import ZipFile

import shapely as sh
from PIL import Image
from shapely.geometry import mapping, shape

raw = Path("data/raw")
raw.mkdir(parents=True, exist_ok=True)


def fetch(name, url):
    path = raw / name
    if not path.exists():
        urlretrieve(url, path)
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


def build(years, bounds, out):
    window = sh.box(*bounds)
    pack = dict(source="Cliopatria", basemapSource="Natural Earth 50m (Public Domain)", bbox=bounds, polities={y: [] for y in years}, places=[], shade=shade(bounds))
    for key, name in dict(land="land", lakes="lakes", rivers="rivers_lake_centerlines").items():
        pack[key] = [part for f in natural(name) for part in clip(
            f, {"rank": f["properties"].get("scalerank", 0)}, window, line=key == "rivers")]
    mask = sh.STRtree([sh.set_precision(shape(f["geometry"]), .001) for f in pack["land"]])
    for f in natural("populated_places_simple"):
        if window.intersects(shape(f["geometry"])):
            pack["places"].append(dict(name=f["properties"]["name"], coords=f["geometry"]["coordinates"],
                                       source="Natural Earth 50m (modern)"))
    archive = fetch("cliopatria.geojson.zip", "https://raw.githubusercontent.com/Seshat-Global-History-Databank/cliopatria/04b4e06bb4cce4f4834a057efbd23d4453619256/cliopatria.geojson.zip")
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
    (out / "pack.json").write_text(json.dumps(pack, separators=(",", ":")), encoding="utf8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--years", required=True)
    parser.add_argument("--bbox", default="-180,-90,180,90")
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args([v if not v.startswith("-") or v.startswith("--") or "," not in v else " "+v for v in sys.argv[1:]])
    a, b, c, d = map(float, args.bbox.split(","))
    if not (-180 <= a < c <= 180 and -90 <= b < d <= 90):
        parser.error("Invalid bbox")
    build(sorted(set(map(int, args.years.split(",")))), [a,b,c,d], args.out)

