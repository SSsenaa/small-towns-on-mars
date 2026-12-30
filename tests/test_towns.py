"""Checks on the town list. Run: python -m pytest"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from towns import COUNTRY, towns  # noqa: E402

ROWS = towns()
BY_NAME = {t["name"]: t for t in ROWS}


def test_page_uses_the_current_list():
    assert json.loads((ROOT / "docs" / "towns.json").read_text(encoding="utf-8")) == ROWS


def test_known_craters():
    jezero = BY_NAME["Jezero"]                     # landing site of Perseverance: 18.4 N, 77.7 E
    assert abs(jezero["lat"] - 18.4) < 0.3 and abs(jezero["lon"] - 77.7) < 0.3
    assert jezero["country"] == "Bosnia and Herzegovina"
    assert BY_NAME["Tarsus"]["country"] == "Türkiye"


def test_people_and_launch_sites_are_left_out():
    assert not {"Gale", "Antoniadi", "Schiaparelli", "Baykonyr", "Houston"} & BY_NAME.keys()


def test_values_are_sensible():
    assert len({t["id"] for t in ROWS}) == len(ROWS)
    for t in ROWS:
        assert -90 <= t["lat"] <= 90 and -180 <= t["lon"] < 180
        assert 0 < t["km"] < 100 and 1950 < t["year"] < 2030
        assert t["country"] and t["country"] not in COUNTRY
        assert "\ufffd" not in t["name"] + t["origin"]
