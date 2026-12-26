"""Run with python data/scripts/test_pack.py from the repository root."""
import runpy
import unittest
from pathlib import Path

import shapely as sh
from shapely.geometry import mapping, shape

clip = runpy.run_path(str(Path(__file__).with_name("build-pack.py")))["clip"]


class MaskTest(unittest.TestCase):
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
