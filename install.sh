#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if (( EUID != 0 )); then exec sudo bash ./install.sh; fi
if [[ ! -d /run/systemd/system ]]; then echo "Je potřeba Linux se systemd." >&2; exit 1; fi
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y --no-install-recommends ca-certificates tzdata python3 python3-eccodes python3-numpy gunicorn
/usr/bin/python3 -c 'import eccodes; print(eccodes.codes_get_api_version())'
/usr/bin/python3 -m unittest -v test_weather
install -d /opt/meteo/static /etc/meteo
install -m 644 weather.py server.py cities.json /opt/meteo/
install -m 644 static/app.js static/index.html /opt/meteo/static/
if [[ ! -e /etc/meteo/cities.json ]]; then install -m 644 cities.json /etc/meteo/; fi
if [[ ! -e /etc/meteo/settings ]]; then echo 'BIND=127.0.0.1:8080' > /etc/meteo/settings; fi
install -m 644 meteo.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable meteo.service
systemctl restart meteo.service
/usr/bin/python3 - <<'PY'
from urllib.request import urlopen
import json,time
bind=next(line.split("=",1)[1].strip() for line in open("/etc/meteo/settings") if line.startswith("BIND="))
url="http://"+bind.replace("0.0.0.0","127.0.0.1")
for _ in range(25):
    try:
        if json.load(urlopen(url+"/cities",timeout=2)):
            print("Meteo běží na",url,"· první načtení dat může trvat několik minut.")
            break
    except OSError:
        pass
    time.sleep(1)
else:
    raise SystemExit("Spuštění se nezdařilo. Zkontrolujte journalctl -u meteo -n 50")
PY
