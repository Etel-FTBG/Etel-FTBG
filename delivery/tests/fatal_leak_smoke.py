"""
ETEL Delivery -- audit item C5: a PHP fatal error must not tell the world what broke.

Before: the answer to a fatal error carried the PHP message and "boot.php:209" (fatal / file fields).
Now: the answer is only {"success": false, "message": "Server error", "rid": "<request id>"}. The real reason stays on the
server in client_errors (System health > page errors), tagged with the same request id, so support can find it from the
id a user reads out.

The test starts its OWN small php -S with a low memory limit and sends a 40 MB request, which makes a real fatal error
(out of memory) after boot.php is loaded. No test hook in the app code.

    python3 tests/fatal_leak_smoke.py

Needs: php. The log-row check also needs the throwaway test database (skipped without it).
"""
import json
import os
import re
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
sys.path.insert(0, HERE)
import etel_test_db  # noqa: E402

fails = []


def check(name, cond, detail=""):
    print(("  PASS  " if cond else "  FAIL  ") + name + ("" if cond else "  -> " + str(detail)[:300]))
    if not cond:
        fails.append(name)


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    p = s.getsockname()[1]
    s.close()
    return p


port = free_port()
srv = subprocess.Popen(["php", "-d", "memory_limit=16M", "-d", "post_max_size=0", "-S", "127.0.0.1:%d" % port, "-t", ROOT],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    for _ in range(40):
        try:
            urllib.request.urlopen("http://127.0.0.1:%d/api/list-zones.php" % port, timeout=2)
            break
        except urllib.error.HTTPError:
            break
        except Exception:
            time.sleep(0.25)
    body = b'{"action":"login","pad":"' + b"A" * (40 * 1024 * 1024) + b'"}'
    req = urllib.request.Request("http://127.0.0.1:%d/api/boot.php" % port, data=body, headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=90) as f:
            status, raw, hdr = f.status, f.read().decode("utf-8", "replace"), f.headers
    except urllib.error.HTTPError as e:
        status, raw, hdr = e.code, e.read().decode("utf-8", "replace"), e.headers
    print("  answer: %s %s" % (status, raw[:200]))
    try:
        data = json.loads(raw)
    except Exception:
        data = None
    check("a fatal error answers with HTTP 500 and JSON", status == 500 and isinstance(data, dict), (status, raw))
    data = data or {}
    check("success is false and the message is just 'Server error'", data.get("success") is False and data.get("message") == "Server error", data)
    check("no 'fatal' or 'file' field in the answer", "fatal" not in data and "file" not in data, sorted(data.keys()))
    check("only success, message and rid are sent", sorted(data.keys()) == ["message", "rid", "success"], sorted(data.keys()))
    low = raw.lower()
    check("no PHP message, file name, line or byte count in the answer", not any(w in low for w in ("allowed memory", ".php", "boot", "bytes", "exhausted", "/")), raw)
    rid = data.get("rid", "")
    check("the answer has a request id (12 hex characters)", bool(re.match(r"^[0-9a-f]{12}$", str(rid))), rid)
    check("the X-Request-Id header is the same id", hdr.get("X-Request-Id") == rid, hdr.get("X-Request-Id"))

    ok, why = etel_test_db.run_sql("SELECT 1")
    if not ok:
        print("  SKIP: no test database, so the log row is not checked (%s)" % why)
    elif re.match(r"^[0-9a-f]{12}$", str(rid)):
        ok, out, err = etel_test_db.query_text("SELECT message FROM client_errors WHERE rid='%s' AND app='server' LIMIT 1" % rid)
        check("the real reason is kept on the server, found by the request id", "Allowed memory" in out, out or err)
finally:
    srv.terminate()
    try:
        srv.wait(timeout=5)
    except Exception:
        srv.kill()

print("FAILED: %s" % fails if fails else "ALL PASS")
sys.exit(1 if fails else 0)
