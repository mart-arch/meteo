"""One national ALADIN download per run. Longer forecasts by point."""
import bz2
import json
import os
import re
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path
from statistics import mean
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

CZ = ZoneInfo("Europe/Prague")
CACHE = Path(os.getenv("METEO_CACHE", "cache"))
CITIES = json.loads(Path(os.getenv("METEO_CITIES", "cities.json")).read_text())
BASE = "https://opendata.chmi.cz/meteorology/weather/nwp_aladin/CZ_1km/"
FIELDS = dict(temp="CLSTEMPERATURE", wind="CLSWIND_SPEED", gust="CLSRAFAL_MOD_XFU",
              direction="CLSWIND_DIREC", rain="SURFRAINFALL", snow="SURFSNOWFALL",
              low="SURFNEBUL_BASSE", mid="SURFNEBUL_MOYENN",
              high="SURFNEBUL_HAUTE", total="SURFNEBUL_TOTALE")


def fetch(url):
    with urlopen(Request(url, headers={"User-Agent": "MeteoCZ/1.0"}), timeout=80) as r:
        return r.read()


def read(key):
    try:
        return json.loads((CACHE / key).read_text())
    except FileNotFoundError:
        return {}


def save(key, data):
    CACHE.mkdir(exist_ok=True)
    tmp = CACHE / (key + ".tmp")
    tmp.write_text(json.dumps(data, allow_nan=False))
    tmp.replace(CACHE / key)


def newest(now):
    start = now.astimezone(timezone.utc)
    start = start.replace(hour=start.hour // 6 * 6, minute=0, second=0, microsecond=0)
    for n in range(4):
        run = start - timedelta(hours=6*n)
        url = BASE + run.strftime("%H/ALADCZ1K4opendata_%Y%m%d%H_")
        listing = fetch(BASE + run.strftime("%H/")).decode()
        if all(url.split("/")[-1] + f + ".grb.bz2" in listing for f in FIELDS.values()):
            return run, url
    raise ValueError("ČHMÚ dosud nezveřejnil úplnou sadu")


def decode(url, run, field):
    import eccodes as ec
    rows = {}
    indices = None
    scale = 1
    cumulative = True
    with tempfile.TemporaryFile() as fp:
        fp.write(bz2.decompress(fetch(url)))
        fp.seek(0)
        while (g := ec.codes_grib_new_from_file(fp)) is not None:
            try:
                dt = datetime.strptime("%08d%04d" % (ec.codes_get(g, "validityDate"),
                                       ec.codes_get(g, "validityTime")), "%Y%m%d%H%M")
                h = int((dt.replace(tzinfo=timezone.utc)-run).total_seconds() // 3600)
                if indices is None:
                    indices = [ec.codes_grib_find_nearest(g, lat, lon)[0]["index"]
                               for lat, lon in CITIES.values()]
                values = ec.codes_get_values(g)
                if field in ("low","mid","high","total") and values.max() > 1.05:
                    scale = .01
                if field in ("rain","snow") and h > 1 and ec.codes_get(g,"startStep") == h-1:
                    cumulative = False
                rows[h] = [float(values[i]) for i in indices]
            finally:
                ec.codes_release(g)
    if not rows:
        raise ValueError(field)
    return rows, scale, cumulative


def convert(field, data, i, h):
    rows, scale, cumulative = data
    if h not in rows:
        return None
    value = rows[h][i] * scale
    if field == "temp":
        value -= 273.15
    elif field in ("rain","snow") and cumulative:
        if h == 0 or (h > 1 and h-1 not in rows):
            return None
        value = max(0, value - (rows[h-1][i] if h-1 in rows else 0))
    elif field in ("low","mid","high","total"):
        value = min(100, max(0, value * 100))
    return round(value, 3)


def aladin(now):
    run, url = newest(now)
    if read("aladin").get("source") == [run.isoformat(), CITIES]:
        return
    fields = {k: decode(url+f+".grb.bz2", run, k) for k,f in FIELDS.items()}
    for key, (rows, _, _) in fields.items():
        if not set(range(1,73)).issubset(rows):
            raise ValueError("Neúplná hodinová data " + key)
    cities = {}
    for i, city in enumerate(CITIES):
        cities[city] = [dict(time=(run+timedelta(hours=h)).isoformat(),
                            **{k:convert(k,v,i,h) for k,v in fields.items()})
                        for h in range(73)]
    save("aladin", dict(run=run.isoformat(), cities=cities, source=[run.isoformat(), CITIES]))


def api(city, host, route, fields, **options):
    lat, lon = CITIES[city]
    params = dict(latitude=lat, longitude=lon, timezone="Europe/Prague",
                  daily=fields, **options)
    return json.loads(fetch(f"https://{host}.open-meteo.com/v1/{route}?"+urlencode(params)))["daily"]


def daily(city):
    d = api(city, "api", "forecast", "temperature_2m_max,temperature_2m_min,"
            "rain_sum,snowfall_sum,weather_code", models="ecmwf_ifs025", forecast_days=10)
    return [dict(zip(d, row)) for row in zip(*d.values())]


def ensemble(d, key):
    members = [v for k,v in d.items() if re.fullmatch(key+r"(_member\d+)?", k)]
    if not members:
        raise ValueError(key)
    return [mean(x for x in day if x is not None) for day in zip(*members)]


def normal(city, key):
    cached = read(key)
    if cached:
        return cached
    d = api(city, "archive-api", "archive", "temperature_2m_mean,precipitation_sum",
            start_date="1991-01-01", end_date="2020-12-31", models="era5")
    groups = {}
    for day,t,p in zip(d["time"],d["temperature_2m_mean"],d["precipitation_sum"]):
        if t is not None and p is not None:
            groups.setdefault(day[5:], []).append((t,p))
    if len(groups) != 366:
        raise ValueError("Neúplná klimatologie")
    values = {k:[mean(col) for col in zip(*v)] for k,v in groups.items()}
    save(key, values)
    return values


def weekly(city, key):
    d = api(city, "seasonal-api", "seasonal", "temperature_2m_mean,precipitation_sum",
            forecast_days=42)
    temps = ensemble(d,"temperature_2m_mean")
    sums = ensemble(d,"precipitation_sum")
    normals = normal(city,key)
    weeks = []
    for i in range(0,42,7):
        days = d["time"][i:i+7]
        if len(days) != 7:
            raise ValueError("Neúplný výhled")
        t,p = zip(*(normals[day[5:]] for day in days))
        weeks.append([days[0], days[-1], mean(temps[i:i+7]), mean(t),
                      sum(sums[i:i+7]), sum(p)])
    return weeks
