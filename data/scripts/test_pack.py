"""Run with python data/scripts/test_pack.py from the repository root."""
import io
import json
from urllib.parse import parse_qs, urlsplit
import runpy
import tempfile
from unittest.mock import patch
from zipfile import ZipFile
import unittest
from pathlib import Path

import shapely as sh
from shapely.geometry import mapping, shape

builder = runpy.run_path(str(Path(__file__).with_name("build-pack.py")))
clip = builder["clip"]


class WikidataTest(unittest.TestCase):
    def test_batching_and_offline_reuse(self):
        requests = []

        def respond(request, timeout):
            params = parse_qs(urlsplit(request.full_url).query)
            ids = params["ids"][0].split("|")
            self.assertEqual(params["props"], ["labels|aliases"])
            self.assertIn("CartoEra", request.get_header("User-agent"))
            requests.append(len(ids))
            entities = {qid: {"labels": {"en": {"value": qid}},
                              "aliases": {"fr": [{"value": "Variant"}]}} for qid in ids}
            return io.BytesIO(json.dumps({"entities": entities}).encode())

        lookup = builder["wikidata_labels"]
        ids = [f"Q{i}" for i in range(1, 52)]
        with tempfile.TemporaryDirectory() as tmp, patch("time.sleep"), patch.dict(
                lookup.__globals__, raw=Path(tmp), urlopen=respond):
            cache = lookup(ids + ids)
            self.assertEqual(cache["Q1"], ["Q1", "Variant"])
            self.assertEqual(lookup(ids), cache)
            self.assertEqual(requests, [50, 1])


class SplitPackTest(unittest.TestCase):
    def test_split_round_trip(self):
        pack = dict(source="sample", polities={-1: [], 10: [{"id": 2}]},
                    land=[], lakes=[], rivers=[], shade=None, places=[], events=[])
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            builder["write_split"](pack, root)

            def read(name):
                return json.loads((root / f"{name}.json").read_text(encoding="utf8"))

            manifest = read("manifest")
            actual = manifest["metadata"]
            actual["polities"] = {y: read(f"polities/{y}") for y in manifest["years"]}
            for key in ("land", "lakes", "rivers", "shade", "places", "events"):
                actual[key] = read(key)
            self.assertEqual(actual, pack)


class GazetteerTest(unittest.TestCase):
    def test_curated_join_and_dates(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "cities.zip"
            with ZipFile(path, "w") as archive:
                fields = ["745044", "İstanbul", "Istanbul", "Stamboul", "41", "29",
                          "P", "PPLA", "TR", "", "", "", "", "", "100"]
                archive.writestr("alternateNamesV2.txt", "")
                archive.writestr("cities15000.txt", "\t".join(fields).encode())
            rows = dict(places=[dict(id="520985", title="Byzantium", reprLong="29",
                                     reprLat="41", minDate="-750", maxDate="640")],
                        names=[dict(pid="/places/520985", nameAttested="", nameLanguage="grc",
                                    nameTransliterated="Byzantion", minDate="-750", maxDate="640")])
            read = builder["gazetteer"]
            with patch.dict(read.__globals__, fetch=lambda *_: path, classical_rows=rows.get):
                place, = read([28, 40, 30, 42], [117])
                self.assertEqual(place["population"], 100)
                self.assertIn("Stamboul", place["alternateNames"])
                names = {n["text"]: n for n in place["names"]}
                self.assertEqual(names["Byzantion"]["toYear"], 640)
                self.assertEqual(names["君士坦丁堡"]["fromYear"], 330)
                self.assertFalse(read([0, 0, 1, 1], [117], False))

    def test_automatic_site_link_and_alternate_names(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "sample.zip"
            with ZipFile(path, "w") as archive:
                archive.writestr("cities15000.txt", "1\tNew Town\tNew Town\t\t3\t2\tP\tPPL\tXX\t\t\t\t\t\t100\n")
                archive.writestr("alternateNamesV2.txt",
                                 "1\t1\ten\tOld Town\t\t\t\t1\t1200\t1300\n"
                                 "2\t1\tru\tГород\t1\t\t\t\t\t\n")
            rows = dict(places=[dict(id="2", title="New-Tówn", featureTypes="settlement",
                                     reprLong="2.01", reprLat="3", minDate="50", maxDate="700")],
                        names=[dict(pid="/places/2", nameAttested="Urbs", nameLanguage="la",
                                    nameTransliterated="", minDate="80", maxDate="400")])
            read = builder["gazetteer"]
            with patch.dict(read.__globals__, fetch=lambda *_: path, classical_rows=rows.get):
                place, = read([1, 2, 3, 4], [100])
                self.assertEqual(place["localizedNames"]["ru"], "Город")
                self.assertEqual(place["classicalSites"][0]["id"], "pleiades:2")
                self.assertEqual(place["source"], builder["GEONAMES"] + " + " + builder["PLEIADES"])
                self.assertEqual([(n["text"], n["toYear"]) for n in place["names"]],
                                 [("Old Town", 1300), ("Urbs", 400)])

    def test_events(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "events.csv"
            path.write_text("slug,title,war_slug,year,lat,lng,coord_precision\n"
                            "a,A,w,1917,2,1,exact\nb,B,w,1918,2,1,exact\n"
                            "c,C,w,1917,,1,exact\nd,D,w,1917,2,9,exact\n")
            read = builder["battles"]
            with patch.dict(read.__globals__, fetch=lambda *_: path):
                event, = read([0, 0, 4, 4], [1912], 5)
                self.assertEqual(event["coords"], [1, 2])
                self.assertEqual(event["id"], "a")


class MaskTest(unittest.TestCase):
    def test_projection_padding(self):
        pad = builder["padded_bounds"]
        bounds = [4, 33, 37, 54]
        self.assertEqual(pad(bounds, 15), [-11, 18, 52, 69])
        self.assertEqual(pad(bounds, 0), bounds)
        self.assertEqual(pad([-175, -80, 175, 80], 15), [-180, -85, 180, 85])

    def test_coast_and_inland_border(self):
        land = sh.Polygon([(0, 0), (5, 0), (6, 5), (0, 5)])
        island = sh.box(6.1, 2, 6.2, 2.1)
        mask = sh.STRtree([land, island])
        polity = sh.Polygon([(2, 0), (7, 0), (7, 2), (6.5, 2),
                             (6.5, 5), (2, 5), (3, 3), (2, 2)])
        pieces = list(clip({"geometry": mapping(polity)}, {}, sh.box(0, 0, 10, 10), mask))
        result = sh.union_all([shape(f["geometry"]) for f in pieces])
        self.assertTrue(result.equals(polity.intersection(land).union(island)))
        self.assertTrue(all(shape(f["geometry"]).is_valid for f in pieces))


if __name__ == "__main__":
    unittest.main()
