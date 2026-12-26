# Meteo pro Česko

Český meteogram pro široké monitory od Full HD. Výběr místa se ukládá v prohlížeči.
Přejetím přes graf se ukážou hodnoty pro danou hodinu.

## Instalace na Amazon Linux 2023 (EC2)

Použijte standardní Amazon Linux 2023 AMI se systemd a uživatelem ec2-user se sudo.
Instance potřebuje odchozí přístup k repozitářům AWS, PyPI, ČHMÚ a Open-Meteo.
U privátního repozitáře použijte na serveru Git s nastaveným SSH přístupem ke GitHubu.
V adresáři, kde ještě není složka meteo, spusťte jeden příkaz.

```bash
sudo dnf install -y git openssh-clients && git clone --depth 1 git@github.com:mart-arch/meteo.git && cd meteo && sudo bash install.sh
```

Alternativně stáhněte ZIP přes GitHub a v rozbalené složce spusťte `sudo bash install.sh`.
Instalátor přes DNF přidá Python 3.11 vedle systémového Pythonu. Vytvoří izolované
prostředí /opt/meteo/venv, z PyPI nainstaluje binární balíčky, ověří dekódování GRIB1 a GRIB2,
spustí testy,
nainstaluje aplikaci do /opt/meteo a zapne službu meteo při startu systému.
Nepotřebuje Docker, Node ani API klíč. Opakovaná instalace zachová nastavení v /etc/meteo.

Výchozí adresa je http://127.0.0.1:8080 na serveru. Z PC lze použít SSH tunel
`ssh -N -L 8080:127.0.0.1:8080 ec2-user@server` a otevřít stejnou adresu na PC.
V AWS Security Group pro tento tunel stačí SSH z vaší IP. Port 8080 veřejně neotevírejte.
Pro důvěryhodnou LAN nastavte BIND v /etc/meteo/settings na konkrétní privátní IP a port
a restartujte službu. Služba nemá přihlašování. Pro internet použijte reverzní proxy
s HTTPS a ověřením uživatele. Instalátor nemění firewall.

## Kontrola a správa

První stažení může trvat několik minut. Ve složce projektu ověřte dostupnost všech tří částí.

```bash
/opt/meteo/venv/bin/python check.py
sudo systemctl status meteo
sudo journalctl -u meteo -n 80
```

Při změně adresy předejte check.py adresu jako první argument.
Místa upravte v /etc/meteo/cities.json ve formátu `{"Brno":[49.195,16.608]}` (šířka, délka v ČR).
Poté spusťte `sudo systemctl restart meteo`. Při změně souřadnic je potřeba nový výpočet mezipaměti.
Aktualizace z gitového klonu probíhá přes `git pull --ff-only && sudo bash install.sh`.
Zastavení a vypnutí automatického startu provede `sudo systemctl disable --now meteo`.

## Zdroje a význam údajů

* [ČHMÚ ALADIN](https://opendata.chmi.cz/meteorology/weather/nwp_aladin/CZ_1km/) poskytuje
  72 hodin od začátku běhu včetně již uplynulých hodin. Zobrazuje se nejbližší bod sítě.
  Svislá čára ukazuje aktuální čas. Modrá znamená déšť, fialová sníh v mm vody za hodinu
  končící v uvedený čas. Sloupec s oběma barvami znamená oba druhy za tutéž hodinu.
  Tři vrstvy oblačnosti a samostatné celkové pokrytí v procentech. Šedé pásy označují 21–06 h.
* [ECMWF přes Open-Meteo](https://open-meteo.com/en/docs) poskytuje samostatný desetidenní
  přehled IFS. Déšť v mm, nový sníh v cm. Modely se mohou v překryvu lišit.
* [Sezónní API](https://open-meteo.com/en/docs/seasonal-forecast-api) poskytuje šest sedmidenních
  období od dneška. Průměr členů souboru porovnáváme se stejnými kalendářními dny
  [ERA5](https://open-meteo.com/en/docs/historical-weather-api) za roky 1991–2020.
  Jde o orientační regionální srovnání různých modelových sítí. Normál je odvozen z reanalýzy.
  Uvádíme týdenní průměr teploty a součet srážek včetně vodního ekvivalentu sněhu.
* Zpracovaná data ČHMÚ a Open-Meteo pod [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
  Veřejné API Open-Meteo je určeno pro nekomerční využití a má [limity](https://open-meteo.com/en/pricing).

Server kontroluje ČHMÚ každou hodinu. Novou sadu stahuje jednou pro všechna místa
(řádově 100 MB na běh). Denní přehled se obnovuje po hodině pro navštívená místa,
týdenní jednou denně. Ruční kontrola má odstup dvě minuty. Při chybě zůstanou poslední
uložené hodnoty s upozorněním. Bez záložních zdrojů. Data jsou v /var/lib/meteo.
Jeden proces Gunicorn zajišťuje jediný plánovač.

## Vývoj

`python3 -m unittest -v` a `node test_ui.js` testují výpočty a vykreslení bez připojení.
Pro test skutečných dat po instalaci slouží check.py.
