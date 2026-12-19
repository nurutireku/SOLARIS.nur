import json
from functools import lru_cache
from pathlib import Path


STATIC_DIR = Path(__file__).resolve().parent / "static" / "solar_system"


@lru_cache(maxsize=2)
def load_satellite_catalog():
    path = STATIC_DIR / "satellites.json"
    with path.open("r", encoding="utf-8") as source:
        records = json.load(source)
    if not isinstance(records, list):
        raise ValueError("Satellite catalog must be a JSON array")
    return records


@lru_cache(maxsize=2)
def load_satellite_details():
    path = STATIC_DIR / "satellite-details.json"
    with path.open("r", encoding="utf-8") as source:
        details = json.load(source)
    if not isinstance(details, dict):
        raise ValueError("Satellite details must be a JSON object")
    return details
