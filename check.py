"""Check the running service without launching a second data download."""
import json
import sys
import time
from urllib.parse import urlencode
from urllib.request import urlopen

url = sys.argv[1] if len(sys.argv)>1 else "http://127.0.0.1:8080"
city = json.load(urlopen(url+"/cities",timeout=10))[0]
for _ in range(60):
    m = json.load(urlopen(url+"/forecast?"+urlencode({"city":city}),timeout=10))
    if not m["busy"]:
        break
    time.sleep(5)
print(city, m["run"], "výpadky", m["failed"])
if m["failed"] or len(m["hours"])!=73 or len(m["daily"].get("data",[]))!=10 or len(m["weekly"].get("data",[]))!=6:
    raise SystemExit("Data nejsou kompletní. Zkontrolujte sudo journalctl -u meteo -n 80")
for h in m["hours"][1:]:
    if not (-60<h["temp"]<60 and 0<=h["total"]<=100 and h["snow"]>=0 and h["rain"]>=0):
        raise SystemExit("Zkontrolujte jednotky ČHMÚ: "+str(h))
print("OK · 72 hodin, 10 dní a 6 týdnů")
