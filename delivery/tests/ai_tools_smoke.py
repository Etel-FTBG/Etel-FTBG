"""
ETEL AI's link to Ride and Delivery (step A2), through the real server and a throwaway test database.

  - only a fresh pass signed with that company's own key, for that tool and those details, is accepted, once
  - the member's normal account and rules apply
  - the same trip gives the same price, the same ride row and the same refusals by the app and by ETEL AI
  - an order costs what the app charges; a changed price is shown again, never booked
Skips cleanly without a database.
"""
import hashlib
import hmac
import json
import base64
import os
import secrets
import sys
import tempfile
import time
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import etel_test_db  # noqa: E402

API_URL = os.environ.get("ETEL_API_URL", "http://127.0.0.1:8765/api/boot.php")
KEYS = {"ride": "ci_ride_pass_key_not_real_0123456789abcdef", "delivery": "ci_delivery_pass_key_not_real_012345678"}
KEYS["help"] = KEYS["delivery"]   # the Help desk is part of Delivery
SUFFIX = str(int(time.time()))
TAIL = str((int(SUFFIX) + 310000) % 900000 + 100000)
ETEL_ID = "EG-2026-" + TAIL
MEMBERS = os.path.join(tempfile.gettempdir(), "etel_ai_test_members.json")
PICK = (7.0621, 38.4764)
DROP = (7.0480, 38.4950)
PASS, FAIL = [], []


def check(name, cond, detail=""):
    (PASS if cond else FAIL).append(name)
    print(("  OK   " if cond else "  FAIL ") + name + ("" if cond else "  " + str(detail)[:400]))


