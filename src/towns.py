"""Read the official list of Mars names and keep the craters named after towns and villages.

    python src/towns.py          writes docs/towns.json

Source: Gazetteer of Planetary Nomenclature (IAU / USGS).
"""
import json
import re
import struct
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LIST = ROOT / "data" / "MARS_nomenclature_center_pts.zip"
PLACE = re.compile(r"\b(town|township|village|city|settlement|port|capital)\b", re.I)

# The list uses some old or mixed country names. This is the name shown on the page.
COUNTRY = {
    "Turkey": "Türkiye", "Zaire": "DR Congo", "Greek": "Greece", "Armenian": "Armenia",
    "Burma": "Myanmar", "The Netherlands (Dutch)": "Netherlands", "England": "United Kingdom",
    "Scotland": "United Kingdom", "Wales": "United Kingdom", "Great Britain": "United Kingdom",
    "Canary Is.": "Spain", "Romania (Rumania)": "Romania", "Republic of Chad": "Chad",
    "Burkina Faso (Upper Volta)": "Burkina Faso", "Republic of Korea": "South Korea",
    "Republic of Seychelles": "Seychelles", "Republic of Palau": "Palau", "Czech Republic": "Czechia",
    "Caroline Is.": "Micronesia", "Commonwealth of the Bahamas": "Bahamas", "Macedonian": "North Macedonia",
    "Democratic People's Republic of Korea": "North Korea", "Democratic Republic of the Congo": "DR Congo",
    "Marshall Is.": "Marshall Islands", "Naoero": "Nauru", "Republic of Djibouti": "Djibouti",
    "Republic of Equatorial Guinea": "Equatorial Guinea", "Republic of Guinea": "Guinea",
    "Republic of Guinea-Bissau": "Guinea-Bissau", "Republic of the Maldives": "Maldives",
    "Republic of Sao Tome and Principe": "São Tomé and Príncipe", "Reunion Island": "Réunion",
    "Republic of the Congo (Congo-Brazzaville)": "Republic of the Congo", "Tuamotu": "French Polynesia",
    "Swaziland (Eswatini)": "Eswatini", "Union of the Comoros": "Comoros", "Saint Helena Island": "Saint Helena",
    "Cape Verde": "Cabo Verde", "Ivory Coast": "Côte d'Ivoire", "Polynesia": "Solomon Islands", "Tibet": "China (Tibet)",
}


RENAMED = {"Turkey": "Türkiye", "Zaire": "DR Congo", "Burma": "Myanmar", "Swaziland": "Eswatini",
           "Macedonia": "North Macedonia", "Ethiopa": "Ethiopia"}


def read_dbf(path=LIST):
    with zipfile.ZipFile(path) as z:
        b = z.read(next(n for n in z.namelist() if n.endswith(".dbf")))
    count, start, size = struct.unpack("<IHH", b[4:12])
    fields, p = [], 32
    while b[p] != 13:
        fields.append((b[p:p + 11].split(b"\0")[0].decode(), b[p + 16]))
        p += 32
    for i in range(count):
        q, row = start + i * size + 1, {}
        for name, width in fields:
            raw = b[q:q + width].strip()
            try:
                row[name] = raw.decode("utf-8")
            except UnicodeDecodeError:
                row[name] = raw.decode("cp1252")
            q += width
        yield row


def towns():
    out = []
    for d in read_dbf():
        if not d["type"].startswith("Crater") or not PLACE.search(d["origin"]):
            continue
        origin = re.sub(r"\b(" + "|".join(RENAMED) + r")\b", lambda m: RENAMED[m[0]], d["origin"])
        lon = (float(d["center_lon"]) + 180) % 360 - 180
        out.append({
            "name": d["name"], "country": COUNTRY.get(d["ethnicity"], d["ethnicity"]),
            "origin": origin, "lat": round(float(d["center_lat"]), 3), "lon": round(lon, 3),
            "km": round(float(d["diameter"]), 1), "year": int(d["approvaldt"][:4]),
            "id": int(d["link"].rsplit("/", 1)[1]),
        })
    unique = {t["id"]: t for t in out}                          # the list has Bohar twice
    return sorted(unique.values(), key=lambda t: t["id"])


if __name__ == "__main__":
    rows = towns()
    text = "[\n" + ",\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n]\n"
    (ROOT / "docs" / "towns.json").write_text(text, encoding="utf-8")
    print(len(rows), "towns in", len({r["country"] for r in rows}), "countries and territories")
