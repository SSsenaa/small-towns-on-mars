"""Download the Mars colour map (NASA Viking) and heights (NASA MOLA) and write the globe textures.

    python src/get_maps.py
"""
import io
import subprocess
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[1] / "docs" / "img"
TILES = ("https://trek.nasa.gov/tiles/Mars/EQ/Mars_Viking_MDIM21_ClrMosaic_global_232m"
         "/1.0.0/default/default028mm/{z}/{y}/{x}.jpg")
HEIGHTS = ("https://pds-geosciences.wustl.edu/mgs/mgs-m-mola-5-megdr-l3-v1/mgsl_300x"
           "/meg016/megt90n000eb.img")
DEM = OUT.parents[1] / "data" / "megt90n000eb.img"
Z = 3  # 16 x 8 tiles of 256 pixels


def get(url):
    with urllib.request.urlopen(url, timeout=60) as r:
        return r.read()


def heights():
    """33 MB, not kept in the repository. curl is used because Python rejects this server's certificate chain."""
    if not DEM.exists():
        subprocess.run(["curl", "-sf", "-o", str(DEM), HEIGHTS], check=True)
    return DEM.read_bytes()


def colour():
    cells = [(x, y) for y in range(2**Z) for x in range(2 ** (Z + 1))]
    with ThreadPoolExecutor(8) as pool:
        tiles = pool.map(lambda c: get(TILES.format(z=Z, x=c[0], y=c[1])), cells)
        world = Image.new("RGB", (256 * 2 ** (Z + 1), 256 * 2**Z))
        for (x, y), raw in zip(cells, tiles):
            world.paste(Image.open(io.BytesIO(raw)).convert("RGB"), (256 * x, 256 * y))
    world.save(OUT / "mars.jpg", quality=84, optimize=True)      # longitude -180 to 180


def normals(width=2048, strength=9.0):
    """Slopes from the height map, exaggerated so that they show on a globe."""
    h = np.frombuffer(heights(), ">i2").reshape(2880, 5760).astype(np.float32)
    h = np.roll(h, 2880, axis=1)                                # 0..360 becomes -180..180
    h = np.asarray(Image.fromarray(h).resize((width, width // 2), Image.BOX))
    step = 2 * np.pi * 3389500 / width                           # metres per pixel at the equator
    lat = np.radians(90 - (np.arange(width // 2) + 0.5) * 360 / width)
    east = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * step * np.maximum(np.cos(lat), 0.15)[:, None])
    north = -np.gradient(h, axis=0) / step
    n = np.dstack([-east * strength, -north * strength, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    Image.fromarray(((n * 0.5 + 0.5) * 255).round().astype(np.uint8)).save(
        OUT / "slopes.jpg", quality=88, optimize=True)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(2) as jobs:
        for job in (jobs.submit(colour), jobs.submit(normals)):
            job.result()
    print({p.name: p.stat().st_size for p in OUT.iterdir()})
