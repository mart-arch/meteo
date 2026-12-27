"""Single Gunicorn worker, two independent update queues."""
import json
import os
import logging
import threading
import concurrent.futures
import time
from datetime import datetime
from pathlib import Path
from urllib.parse import parse_qs

from weather import CITIES, CZ, forecast, aladin, daily, weekly, read, save

active = {next(iter(CITIES)):time.time()}
busy = set()
attempts = {}
errors = {}
lock = threading.Lock()
pool = concurrent.futures.ThreadPoolExecutor(max_workers=3)


def key(city):
    return "_".join(map(str,CITIES[city]))


def task(name, fn, interval, force=False):
    with lock:
        now = time.time()
        if name in busy or now-attempts.get(name,0) < (120 if force else interval):
            return
        busy.add(name)
        attempts[name] = now
    def run():
        try:
            fn()
            errors.pop(name,None)
        except Exception:
            logging.exception("Aktualizace %s", name)
            errors[name] = True
        finally:
            with lock:
                busy.remove(name)
    pool.submit(run)


def update(city, force=False):
    k = key(city)
    task("aladin", lambda: aladin(datetime.now(CZ)), 3600, force)
    for part, fn, seconds in [
        ("day",lambda:daily(city),3600),
        ("week",lambda:weekly(city,"normal"+k),86400)
    ]:
        name = part+k
        def store(name=name, fn=fn):
            save(name,dict(data=fn(), updated=time.time()))
        if force or time.time()-read(name).get("updated",0)>=seconds:
            task(name,store,3600,force)


def scheduler():
    while True:
        for city, seen in active.copy().items():
            if time.time()-seen > 7200:
                continue
            update(city)
        time.sleep(3600)


def app(env, start_response):
    def send(data, mime="application/json", status="200 OK"):
        if mime == "application/json":
            data = json.dumps(data).encode()
        start_response(status, [("Content-Type",mime+"; charset=utf-8"),
                                ("Cache-Control","no-store"),("Content-Length",str(len(data)))])
        return [data]
    path = env["PATH_INFO"]
    if path == "/":
        return send(Path("static/index.html").read_bytes(),"text/html")
    if path == "/app.js":
        return send(Path("static/app.js").read_bytes(),"text/javascript")
    if path == "/cities":
        return send(list(CITIES))
    if path != "/forecast":
        return send({},status="404 Not Found")
    city = parse_qs(env["QUERY_STRING"]).get("city",[""])[0]
    if city not in CITIES:
        return send({},status="400 Bad Request")
    manual = env["REQUEST_METHOD"] == "POST"
    if manual and env.get("HTTP_X_METEO") != "1":
        return send({}, status="403 Forbidden")
    active[city]=time.time()
    update(city, manual)
    k = key(city)
    run, hours = forecast(city)
    names = {"ČHMÚ":"aladin","10 dní":"day"+k,"6 týdnů":"week"+k}
    return send(dict(run=run, hours=hours,
                     daily=read("day"+k), weekly=read("week"+k),
                     busy=any(n in busy for n in names.values()),
                     failed=[label for label,n in names.items() if n in errors]))


if __name__ == "server" and not os.getenv("METEO_OFFLINE"):
    threading.Thread(target=scheduler,daemon=True).start()
