"""From repository root, run python data/scripts/package-release-pack.py."""
import argparse
import base64
import gzip
import hashlib
import io
import json
from pathlib import Path
import runpy
import tarfile

from PIL import Image

ROOT = Path("data/cache/release-pack")
YEARS = [
    -500,-323,-200,-100,1,117,200,220,300,400,500,600,750,800,900,1000,1100,1200,
    1279,1300,1350,1400,1450,1492,1500,1550,1600,1650,1683,1690,1700,1750,1776,
    1789,1800,1812,1815,1830,1848,1860,1871,1878,1885,1900,1913,1914,1918,1919,
    1920,1930,1938,1939,1942,1945,1950,1960,1962,1975,1989,1991,1995,2000,2010,2024,
]


def package(folder):
    files = {f"{key}.json": (folder / f"{key}.json").read_bytes()
             for key in ("manifest", "land", "lakes", "rivers", "places", "events")}
    if json.loads(files["manifest.json"])["years"] != YEARS:
        raise ValueError("Unexpected release years")
    for year in YEARS:
        name = f"polities/{year}.json"
        files[name] = (folder / name).read_bytes()

    # Retain the renderer's 30 px/degree grid and reduce high-frequency noise.
    shade = json.loads((folder / "shade.json").read_bytes())
    image = Image.open(io.BytesIO(base64.b64decode(shade["png"])))
    buf = io.BytesIO()
    image.reduce(5).resize(image.size, Image.Resampling.NEAREST).save(buf, format="PNG")
    shade["png"] = base64.b64encode(buf.getvalue()).decode()
    files["shade.json"] = json.dumps(shade).encode()
    for path in (Path(__file__).with_name("ATTRIBUTION.md"), Path("LICENSE")):
        files[path.name] = path.read_text(encoding="utf8").encode()

    archive = ROOT / "cartoera-pack-global-v1.0.0.tar.gz"
    with archive.open("wb") as raw, gzip.GzipFile(filename="", fileobj=raw, mode="wb", mtime=0) as gz:
        with tarfile.open(fileobj=gz, mode="w|", format=tarfile.USTAR_FORMAT) as tar:
            for name, data in sorted(files.items()):
                info = tarfile.TarInfo(name)
                info.size = len(data)
                tar.addfile(info, io.BytesIO(data))
    checksum = hashlib.sha256(archive.read_bytes()).hexdigest() + "  " + archive.name
    (ROOT / "SHA256SUMS.txt").write_bytes((checksum + "\n").encode())
    print(checksum, archive.stat().st_size, "bytes")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--reuse-split", action="store_true", help="Repackage an existing release build")
    args = parser.parse_args()
    if not args.reuse_split:
        build = runpy.run_path(str(Path(__file__).with_name("build-pack.py")))["build"]
        build(YEARS, [-180, -60, 180, 75], ROOT / "global", pad=0, split=True, compact=True)
    package(ROOT / "global")


if __name__ == "__main__":
    main()
