"""Download a picture of every crater and pack them into sheets of 25.

    python src/closeups.py

Pictures: THEMIS daytime infrared mosaic, 100 m per pixel (NASA / JPL / ASU), served by USGS.
Finished pictures are kept in data/closeups, so the script can be stopped and started again.
"""
import io
import math
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from PIL import Image

from towns import ROOT, towns

SERVER = "https://planetarymaps.usgs.gov/cgi-bin/mapserv?"
KEEP = ROOT / "data" / "closeups"
SIZE, GRID = 256, 5
KM_PER_DEGREE = 59.16


def view_km(t):
    """Width of the picture: about three craters wide, but never finer than the data."""
    return max(3.2 * t["km"], 26)


def fetch(t):
    path = KEEP / f"{t['id']}.jpg"
    if path.exists():
        return
    half = view_km(t) / KM_PER_DEGREE / 2
    wide = half / math.cos(math.radians(t["lat"]))
    lon = t["lon"] if abs(t["lon"]) < 90 else t["lon"] % 360   # keeps the box away from the map edge
    query = urllib.parse.urlencode({
        "map": "/maps/mars/mars_simp_cyl.map", "service": "WMS", "version": "1.1.1", "request": "GetMap",
        "layers": "THEMIS", "styles": "", "srs": "EPSG:4326", "format": "image/jpeg",
        "width": SIZE, "height": SIZE,
        "bbox": f"{lon - wide},{t['lat'] - half},{lon + wide},{t['lat'] + half}"})
    ask = urllib.request.Request(SERVER + query, headers={"User-Agent": "small-towns-on-mars"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(ask, timeout=40) as r:
                raw = r.read()
            Image.open(io.BytesIO(raw)).verify()
            path.write_bytes(raw)
            return
        except Exception as e:                                  # busy server: wait and try again
            problem = e
            time.sleep(2 * (attempt + 1))
    print("missing", t["name"], problem)


def sheets(rows):
    out = ROOT / "docs" / "img" / "closeups"
    out.mkdir(parents=True, exist_ok=True)
    for s in range(math.ceil(len(rows) / GRID**2)):
        sheet = Image.new("L", (SIZE * GRID, SIZE * GRID))
        for k, t in enumerate(rows[s * GRID**2:(s + 1) * GRID**2]):
            path = KEEP / f"{t['id']}.jpg"
            if path.exists():
                sheet.paste(Image.open(path).convert("L"), (k % GRID * SIZE, k // GRID * SIZE))
        sheet.save(out / f"{s}.jpg", quality=80, optimize=True)


if __name__ == "__main__":
    KEEP.mkdir(parents=True, exist_ok=True)
    rows = towns()
    with ThreadPoolExecutor(5) as pool:
        list(pool.map(fetch, rows))
    sheets(rows)
    print(sum((KEEP / f"{t['id']}.jpg").exists() for t in rows), "of", len(rows), "pictures")
