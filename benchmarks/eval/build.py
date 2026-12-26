"""Use the production builder with an evaluation-only geometry profile."""
import importlib.util
import sys
from pathlib import Path

spec = importlib.util.spec_from_file_location("builder", "data/scripts/build-pack.py")
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)
clip = builder.clip


def compact(feature, props, window, mask=None, line=False):
    # Preserve small polygons. Skip the expensive coastline intersection.
    for row in clip(feature, props, window, line=line):
        if mask is not None:
            geometry = builder.shape(row["geometry"]).simplify(0.12)
            row["geometry"] = builder.mapping(geometry)
        yield row


builder.clip = compact
builder.shade = lambda bounds: None
builder.build(list(map(int, sys.argv[1:])), [-180, -60, 180, 75],
              Path("data/cache/eval-v02"), pad=0, radius=6000)
