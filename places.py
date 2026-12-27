"""Generate the searchable Czech municipality catalogue during installation."""
import csv
import io
import json
from collections import Counter
from pathlib import Path
from urllib.request import urlopen


def parse(raw):
    text = raw.decode("utf-8-sig").strip()
    if text.startswith(("[", "{")):
        try:
            rows = json.loads(text)
        except json.JSONDecodeError:
            rows = [json.loads(line) for line in text.splitlines()]
        if isinstance(rows,dict):
            rows = next(v for v in rows.values() if isinstance(v,list) and len(v)>1000)
    else:
        rows = csv.DictReader(io.StringIO(text),delimiter=";" if ";" in text.splitlines()[0] else ",")
    points = []
    for row in rows:
        try:
            name, district = row["obec"].strip(), row["okres"].strip()
            lat,lon = [float(str(row[k]).replace(",", ".")) for k in ("lat","lon")]
            if name and 48.5 <= lat <= 51.1 and 12 <= lon <= 18.9:
                points.append((name,district,str(row["obec_kod"]),lat,lon))
        except (ValueError,TypeError,KeyError,AttributeError):
            continue
    count = Counter(p[0] for p in points)
    pairs = Counter(p[:2] for p in points)
    result = {}
    for name,district,code,lat,lon in points:
        label = name if count[name]==1 else f"{name} · {district}"
        if pairs[name,district]>1:
            label += " " + code
        result[label] = [lat,lon]
    return result


if __name__ == "__main__":
    for ext in ("json","csv"):
        try:
            with urlopen("https://czechdatasets.com/open/obce-cr."+ext,timeout=30) as f:
                cities = parse(f.read(15000000))
            if len(cities)<6000:
                raise ValueError("Neúplný seznam obcí")
            tmp = Path("/opt/meteo/places.tmp")
            tmp.write_text(json.dumps(cities,ensure_ascii=False))
            tmp.replace("/opt/meteo/places.json")
            print("Počet obcí z RÚIAN:",len(cities))
            break
        except Exception as exc:
            print("RÚIAN",ext,exc)
    else:
        print("Nový seznam se nepodařilo načíst. Ponechávám dosavadní místa.")
