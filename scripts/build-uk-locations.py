"""Build uk_locations from the ONS Index of Place Names and the National Statistics Postcode Lookup.

Sources, both Open Government Licence:
- Index of Place Names (July 2024) in Great Britain
- National Statistics Postcode Lookup (August 2024)
- Major Towns and Cities (December 2015) names, fetched by the caller into a text file
"""

from __future__ import annotations

import csv
import json
import math
import sys
import zipfile
from collections import defaultdict

NULL_CODES = {"", "E99999999", "S99999999", "W99999999", "N99999999", "L99999999"}
COUNTRIES = {
    "E92000001": "England",
    "W92000004": "Wales",
    "S92000003": "Scotland",
    "N92000002": "Northern Ireland",
}
LONDON_REGION = "E12000007"


def km2(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    x = (lon1 - lon2) * 111.32 * math.cos(math.radians((lat1 + lat2) / 2))
    y = (lat1 - lat2) * 110.57
    return x * x + y * y


def load_ipn(path: str):
    regions: dict[str, str] = {}
    counties: dict[str, str] = {}
    bua_names: dict[str, str] = {}
    london_lads: set[str] = set()
    places: list[dict] = []
    with open(path, encoding="latin-1", newline="") as handle:
        for row in csv.DictReader(handle):
            if row["rgn23cd"] and row["rgn23nm"]:
                regions[row["rgn23cd"]] = row["rgn23nm"]
            if row["cty23cd"] and row["cty23nm"] and row["cty23cd"] not in NULL_CODES:
                counties[row["cty23cd"]] = row["cty23nm"]
            kind = row["descnm"]
            if kind == "LONB":
                london_lads.add(row["place23nm"])
            if kind == "BUA" and row["bua22cd"] and row["bua22cd"] not in bua_names:
                bua_names[row["bua22cd"]] = row["place23nm"]
            if kind not in {"BUA", "LOC"}:
                continue
            try:
                lat = float(row["lat"])
                lon = float(row["long"])
            except ValueError:
                continue
            places.append(
                {
                    "name": row["place23nm"].strip(),
                    "kind": kind,
                    "lat": lat,
                    "lon": lon,
                    "country": row["ctry23nm"],
                    "region": row["rgn23nm"],
                    "county": row["cty23nm"],
                    "lad": row["lad23nm"],
                    "bua": row["bua22cd"],
                }
            )
    return regions, counties, bua_names, london_lads, places


def scottish_cities(places: list[dict]) -> set[str]:
    lads: dict[str, set[str]] = defaultdict(set)
    for place in places:
        if place["kind"] == "BUA" and place["country"] == "Scotland" and place["bua"]:
            lads[place["name"]].add(place["lad"])
    chosen = set()
    for name, areas in lads.items():
        if len(areas) >= 3 or any("City" in lad for lad in areas):
            chosen.add(name)
    return chosen


def anchors(places: list[dict], major: set[str], scottish: set[str]):
    buckets: dict[str, list[tuple[float, float]]] = defaultdict(list)
    london: list[tuple[float, float]] = []
    for place in places:
        if place["kind"] == "LONB":
            continue
        if place["region"] == "London" and place["kind"] == "LOC" and place["name"] == "London":
            london.append((place["lat"], place["lon"]))
        if place["kind"] != "BUA":
            continue
        if place["name"] in major or place["name"] in scottish:
            buckets[place["name"]].append((place["lat"], place["lon"]))
    points = []
    for name, coords in buckets.items():
        lat = sum(item[0] for item in coords) / len(coords)
        lon = sum(item[1] for item in coords) / len(coords)
        country = "Scotland" if name in scottish else ""
        points.append({"name": name, "lat": lat, "lon": lon, "radius": 32 if name == "London" else 15, "country": country})
    if london and not any(item["name"] == "London" for item in points):
        points.append({"name": "London", "lat": sum(i[0] for i in london) / len(london), "lon": sum(i[1] for i in london) / len(london), "radius": 32, "country": "England"})
    elif any(item["name"] == "London" for item in points) and london:
        item = next(item for item in points if item["name"] == "London")
        item["lat"] = sum(i[0] for i in london) / len(london)
        item["lon"] = sum(i[1] for i in london) / len(london)
        item["radius"] = 32
    return points


def localities(places):
    return [place for place in places if place["kind"] == "LOC"]


def cell(lat: float, lon: float) -> tuple[int, int]:
    return (round(lat / 0.02), round(lon / 0.02))


def nearest_area(lat: float, lon: float, grid: dict) -> str | None:
    cx, cy = cell(lat, lon)
    best = None
    best_d = 2.2 ** 2
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for place in grid.get((cx + dx, cy + dy), ()):
                distance = km2(lat, lon, place["lat"], place["lon"])
                if distance < best_d:
                    best = place["name"]
                    best_d = distance
    return best


def nearest_city(lat: float, lon: float, city_points: list[dict]) -> str | None:
    best = None
    best_d = None
    for city in city_points:
        distance = km2(lat, lon, city["lat"], city["lon"])
        if distance <= city["radius"] ** 2 and (best_d is None or distance < best_d):
            best = city["name"]
            best_d = distance
    return best


def main() -> None:
    ipn_path, nspl_zip, towns_path, out_path = sys.argv[1:5]
    major = {line.strip() for line in open(towns_path, encoding="utf-8") if line.strip()}
    regions, counties, bua_names, _london_lads, places = load_ipn(ipn_path)
    scottish = scottish_cities(places)
    city_points = anchors(places, major, scottish)
    city_names = {item["name"] for item in city_points}
    places_loc = localities(places)
    grid: dict[tuple[int, int], list] = defaultdict(list)
    for place in places_loc:
        grid[cell(place["lat"], place["lon"])].append(place)
    print(f"cities {len(city_names)} localities {len(places_loc)} scottish {len(scottish)}", file=sys.stderr)

    groups: dict[tuple[str, str, str], list] = {}
    with zipfile.ZipFile(nspl_zip) as archive:
        files = [name for name in archive.namelist() if name.endswith(".csv") and "/Data/" in name or name.endswith(".csv") and "Data/" in name]
        files = [name for name in archive.namelist() if name.startswith("Data/multi_csv/") and name.endswith(".csv")]
        for name in files:
            with archive.open(name) as raw:
                text = (line.decode("latin-1") for line in raw)
                for row in csv.DictReader(text):
                    if row["doterm"].strip():
                        continue
                    bua_name = bua_names.get(row["bua22"], "")
                    try:
                        lat = float(row["lat"])
                        lon = float(row["long"])
                    except ValueError:
                        continue
                    if row["rgn"] == LONDON_REGION:
                        city = "London"
                    elif bua_name in city_names:
                        city = bua_name
                    else:
                        city = nearest_city(lat, lon, city_points) or ""
                        if city not in scottish and city not in major:
                            city = ""
                    if not city:
                        continue
                    parts = row["pcds"].split()
                    if not parts:
                        continue
                    district = parts[0].upper()
                    area = nearest_area(lat, lon, grid) or city
                    key = (city, area, district)
                    bucket = groups.get(key)
                    if bucket is None:
                        groups[key] = [1, lat, lon, row["ctry"], row["rgn"], row["cty"]]
                    else:
                        bucket[0] += 1
                        bucket[1] += lat
                        bucket[2] += lon

    area_counts: dict[tuple[str, str], int] = defaultdict(int)
    for (city, area, _district), (count, *_rest) in groups.items():
        area_counts[(city, area)] += count
    folded: dict[tuple[str, str, str], list] = {}
    for (city, area, district), (count, lat_sum, lon_sum, country, region, county) in groups.items():
        if count < 5:
            continue
        if area != city and area_counts[(city, area)] < 40:
            area = city
        key = (city, area, district)
        current = folded.get(key)
        if current is None:
            folded[key] = [count, lat_sum, lon_sum, country, region, county]
        else:
            current[0] += count
            current[1] += lat_sum
            current[2] += lon_sum
    rows = []
    for (city, area, district), (count, lat_sum, lon_sum, country, region, county) in folded.items():
        rows.append(
            {
                "country": COUNTRIES.get(country, ""),
                "region": regions.get(region, ""),
                "county": counties.get(county, ""),
                "city": city,
                "area": area,
                "postcode_district": district,
                "latitude": round(lat_sum / count, 5),
                "longitude": round(lon_sum / count, 5),
            }
        )
    rows.sort(key=lambda item: (item["city"], item["area"], item["postcode_district"]))
    with open(out_path, "w", encoding="utf-8") as handle:
        json.dump(rows, handle)
    print(f"rows {len(rows)}", file=sys.stderr)
    for sample in ("London", "Manchester", "Birmingham", "Edinburgh"):
        areas = sorted({item["area"] for item in rows if item["city"] == sample})
        print(sample, len(areas), ", ".join(areas[:12]), file=sys.stderr)


if __name__ == "__main__":
    main()
