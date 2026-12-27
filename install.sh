#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if (( EUID != 0 )); then exec sudo bash ./install.sh; fi
if [[ ! -d /run/systemd/system ]]; then echo "Je potřeba Linux se systemd." >&2; exit 1; fi
source /etc/os-release
if [[ "$ID" != amzn || "$VERSION_ID" != 2023 ]]; then
    echo "Instalátor je určen pro Amazon Linux 2023." >&2
    exit 1
fi
umask 022
dnf install -y ca-certificates tzdata python3.11 python3.11-pip python3.11-pip-wheel libstdc++ libgomp libgfortran
install -d /opt/meteo
/usr/bin/python3.11 -m venv /opt/meteo/venv
py=/opt/meteo/venv/bin/python
"$py" -m pip install --disable-pip-version-check --only-binary=eccodeslib,eckitlib,numpy,cffi -r requirements.txt
"$py" -m pip check
"$py" - <<'PYTHON'
import eccodes as ec
import gunicorn
import numpy
for edition in (1, 2):
    handle = ec.codes_grib_new_from_samples(f"GRIB{edition}")
    try:
        if ec.codes_get(handle, "edition") != edition or not ec.codes_get_values(handle).size:
            raise SystemExit("Chyba dekodéru GRIB")
    finally:
        ec.codes_release(handle)
print("ecCodes", ec.codes_get_api_version(), "· GRIB1 a GRIB2 OK")
PYTHON
"$py" -m unittest -v test_weather test_places
install -d /opt/meteo/static /etc/meteo
"$py" places.py
install -m 644 weather.py server.py cities.json /opt/meteo/
install -m 644 static/app.js static/index.html /opt/meteo/static/
if [[ ! -e /etc/meteo/cities.json ]]; then install -m 644 cities.json /etc/meteo/; fi
if [[ ! -e /etc/meteo/settings ]]; then
    echo 'BIND=0.0.0.0:443' > /etc/meteo/settings
elif [[ ! -f /etc/meteo/.public-v1 ]]; then
    sed -i -E 's/^BIND=(127\.0\.0\.1|0\.0\.0\.0):8080$/BIND=0.0.0.0:443/' /etc/meteo/settings
fi
touch /etc/meteo/.public-v1
install -m 644 meteo.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable meteo.service
systemctl restart meteo.service
"$py" - <<'PY'
from urllib.request import urlopen
import json,time
bind=next(line.split("=",1)[1].strip() for line in open("/etc/meteo/settings") if line.startswith("BIND="))
url="http://"+bind.replace("0.0.0.0","127.0.0.1")
for _ in range(25):
    try:
        if json.load(urlopen(url+"/cities",timeout=2)):
            print("Meteo běží na",url,"· první načtení dat může trvat několik minut.")
            if bind=="0.0.0.0:443":
                print("Z internetu otevřete http://VEŘEJNÁ-IP:443 · HTTP bez šifrování a přihlášení.")
            break
    except OSError:
        pass
    time.sleep(1)
else:
    raise SystemExit("Spuštění se nezdařilo. Zkontrolujte journalctl -u meteo -n 50")
PY