def post(action, body=None, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(API_URL, data=json.dumps(dict(body or {}, action=action)).encode(), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as f:
            return f.status, json.loads(f.read().decode())
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode())
        except Exception:
            return e.code, {}


def data(r):
    return r.get("data") or {}


def sign(company, tool, args, etel_id=ETEL_ID, key=None, ts=None, nonce=None):
    raw = json.dumps(args)
    claims = {"m": etel_id, "c": company, "t": tool, "n": nonce or secrets.token_hex(16),
              "ts": int(ts if ts is not None else time.time()), "h": hashlib.sha256(raw.encode()).hexdigest()}
    body = base64.urlsafe_b64encode(json.dumps(claims).encode()).decode().rstrip("=")
    mac = hmac.new((key or KEYS.get(company, "x" * 40)).encode(), body.encode(), hashlib.sha256).hexdigest()
    return body + "." + mac, raw


def agent(company, tool, args=None, **kw):
    p, raw = sign(company, tool, args or {}, **kw)
    return post("agent_call", {"company": company, "tool": tool, "pass": p, "args": raw})


def sql(q):
    ok, err = etel_test_db.run_sql(q)
    if not ok:
        raise RuntimeError(err)


def rows(q):
    ok, out, err = etel_test_db.query_text(q)
    if not ok:
        raise RuntimeError(err)
    return [l.split("\t") for l in out.strip("\n").split("\n")] if out.strip() else []


def clear_limits():
    sql("DELETE FROM login_attempts")


def register(phone, role, name):
    clear_limits()
    s, r = post("register", {"name": name, "phone": phone, "password": "testpass123", "role": role})
    if not data(r).get("token"):
        print("register answered", s, r)
    return data(r).get("token")


def member_file(**over):
    m = {"etel_id": ETEL_ID, "phone": PHONE, "full_name": "Pass Member", "status": "active",
         "profile_limited": False, "phone_trusted": True}
    m.update(over)
    with open(MEMBERS, "w") as f:
        json.dump({ETEL_ID: m}, f)
    os.chmod(MEMBERS, 0o644)


PHONE = "+251967" + TAIL
ROW = ("SELECT pickup_lat, pickup_lng, dropoff_lat, dropoff_lng, distance_km, fare_estimate, fare_final, payment_method, status, "
       "IFNULL(vehicle_type,''), IFNULL(surge_applied,0) FROM rides WHERE id=%d")


def main():
    st, res = post("login", {"phone": "0900000000", "password": "admin1234"})
    admin = data(res).get("token")
    if not admin:
        print("SKIP: no seeded admin")
        return 0
    cust = register(PHONE, "customer", "Pass Member")
    check("the test member has a normal account", bool(cust))
    uid = int(rows("SELECT id FROM users WHERE phone='%s'" % PHONE)[0][0])
    member_file()

    print("1. The pass")
    st, r = agent("ride", "ride_status")
    check("a good pass is accepted", st == 200 and r.get("success"), (st, r))
    for name, kw in (("signed with another key", {"key": "y" * 40}),
                     ("signed with the other company's key", {"key": KEYS["delivery"]}),
                     ("too old", {"ts": time.time() - 120}),
                     ("from the future", {"ts": time.time() + 120})):
        st, r = agent("ride", "ride_status", **kw)
        check("refused: " + name, st == 401 and not r.get("success"), (st, r))
    p, raw = sign("ride", "ride_status", {})
    post("agent_call", {"company": "ride", "tool": "ride_status", "pass": p, "args": raw})
    st, r = post("agent_call", {"company": "ride", "tool": "ride_status", "pass": p, "args": raw})
    check("refused: the same pass a second time", st == 401, (st, r))
    p, raw = sign("ride", "ride_status", {})
    st, r = post("agent_call", {"company": "ride", "tool": "ride_cancel", "pass": p, "args": raw})
    check("refused: used for another tool", st == 401, (st, r))
    p, raw = sign("ride", "ride_options", {"distance_km": 2})
    st, r = post("agent_call", {"company": "ride", "tool": "ride_options", "pass": p, "args": json.dumps({"distance_km": 90})})
    check("refused: the details were changed", st == 401, (st, r))
    st, r = agent("delivery", "ride_status")
    check("refused: a tool of another company", st in (401, 403, 404), (st, r))
    st, r = agent("gebeya", "find")
    check("refused: a company with no key", st == 403, (st, r))
    st, r = agent("ride", "ride_status", etel_id="EG-2026-0000000")
    check("refused: an Etel-ID that EtelID does not know", st == 401, (st, r))
    member_file(status="suspended")
    st, r = agent("ride", "ride_status")
    check("refused: a suspended Etel-ID", st in (401, 403), (st, r))
    member_file()
    sql("UPDATE users SET active=0 WHERE id=%d" % uid)
    st, r = agent("ride", "ride_status")
    check("refused: a disabled account", st == 403, (st, r))
    sql("UPDATE users SET active=1 WHERE id=%d" % uid)
    st, r = post("agent_book_ride", {"distance_km": 2}, None)
    check("the old open actions are gone", not r.get("success") and st != 200, (st, r))

    print("2. The same trip by the app and by ETEL AI")
    clear_limits()
    st, r = agent("ride", "ride_options", {"pickup_lat": PICK[0], "pickup_lng": PICK[1], "dropoff_lat": DROP[0], "dropoff_lng": DROP[1],
                                           "destination_name": "Test place"})
    opts = data(r).get("options") or []
    st2, v = post("ride_get_vehicle_types", {}, cust)
    check("the vehicles are the server's list", [o["vehicle_type"] for o in opts] == data(v).get("vehicle_types") and opts, (r, v))
    km = data(r).get("distance_km")
    check("the price uses the road distance, like the app, not the straight line", km and km > 2.5, km)
    for o in opts:
        _, e = post("ride_estimate_fare", {"distance_km": km, "vehicle_type": o["vehicle_type"]}, cust)
        check("same price as the app: " + o["vehicle_type"], data(e).get("fare") == o["fare"], (o, e))
    vt = opts[0]["vehicle_type"]
    trip = {"pickup_lat": PICK[0], "pickup_lng": PICK[1], "dropoff_lat": DROP[0], "dropoff_lng": DROP[1], "destination_name": "Test place",
            "distance_km": km, "vehicle_type": vt}
    st, r = agent("ride", "ride_price", trip)
    q = data(r)
    check("a price with a hold time from the company", q.get("fare") == opts[0]["fare"] and q.get("quote_token") and q.get("hold_seconds", 0) > 60, r)
    st, r = agent("ride", "ride_book", dict(trip, fare=q["fare"], quote_token=q["quote_token"]))
    ai_id = data(r).get("request_id")
    check("ETEL AI books it", st == 200 and ai_id, (st, r))
    ai_row = rows(ROW % ai_id)[0] if ai_id else None
    st, r = agent("ride", "ride_book", dict(trip, fare=q["fare"], quote_token=q["quote_token"]))
    ai_refusal = (st, r.get("message"))
    st, r = post("book_ride", {"pickup_lat": PICK[0], "pickup_lng": PICK[1], "dropoff_lat": DROP[0], "dropoff_lng": DROP[1],
                               "route_km": km, "vehicle_type": vt, "payment_method": "cash", "quote_token": q["quote_token"]}, cust)
    check("one active ride: the same refusal both ways", ai_refusal == (st, r.get("message")) and st == 409, (ai_refusal, st, r))

    st, r = agent("ride", "ride_status")
    ride = data(r).get("ride") or {}
    check("the trip shows in ETEL AI", ride.get("id") == ai_id and ride.get("status") == "searching", r)
    st, m = post("my_active_ride", {}, cust)
    check("and in the Ride app", data(m).get("id") == ai_id or data(m).get("id") == str(ai_id), m)
    st, r = agent("ride", "ride_cancel", {"ride_id": ai_id, "status": "accepted"})
    check("a cancel card that is out of date cancels nothing", data(r).get("changed") is True
          and rows("SELECT status FROM rides WHERE id=%d" % ai_id)[0][0] == "searching", r)
    st, r = agent("ride", "ride_cancel", {"ride_id": ai_id, "status": "searching"})
    check("ETEL AI cancels by the app's own rule", data(r).get("cancelled") is True
          and rows("SELECT status FROM rides WHERE id=%d" % ai_id)[0][0] == "cancelled", r)

    st, r = post("book_ride", {"pickup_lat": PICK[0], "pickup_lng": PICK[1], "dropoff_lat": DROP[0], "dropoff_lng": DROP[1],
                               "route_km": km, "vehicle_type": vt, "payment_method": "cash", "quote_token": q["quote_token"]}, cust)
    app_id = data(r).get("request_id")
    check("the app books the same trip", bool(app_id), r)
    app_row = rows(ROW % app_id)[0] if app_id else None
    check("the same ride row both ways", ai_row == app_row and ai_row, (ai_row, app_row))
    check("a trip booked in the chat needs the trip PIN like any other", not rows(
        "SELECT 1 FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='ride_pin_exempt'")
        or not rows("SELECT ride_id FROM ride_pin_exempt WHERE ride_id=%d" % (ai_id or 0)))
    post("cancel_ride", {"ride_id": app_id}, cust)

    clear_limits()
    far = dict(trip, dropoff_lat=9.0, dropoff_lng=38.75, distance_km=None)
    st, r = agent("ride", "ride_options", far)
    st2, r2 = post("book_ride", {"pickup_lat": PICK[0], "pickup_lng": PICK[1], "dropoff_lat": 9.0, "dropoff_lng": 38.75,
                                 "vehicle_type": vt}, cust)
    check("a trip outside the served cities is refused both ways", not r.get("success") and not r2.get("success"), (r, r2))

    clear_limits()
    sql("UPDATE ride_fare_rules SET base_fare = base_fare + 50, min_fare = min_fare + 50, min_fare_short_trip = min_fare_short_trip + 50 "
        "WHERE vehicle_type='%s'" % vt)
    st, r = agent("ride", "ride_book", dict(trip, fare=q["fare"] - 1, quote_token=q["quote_token"]))
    check("a card with another price than the company's is not booked", data(r).get("price_changed") is True and data(r).get("fare") > q["fare"], r)
    st, r = agent("ride", "ride_book", dict(trip, fare=q["fare"], quote_token=""))
    check("without a price hold, a new price is shown instead of booking", data(r).get("price_changed") is True, r)
    st, r = agent("ride", "ride_book", dict(trip, fare=q["fare"], quote_token=q["quote_token"]))
    held = data(r).get("request_id")
    check("a held price is really the price booked", held and float(rows("SELECT fare_final FROM rides WHERE id=%d" % held)[0][0]) == q["fare"], r)
    post("cancel_ride", {"ride_id": held}, cust)
    sql("UPDATE ride_fare_rules SET base_fare = base_fare - 50, min_fare = min_fare - 50, min_fare_short_trip = min_fare_short_trip - 50 "
        "WHERE vehicle_type='%s'" % vt)

    print("3. Delivery")
    clear_limits()
    phone = "+251956" + TAIL
    post("admin_create_service_giver", {"name": "AI SG " + SUFFIX, "phone": phone, "password": "testpass123", "business_name": "AI Kitchen " + SUFFIX,
                                        "service_type": "food", "vehicle_type": "on_foot", "zone": "Mehal Ketema"}, admin)
    s, r = post("sg_login", {"phone": phone, "password": "testpass123"})
    shop = data(r).get("token")
    s, r = post("sg_add_item", {"name": "Zzshiro " + SUFFIX, "category": "food", "price": 120, "stock_quantity": 50}, shop)
    item = data(r).get("item_id")
    st, r = agent("delivery", "find_items", {"items": [{"name": "Zzshiro " + SUFFIX, "quantity": 2}]})
    found = data(r).get("items") or []
    check("items are found by name", found and int(found[0]["item_id"]) == int(item), r)
    body = {"items": [{"item_id": item, "quantity": 2}], "lat": PICK[0], "lng": PICK[1]}
    before = rows("SELECT COUNT(*) FROM orders")[0][0]
    st, r = agent("delivery", "order_quote", body)
    q = data(r)
    check("a quote makes no order", rows("SELECT COUNT(*) FROM orders")[0][0] == before, r)
    check("the quote shows shop, lines, delivery and total", q.get("shop") and q.get("items") and q.get("total") and q.get("delivery_fee") is not None, r)
    st, r = post("customer_create_order", {"items": body["items"], "to_zone": "GPS location", "customer_lat": PICK[0], "customer_lng": PICK[1],
                                          "delivery_lat": PICK[0], "delivery_lng": PICK[1], "recipient_name": "Pass Member",
                                          "recipient_phone": PHONE, "payment_method": "cash"}, cust)
    check("the quote is what the app charges", data(r).get("total") == q.get("total"), (q, r))
    before = rows("SELECT COUNT(*) FROM orders")[0][0]
    st, r = agent("delivery", "order_place", dict(body, total=q.get("total", 0) - 5))
    check("a changed total is shown again, not ordered", data(r).get("price_changed") is True and rows("SELECT COUNT(*) FROM orders")[0][0] == before, r)
    st, r = agent("delivery", "order_place", dict(body, total=q.get("total")))
    oid = data(r).get("order_id")
    check("ETEL AI places the order", bool(oid), r)
    check("paid by cash, for the member", oid and rows("SELECT customer_id, payment_method FROM orders WHERE id=%d" % int(oid))[0] == [str(uid), "cash"])
    st, r = agent("delivery", "order_status")
    check("order status", data(r).get("order", {}).get("total") == q.get("total"), r)
    sql("UPDATE items SET is_available = 0 WHERE id = %d" % int(item))
    st, r = agent("delivery", "order_quote", body)
    check("a sold-out item says so", not r.get("success") and (r.get("message") or "") and "failed" not in r.get("message", ""), r)
    sql("UPDATE items SET is_available = 1 WHERE id = %d" % int(item))
    sql("CREATE TABLE IF NOT EXISTS ride_scoped_accounts (user_id INT UNSIGNED NOT NULL PRIMARY KEY)")
    sql("INSERT INTO ride_scoped_accounts (user_id) VALUES (%d)" % uid)
    st, r = agent("delivery", "order_status")
    check("a Ride-only account cannot order", st == 403, (st, r))
    st, r = agent("ride", "ride_status")
    check("but can still use Ride", st == 200, (st, r))
    sql("DELETE FROM ride_scoped_accounts WHERE user_id=%d" % uid)
    # A3: "send this to a person" - the Help desk's own rules
    ticket = {"about": "delivery", "category": "order", "subject": "Wrong food came", "body": "I ordered shiro. I got something else.", "lang": "en"}
    st, r = agent("help", "help_send", ticket)
    ref = data(r).get("ref", "")
    check("a Help request is made, marked as from ETEL AI", ref.startswith("ET-") and rows(
        "SELECT user_id, app, category, status FROM sup_tickets WHERE ref='%s'" % ref)[0] == [str(uid), "ai", "order", "open"], r)
    check("with the words the member sent", rows("SELECT m.body FROM sup_messages m JOIN sup_tickets t ON t.id=m.ticket_id WHERE t.ref='%s'" % ref)[0]
          == ["I ordered shiro. I got something else."], ref)
    st, r = agent("help", "help_send", dict(ticket, body="x"))
    check("too little text is refused in plain words", st == 400 and "5 letters" in r.get("message", ""), r)
    st, r = agent("help", "help_send", ticket, key="k" * 40)
    check("another key cannot send one", st == 401, (st, r))
    clear_limits()
    try:
        os.unlink(MEMBERS)
    except OSError:
        pass
    print("\n%d passed, %d failed" % (len(PASS), len(FAIL)))
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
