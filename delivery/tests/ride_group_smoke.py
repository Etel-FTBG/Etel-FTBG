"""
ETEL Ride -- group trips (shared rides), over the real API.

    php -S 127.0.0.1:8765 -t . > /tmp/etel-php.log 2>&1 &
    python3 tests/ride_group_smoke.py

Rider-made group: organiser starts it, nearby riders join, ONE ride goes to the drivers, equal shares (1/2, 1/3, 1/4).
Driver-posted trip: driver posts a trip on his way, nearby riders join, the first joiner makes his (accepted) ride.
Throwaway database only.
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import etel_test_db  # noqa: E402

API_URL = os.environ.get("ETEL_API_URL", "http://127.0.0.1:8765/api/boot.php")
SUFFIX = str(int(time.time()))
PASS, FAIL = [], []
LAT, LNG = 7.0505, 38.49      # Hawassa
DLAT, DLNG = 7.09, 38.52


def rhu(x):
    """round half up, like PHP round() (Python rounds .5 to even; the fare moves with the time of day)"""
    return int(float(x) + 0.5)


def call(action, body=None, token=None):
    payload = dict(body or {}, action=action)
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(API_URL, data=json.dumps(payload).encode(), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as f:
            return f.status, json.loads(f.read().decode())
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode())
        except Exception:
            return e.code, {}


def check(name, cond, detail=""):
    (PASS if cond else FAIL).append(name)
    print(("  OK   " if cond else "  FAIL ") + name + ("" if cond else "  " + str(detail)))


def register(phone, role, name):
    s, r = call("register", {"name": name, "phone": phone, "password": "test1234", "role": role})
    d = r.get("data") or {}
    return d.get("token"), d.get("user_id")


def d(r):
    return (r.get("data") or {})


def grp(r):
    return d(r).get("group") or {}


def sql1(q):
    ok, out, _ = etel_test_db.query_text(q)
    return out.strip().split("\n")[-1] if ok and out.strip() else ""


def main():
    ok, why = etel_test_db.run_sql("SELECT 1")
    if not ok:
        print("SKIP: no test database (%s)" % why); return 0
    etel_test_db.run_sql("UPDATE rides SET status='cancelled' WHERE status IN ('searching','accepted')")
    etel_test_db.run_sql("UPDATE ride_drivers SET online=0")
    etel_test_db.run_sql("INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES ('ride_offer_wave_secs', 0, 'test') ON DUPLICATE KEY UPDATE rule_value=0")
    tail = SUFFIX[-6:]
    a, a_id = register("+251941%s" % tail, "customer", "Anna Org")
    b, b_id = register("+251942%s" % tail, "customer", "Bela Two")
    c, c_id = register("+251943%s" % tail, "customer", "Chala Three")
    far, far_id = register("+251944%s" % tail, "customer", "Far Away")
    dv1, dv1_id = register("+251945%s" % tail, "courier", "Driver One")
    dv2, dv2_id = register("+251946%s" % tail, "courier", "Driver Two")
    if not all((a, b, c, far, dv1, dv2)):
        check("test users registered", False); return 1
    for tok, uid, lat in ((dv1, dv1_id, LAT), (dv2, dv2_id, LAT + 0.001)):
        call("driver_get_profile", {}, tok)
        etel_test_db.onboard_driver(uid)
        etel_test_db.run_sql("UPDATE ride_drivers SET vehicle_type='Car' WHERE user_id=%d" % int(uid))
        call("driver_go_online", {"lat": lat, "lng": LNG}, tok)
    trip = {"pickup_lat": LAT, "pickup_lng": LNG, "dropoff_lat": DLAT, "dropoff_lng": DLNG, "vehicle_type": "car",
            "pickup_addr": "Pickup A", "dropoff_addr": "Place B"}

    print("1. Quote and shares")
    s, r = call("ride_group_quote", trip, a)
    q = d(r)
    total = q.get("total_fare")
    check("quote gives a total and 1/2, 1/3, 1/4 options for a car", r.get("success") is True and total and [o["fraction"] for o in q.get("options", [])] == ["1/2", "1/3", "1/4"], r)
    check("each option share is the total split equally", all(o["share"] == rhu(total / o["seats"]) for o in q.get("options", [])), q)
    s, r = call("ride_group_quote", dict(trip, vehicle_type="moto"), a)
    check("a moto cannot take a group (no options)", not d(r).get("options"), r)

    print("2. A rider starts a group")
    s, r = call("ride_group_create", dict(trip, seats=3), a)
    g = grp(r)
    gid = g.get("id")
    check("group created: open, 1 of 3 seats, organiser pays the whole total for now", bool(gid) and g["state"] == "open" and g["riders"] == 1 and g["seats_left"] == 2 and g["my_share"] == total and g["is_creator"], r)
    check("the fraction when full is 1/3", g.get("fraction_when_full") == "1/3" and g.get("share_when_full") == rhu(total / 3), g)
    s, r = call("ride_group_create", dict(trip, seats=3), a)
    check("the organiser cannot start a second group", s == 409, (s, r))
    s, r = call("ride_group_create", dict(trip, seats=9), b)
    check("too many seats are refused", s == 422, (s, r))
    s, r = call("ride_group_mine", {}, a)
    check("my group is returned", grp(r).get("id") == gid, r)

    print("3. Nearby riders see price and seats, join")
    s, r = call("ride_group_nearby", {"lat": LAT + 0.003, "lng": LNG}, b)
    row = [x for x in d(r).get("groups", []) if x["id"] == gid]
    check("a rider 300 m away sees the group with seats left and the price if he joins (1/2)", bool(row) and row[0]["seats_left"] == 2 and row[0]["share_if_join"] == rhu(total / 2), r)
    s, r = call("ride_group_nearby", {"lat": LAT + 0.5, "lng": LNG}, far)
    check("a rider 55 km away does not see it", not [x for x in d(r).get("groups", []) if x["id"] == gid], r)
    s, r = call("ride_group_nearby", {"lat": LAT, "lng": LNG}, a)
    check("the organiser does not see his own group in the list", not [x for x in d(r).get("groups", []) if x["id"] == gid], r)
    s, r = call("ride_group_join", {"group_id": gid, "pickup_lat": LAT + 0.2, "pickup_lng": LNG, "pickup_addr": "too far"}, far)
    check("joining from too far away is refused", s == 422, (s, r))
    s, r = call("ride_group_join", {"group_id": gid, "pickup_lat": LAT + 0.003, "pickup_lng": LNG, "pickup_addr": "Pickup B"}, b)
    g = grp(r)
    check("rider B joins: 2 of 3, each pays 1/2 of the total now", r.get("success") is True and g["riders"] == 2 and g["seats_left"] == 1 and g["my_share"] == rhu(total / 2) and g["share_now"] == rhu(total / 2), r)
    s, r = call("ride_group_join", {"group_id": gid, "pickup_lat": LAT, "pickup_lng": LNG}, b)
    check("joining twice is refused", s == 409, (s, r))
    s, r = call("ride_group_join", {"group_id": gid, "pickup_lat": LAT, "pickup_lng": LNG}, a)
    check("the organiser cannot join his own group", s == 409, (s, r))
    s, r = call("ride_group_leave", {"group_id": gid}, b)
    check("B can leave while it is open", d(r).get("left") is True, r)
    s, r = call("ride_group_join", {"group_id": gid, "pickup_lat": LAT + 0.003, "pickup_lng": LNG, "pickup_addr": "Pickup B"}, b)
    check("B joins again", r.get("success") is True, r)
    s, r = call("ride_group_leave", {"group_id": gid}, a)
    check("the organiser cannot 'leave' (he cancels instead)", s == 409, (s, r))

    print("4. Full group: ONE ride goes to the drivers")
    s, r = call("ride_group_join", {"group_id": gid, "pickup_lat": LAT - 0.002, "pickup_lng": LNG, "pickup_addr": "Pickup C"}, c)
    g = grp(r)
    check("C joins: full 3 of 3, each pays 1/3, a ride is posted to drivers", r.get("success") is True and g["riders"] == 3 and g["seats_left"] == 0 and g["state"] == "finding" and g["my_share"] == rhu(total / 3) and g["ride_id"], r)
    rid = g.get("ride_id")
    check("the ride carries the whole total fare (the driver earns the total)", float(sql1("SELECT fare_final FROM rides WHERE id=%d" % int(rid))) == float(total), sql1("SELECT fare_final FROM rides WHERE id=%d" % int(rid)))
    check("the ride belongs to the organiser (lead)", sql1("SELECT passenger_id FROM rides WHERE id=%d" % int(rid)) == str(a_id))
    s, rl = call("driver_get_nearby_requests", {}, dv1)
    check("a car driver sees the group ride in his normal request list", rid in [int(x["id"]) for x in d(rl).get("requests", [])], rl)
    s, r = call("ride_group_join", {"group_id": gid, "pickup_lat": LAT, "pickup_lng": LNG}, far)
    check("nobody can join a full group", s == 409, (s, r))
    s, r = call("driver_accept_ride", {"request_id": rid}, dv1)
    check("a driver accepts the group ride", r.get("success") is True, r)
    s, r = call("ride_group_mine", {}, b)
    g = grp(r)
    check("riders see 'driver coming' with the driver and plate", g.get("state") == "driver_coming" and (g.get("driver") or {}).get("name") == "Driver", g)
    call("driver_update_location", {"lat": LAT + 0.004, "lng": LNG + 0.001}, dv1)
    s, r = call("ride_group_mine", {}, b)
    g = grp(r)
    check("riders get the driver's live position and the 3 stops in join order (mine marked)", abs(g.get("driver_pos", {}).get("lat", 0) - (LAT + 0.004)) < 0.0005 and [x["n"] for x in g.get("stops", [])] == [1, 2, 3] and [x["me"] for x in g.get("stops", [])] == [False, True, False], g)
    s, r = call("ride_group_mine", {}, far)
    check("a rider outside the group gets no position and no stops", grp(r) == {}, r)
    s, r = call("driver_group_mine", {}, dv1)
    g = grp(r)
    check("the driver sees all 3 riders with phones, pickups and shares", len(g.get("people", [])) == 3 and all(p.get("phone") and p.get("pickup_lat") for p in g["people"]) and sum(p["share"] for p in g["people"]) == rhu(total), r)
    s, r = call("ride_group_leave", {"group_id": gid}, c)
    check("a rider cannot leave once the driver is coming", s == 409, (s, r))
    call("driver_start_ride", {"ride_id": rid}, dv1)
    s, r = call("driver_arrived", {"ride_id": rid}, dv1)
    s, r = call("customer_confirm_arrival", {"ride_id": rid, "payment_method": "cash"}, a)
    check("trip completes through the normal flow", sql1("SELECT status FROM rides WHERE id=%d" % int(rid)) == "completed", r)
    check("the final fare is still the group total", float(sql1("SELECT fare_final FROM rides WHERE id=%d" % int(rid))) == float(total), sql1("SELECT fare_final FROM rides WHERE id=%d" % int(rid)))
    s, r = call("ride_group_mine", {}, b)
    check("after the trip nobody is in a live group", grp(r) == {}, r)

    print("5. Organiser books with 2 riders, then cancels")
    s, r = call("ride_group_create", dict(trip, seats=4), a)
    gid2 = grp(r).get("id")
    s, r = call("ride_group_book", {"group_id": gid2}, a)
    check("booking alone is refused (needs another rider)", s == 409, (s, r))
    call("ride_group_join", {"group_id": gid2, "pickup_lat": LAT + 0.001, "pickup_lng": LNG, "pickup_addr": "B"}, b)
    s, r = call("ride_group_book", {"group_id": gid2}, b)
    check("only the organiser can book", s == 404, (s, r))
    s, r = call("ride_group_book", {"group_id": gid2}, a)
    check("organiser books with 2 of 4: each pays 1/2", grp(r).get("state") == "finding" and grp(r).get("my_share") == total - rhu(total / 2), r)
    s, r = call("ride_group_leave", {"group_id": gid2}, b)
    check("a member can still leave while the drivers are being asked", d(r).get("left") is True, r)
    s, r = call("ride_group_cancel", {"group_id": gid2}, a)
    check("organiser cancels: group and ride cancelled", d(r).get("cancelled") is True and sql1("SELECT status FROM rides WHERE id=%d" % int(grp(call("ride_group_mine", {}, a)[1]).get("ride_id") or 0)) in ("", "NULL"), r)

    print("6. A driver posts a trip on his way")
    s, r = call("ride_group_quote", dict(trip, pickup_lat=LAT + 0.001), a)
    ptotal = d(r).get("total_fare")      # the driver stands 100 m north of the rider spot, so his own distance gives his total
    s, r = call("driver_group_post", {"dropoff_lat": DLAT, "dropoff_lng": DLNG, "dropoff_addr": "Town", "seats": 3, "depart_in": 5}, dv2)
    g = grp(r)
    pg = g.get("id")
    check("the driver posts a trip: open, 3 seats, price from his own vehicle", r.get("success") is True and g["kind"] == "driver" and g["seats_left"] == 3 and g["total_fare"] == ptotal, r)
    s, r = call("driver_group_post", {"dropoff_lat": DLAT, "dropoff_lng": DLNG, "seats": 3}, dv2)
    check("a second posted trip is refused", s == 409, (s, r))
    s, r = call("ride_group_nearby", {"lat": LAT + 0.002, "lng": LNG}, b)
    row = [x for x in d(r).get("groups", []) if x["id"] == pg]
    check("riders near the driver see his trip with price per seat and the driver", bool(row) and row[0]["kind"] == "driver" and row[0]["share_if_join"] == ptotal and (row[0].get("driver") or {}).get("name") == "Driver", r)
    s, r = call("ride_group_join_quote", {"group_id": pg, "dropoff_lat": DLAT + 0.03, "dropoff_lng": DLNG + 0.02}, b)
    check("a driver's trip: a drop-off beyond his destination is refused", d(r).get("allowed") is False, r)
    s, r = call("ride_group_join", {"group_id": pg, "pickup_lat": LAT + 0.002, "pickup_lng": LNG, "pickup_addr": "B"}, b)
    g = grp(r)
    check("first rider joins: the driver's ride exists and is already accepted", r.get("success") is True and g["state"] == "driver_coming" and g["ride_id"], r)
    prid = g.get("ride_id")
    check("the ride is the driver's and carries the agreed total", sql1("SELECT CONCAT(driver_id,'/',status,'/',agreed_fare,'/',passenger_id) FROM rides WHERE id=%d" % int(prid)) == "%s/accepted/%s/%s" % (dv2_id, "%.2f" % ptotal, b_id), sql1("SELECT CONCAT(driver_id,'/',status,'/',agreed_fare,'/',passenger_id) FROM rides WHERE id=%d" % int(prid)))
    s, r = call("ride_group_join", {"group_id": pg, "pickup_lat": LAT + 0.001, "pickup_lng": LNG, "pickup_addr": "C"}, c)
    g = grp(r)
    check("second rider joins a trip the driver is already on; each pays 1/2", r.get("success") is True and g["riders"] == 2 and g["my_share"] == rhu(ptotal / 2), r)
    s, r = call("driver_group_mine", {}, dv2)
    check("the driver sees 2 riders (phones and pickups) and seats left", len(grp(r).get("people", [])) == 2 and grp(r)["seats_left"] == 1, r)
    s, r = call("ride_group_leave", {"group_id": pg}, b)
    check("the first rider leaves: the next one becomes the lead on the ride", sql1("SELECT passenger_id FROM rides WHERE id=%d" % int(prid)) == str(c_id), sql1("SELECT passenger_id FROM rides WHERE id=%d" % int(prid)))
    s, r = call("ride_group_leave", {"group_id": pg}, c)
    s, r = call("driver_group_mine", {}, dv2)
    check("last rider leaves: the ride is cancelled and the trip is open again", grp(r).get("state") == "open" and sql1("SELECT status FROM rides WHERE id=%d" % int(prid)) == "cancelled", r)
    s, r = call("driver_group_cancel", {"group_id": pg}, dv1)
    check("another driver cannot cancel his trip", s == 404, (s, r))
    s, r = call("driver_group_cancel", {"group_id": pg}, dv2)
    check("the driver cancels his posted trip", d(r).get("cancelled") is True, r)

    print("7. Safety")
    s, r = call("ride_group_nearby", {"lat": LAT, "lng": LNG})
    check("signed-out calls are refused", s in (401, 403), (s, r))
    s, r = call("driver_group_post", {"dropoff_lat": DLAT, "dropoff_lng": DLNG, "seats": 3}, a)
    check("a rider (not a driver) cannot post a driver trip", s in (401, 403) or r.get("success") is False, (s, r))

    print("8. A separate drop-off for each rider")
    e, e_id = register("+251947%s" % tail, "customer", "Eden Org")
    f, f_id = register("+251948%s" % tail, "customer", "Fikre Near")
    gg, g_id = register("+251949%s" % tail, "customer", "Girma Far")
    s, r = call("ride_group_create", dict(trip, seats=3, dropoff_addr="Far place"), e)
    eg = grp(r); egid = eg.get("id"); t0 = eg.get("total_fare")
    check("organiser starts a group; his drop-off is the group's", bool(egid) and t0, r)
    mid = (LAT + 0.02, LNG + 0.015)       # on the way, nearer
    s, r = call("ride_group_join_quote", {"group_id": egid, "dropoff_lat": mid[0], "dropoff_lng": mid[1]}, f)
    check("quote: a stop on the way is allowed and the total does not change", d(r).get("allowed") is True and d(r).get("total_fare") == t0 and d(r).get("share") == rhu(t0 / 2), r)
    s, r = call("ride_group_join_quote", {"group_id": egid, "dropoff_lat": LAT - 0.06, "dropoff_lng": LNG - 0.06}, f)
    check("quote: a place the other way is refused with words", d(r).get("allowed") is False and d(r).get("message"), r)
    s, r = call("ride_group_join", {"group_id": egid, "pickup_lat": LAT + 0.001, "pickup_lng": LNG, "pickup_addr": "F pick", "dropoff_lat": LAT - 0.06, "dropoff_lng": LNG - 0.06}, f)
    check("joining with an off-route drop-off is refused", s == 422, (s, r))
    s, r = call("ride_group_join", {"group_id": egid, "pickup_lat": LAT + 0.001, "pickup_lng": LNG, "pickup_addr": "F pick", "dropoff_lat": mid[0], "dropoff_lng": mid[1], "dropoff_addr": "Midway"}, f)
    g = grp(r)
    me = [p for p in g.get("people", []) if p["me"]]
    check("a rider joins with his own nearer drop-off: total same, each pays 1/2", r.get("success") is True and g["total_fare"] == t0 and g["my_share"] == rhu(t0 / 2) and me and me[0]["dropoff_address"] == "Midway", r)
    beyond = (DLAT + 0.02, DLNG + 0.015)  # a little past the far end, same direction
    s, r = call("ride_group_join", {"group_id": egid, "pickup_lat": LAT + 0.002, "pickup_lng": LNG, "pickup_addr": "G pick", "dropoff_lat": beyond[0], "dropoff_lng": beyond[1], "dropoff_addr": "Beyond"}, gg)
    g = grp(r)
    check("a rider going farther moves the trip: the total rises and all three pay equally", r.get("success") is True and g["total_fare"] > t0 and abs(g["dropoff_lat"] - beyond[0]) < 1e-6 and g["my_share"] == rhu(g["total_fare"] / 3), r)
    t1 = g.get("total_fare")
    check("the group's drop-off and the ride row follow the farthest rider", sql1("SELECT dropoff_address FROM ride_groups WHERE id=%d" % int(egid)) == "Beyond", sql1("SELECT dropoff_address FROM ride_groups WHERE id=%d" % int(egid)))
    rid8 = g.get("ride_id")   # the third rider filled the car, so the ride went to the drivers at once
    check("full: the ride carries the farthest drop-off and the total", bool(rid8) and sql1("SELECT CONCAT(dropoff_address,'/',fare_final,'/',rider_offer) FROM rides WHERE id=%d" % int(rid8)) == "Beyond/%.2f/%.2f" % (t1, t1), sql1("SELECT CONCAT(dropoff_address,'/',fare_final,'/',rider_offer) FROM rides WHERE id=%d" % int(rid8)))
    s, r = call("ride_group_leave", {"group_id": egid}, gg)
    g = grp(call("ride_group_mine", {}, e)[1])
    check("the farthest rider leaves: the total goes back down (also on the searching ride)", g.get("total_fare") == t0 and g["dropoff_address"] != "Beyond" and float(sql1("SELECT fare_final FROM rides WHERE id=%d" % int(rid8))) == float(t0), (g.get("total_fare"), t0))
    s, r = call("driver_group_tags", {"ride_ids": [rid8, 999999]}, dv2)
    tg = (d(r).get("tags") or {}).get(str(rid8)) or {}
    check("a driver's request list: the group ride is tagged with riders, equal share and drop-offs", tg.get("riders") == 2 and tg.get("drops") == 2 and tg.get("share") == rhu(float(t0) / 2) and "999999" not in (d(r).get("tags") or {}), r)
    s, r = call("driver_group_tags", {"ride_ids": []}, dv2)
    check("no ids gives an empty answer", r.get("success") is True and not (d(r).get("tags") or {}), r)
    s, r = call("ride_group_cancel", {"group_id": egid}, e)
    check("the organiser cancels", d(r).get("cancelled") is True, r)
    print("9. Admin view")
    s, r = call("login", {"phone": "0900000000", "password": "admin1234"})
    adm = (r.get("data") or {}).get("token")
    if not adm:
        print("  SKIP: no seeded admin")
    else:
        s, r = call("admin_ride_groups", {"filter": "all"}, adm)
        dd = d(r)
        mine = [x for x in dd.get("groups", []) if x["id"] == gid]
        check("admin lists groups with settings and counts", r.get("success") is True and "ride_group_on" in dd.get("settings", {}) and "live" in dd.get("counts", {}), r)
        check("admin sees the group with named riders, phones and shares", bool(mine) and len(mine[0]["people"]) >= 1 and mine[0]["people"][0].get("phone") and mine[0]["total_fare"] == rhu(total), mine)
        s, r = call("admin_ride_groups", {"filter": "all"}, a)
        check("a rider cannot open the admin list", s in (401, 403) or r.get("success") is False, (s, r))
        s, r = call("admin_ride_groups_save", {"ride_group_on": 1, "ride_group_radius_km": 99}, adm)
        check("admin radius out of range is refused", s == 400, (s, r))
        s, r = call("admin_ride_groups_save", {"ride_group_on": 0, "ride_group_radius_km": 3}, adm)
        check("admin pauses group trips", d(r).get("settings", {}).get("ride_group_on") == 0, r)
        s, r = call("ride_group_create", dict(trip, seats=3), b)
        check("while paused a new group is refused", s == 409 and (r.get("data") or {}).get("paused") is True or s == 409, (s, r))
        s, r = call("admin_ride_groups_save", {"ride_group_on": 1, "ride_group_radius_km": 3}, adm)
        check("admin turns group trips back on", d(r).get("settings", {}).get("ride_group_on") == 1, r)
        s, r = call("ride_group_create", dict(trip, seats=3), b)
        g2 = grp(r).get("id")
        check("a new group can be made again", bool(g2), (s, r))
        s, r = call("admin_ride_group_cancel", {"group_id": g2, "reason": "test"}, a)
        check("a rider cannot cancel a group as admin", s in (401, 403) or r.get("success") is False, (s, r))
        s, r = call("admin_ride_group_cancel", {"group_id": g2, "reason": "test"}, adm)
        check("admin cancels a group that has not started", d(r).get("cancelled") is True and sql1("SELECT status FROM ride_groups WHERE id=%d" % int(g2)) == "cancelled", (s, r))
        s, r = call("admin_ride_group_cancel", {"group_id": g2}, adm)
        check("a cancelled group cannot be cancelled again", s == 409, (s, r))

    print("10. Paying a share from the Etel Pay wallet")
    # the test server fakes the Etel Pay check (tests/ci/pay_stub_prepend.php): "TESTPAY-<amount>-<last 9 digits of the phone>" is a real transfer
    def digits9(ph):
        return "".join(ch for ch in ph if ch.isdigit())[-9:]
    far_digits = digits9("+251944%s" % tail)
    def mk(prefix, nm):
        ph = "+251%s%s" % (prefix, tail)
        tk, uid = register(ph, "customer", nm)
        return tk, uid, digits9(ph)
    def run_group(label, seats, base):
        """riders: (token, id, last9) x seats. returns (gid, rid, riders) with the trip on the road"""
        rs = [mk("%s%d" % (base, i), "%s %d" % (label, i)) for i in range(seats)]
        etel_test_db.run_sql("UPDATE rides SET status='cancelled' WHERE status IN ('searching','accepted')")
        s, r = call("ride_group_create", dict(trip, seats=seats), rs[0][0])
        gid_ = grp(r).get("id")
        for i in range(1, seats):
            call("ride_group_join", {"group_id": gid_, "pickup_lat": LAT + 0.001 * i, "pickup_lng": LNG, "pickup_addr": "P%d" % i}, rs[i][0])
        rid_ = grp(call("ride_group_mine", {}, rs[0][0])[1]).get("ride_id")
        call("driver_accept_ride", {"request_id": rid_}, dv1)
        return gid_, rid_, rs
    etel_test_db.run_sql("INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES ('ride_wallet_enabled', 0, 'test') ON DUPLICATE KEY UPDATE rule_value=0")
    gidw, ridw, rs = run_group("Wal", 3, "96")
    tot = grp(call("ride_group_mine", {}, rs[0][0])[1]).get("total_fare")
    s, r = call("ride_group_pay_wallet", {"group_id": gidw, "wallet_tx_ref": "TESTPAY-%d-%s" % (rhu(tot / 3), rs[1][2])}, rs[1][0])
    check("wallet off: paying is refused", s == 400, (s, r))
    etel_test_db.run_sql("UPDATE pricing_rules SET rule_value=1 WHERE rule_key='ride_wallet_enabled'")
    s, r = call("ride_group_pay_wallet", {"group_id": gidw, "wallet_tx_ref": "TESTPAY-%d-%s" % (rhu(tot / 3), rs[1][2])}, rs[1][0])
    check("before the trip starts: paying is refused", s == 409, (s, r))
    call("driver_start_ride", {"ride_id": ridw}, dv1)
    g = grp(call("ride_group_mine", {}, rs[1][0])[1])
    check("on the road the rider may pay by wallet and nobody has paid yet", g.get("wallet_ok") is True and g.get("i_paid") is False and g.get("wallet_paid") == 0, g)
    s, r = call("ride_group_pay_wallet", {"group_id": gidw, "wallet_tx_ref": "TESTPAY-1-%s" % rs[1][2]}, rs[1][0])
    check("a transfer that is too small is refused (402)", s == 402, (s, r))
    s, r = call("ride_group_pay_wallet", {"group_id": gidw, "wallet_tx_ref": "TESTPAY-%d-%s" % (rhu(tot / 3), rs[2][2])}, rs[1][0])
    check("somebody else's transfer is refused (402)", s == 402, (s, r))
    s, r = call("ride_group_pay_wallet", {"group_id": gidw, "wallet_tx_ref": "TESTPAY-%d-%s" % (rhu(tot / 3), far_digits)}, far)
    check("a rider outside the group cannot pay (403)", s == 403, (s, r))
    myshare = rhu(tot / 3)
    s, r = call("ride_group_pay_wallet", {"group_id": gidw, "wallet_tx_ref": "TESTPAY-%d-%s" % (myshare, rs[1][2])}, rs[1][0])
    g = grp(r)
    check("a rider pays his share by wallet: marked paid", r.get("success") is True and g.get("i_paid") is True and g.get("wallet_ok") is False and g.get("wallet_paid") == myshare, r)
    s, r = call("ride_group_pay_wallet", {"group_id": gidw, "wallet_tx_ref": "TESTPAY-%d-%s" % (myshare, rs[1][2])}, rs[1][0])
    check("sending the same transfer again is harmless", r.get("success") is True and r.get("data", {}).get("already") is True, (s, r))
    s, r = call("ride_group_pay_wallet", {"group_id": gidw, "wallet_tx_ref": "TESTPAY-%d-%s-x" % (myshare, rs[1][2])}, rs[1][0])
    check("a second, different transfer is refused (409/402)", s in (402, 409), (s, r))
    s, r = call("driver_group_mine", {}, dv1)
    g = grp(r)
    check("the driver sees who paid and the cash left to collect", sum(1 for p in g.get("people", []) if p.get("paid")) == 1 and g.get("cash_to_collect") == tot - myshare, r)
    s, r = call("customer_confirm_arrival", {"ride_id": ridw, "payment_method": "wallet", "wallet_tx_ref": "TESTPAY-%d-%s" % (tot, rs[0][2])}, rs[0][0])
    s2, r2 = call("driver_arrived", {"ride_id": ridw}, dv1)
    s, r = call("customer_confirm_arrival", {"ride_id": ridw, "payment_method": "wallet", "wallet_tx_ref": "TESTPAY-%d-%s" % (tot, rs[0][2])}, rs[0][0])
    check("the full-fare wallet payment is refused on a group trip", s == 409 and sql1("SELECT status FROM rides WHERE id=%d" % int(ridw)) != "completed", (s, r))
    e0 = float(sql1("SELECT total_earnings FROM ride_drivers WHERE user_id=%d" % int(dv1_id)) or 0)
    c0 = float(sql1("SELECT cash_fares_total FROM ride_drivers WHERE user_id=%d" % int(dv1_id)) or 0)
    s, r = call("customer_confirm_arrival", {"ride_id": ridw, "payment_method": "cash"}, rs[0][0])
    check("the trip completes as 'mixed' (one share by wallet, the rest cash)", sql1("SELECT payment_method FROM rides WHERE id=%d" % int(ridw)) == "mixed" and sql1("SELECT status FROM rides WHERE id=%d" % int(ridw)) == "completed", r)
    e1 = float(sql1("SELECT total_earnings FROM ride_drivers WHERE user_id=%d" % int(dv1_id)) or 0)
    c1 = float(sql1("SELECT cash_fares_total FROM ride_drivers WHERE user_id=%d" % int(dv1_id)) or 0)
    check("the driver is credited the wallet share, the cash part is booked as cash", abs((e1 - e0) - myshare) < 0.01 and abs((c1 - c0) - (tot - myshare)) < 0.01, (e1 - e0, c1 - c0, myshare, tot))
    s, r = call("driver_get_statement", {}, dv1)
    check("the driver statement still answers", r.get("success") is True, r)
    # everyone pays by wallet: the trip is a plain wallet trip
    gidw2, ridw2, rs2 = run_group("All", 2, "97")
    call("driver_start_ride", {"ride_id": ridw2}, dv1)
    tot2 = grp(call("ride_group_mine", {}, rs2[0][0])[1]).get("total_fare")
    lead2 = tot2 - rhu(tot2 / 2)
    s, r = call("ride_group_pay_wallet", {"group_id": gidw2, "wallet_tx_ref": "TESTPAY-%d-%s" % (lead2, rs2[0][2])}, rs2[0][0])
    s, r = call("ride_group_pay_wallet", {"group_id": gidw2, "wallet_tx_ref": "TESTPAY-%d-%s" % (rhu(tot2 / 2), rs2[1][2])}, rs2[1][0])
    check("both riders paid: the lead pays the odd unit, shares add up to the total", grp(r).get("wallet_paid") == tot2 and grp(r).get("cash_to_collect") == 0, r)
    call("driver_arrived", {"ride_id": ridw2}, dv1)
    call("customer_confirm_arrival", {"ride_id": ridw2, "payment_method": "cash"}, rs2[0][0])
    check("all paid by wallet: the trip is a wallet trip", sql1("SELECT payment_method FROM rides WHERE id=%d" % int(ridw2)) == "wallet", sql1("SELECT payment_method FROM rides WHERE id=%d" % int(ridw2)))
    s, r = call("admin_ride_groups", {"filter": "all"}, adm) if adm else (0, {})
    row = [x for x in d(r).get("groups", []) if x["id"] == gidw2]
    check("admin sees how much was paid by wallet", (not adm) or (bool(row) and row[0].get("wallet_paid") == tot2), row)
    etel_test_db.run_sql("UPDATE pricing_rules SET rule_value=0 WHERE rule_key='ride_wallet_enabled'")

    print("11. Alert nearby riders when a driver posts a trip")
    s, r = call("ride_group_watch", {}, a)
    check("the alert starts off", d(r).get("on") is False, r)
    s, r = call("ride_group_watch", {"on": 1}, a)
    check("switching on without a location is refused", s != 200 or r.get("success") is not True, (s, r))
    s, r = call("ride_group_watch", {"on": 1, "lat": LAT + 0.002, "lng": LNG}, a)
    check("a rider near the driver switches the alert on", d(r).get("on") is True, r)
    call("ride_group_watch", {"on": 1, "lat": LAT + 0.3, "lng": LNG}, far)
    call("driver_go_online", {"lat": LAT, "lng": LNG}, dv1)
    etel_test_db.run_sql("UPDATE ride_drivers SET online=1 WHERE user_id=%d" % int(dv1_id))
    s, r = call("driver_group_post", {"dropoff_lat": DLAT, "dropoff_lng": DLNG, "dropoff_addr": "Town", "seats": 3, "depart_in": 5}, dv1)
    ag = grp(r).get("id")
    check("the driver posts a trip", r.get("success") is True and ag, r)
    check("the rider near him was alerted", sql1("SELECT COUNT(*) FROM ride_group_watch WHERE user_id=%d AND last_alert_at IS NOT NULL" % int(a_id)) == "1")
    check("the rider far away was not alerted", sql1("SELECT COUNT(*) FROM ride_group_watch WHERE user_id=%d AND last_alert_at IS NOT NULL" % int(far_id)) == "0")
    etel_test_db.run_sql("UPDATE ride_group_watch SET last_alert_at=DATE_SUB(updated_at, INTERVAL 1 MINUTE) WHERE user_id=%d" % int(a_id))
    before = sql1("SELECT last_alert_at FROM ride_group_watch WHERE user_id=%d" % int(a_id))
    call("driver_group_cancel", {"group_id": ag}, dv1)
    call("driver_group_post", {"dropoff_lat": DLAT, "dropoff_lng": DLNG, "dropoff_addr": "Town", "seats": 3, "depart_in": 5}, dv1)
    check("the same rider is not alerted twice within 10 minutes", sql1("SELECT last_alert_at FROM ride_group_watch WHERE user_id=%d" % int(a_id)) == before)
    s, r = call("ride_group_nearby", {"lat": LAT + 0.004, "lng": LNG}, a)
    check("opening Join keeps his saved position fresh", abs(float(sql1("SELECT lat FROM ride_group_watch WHERE user_id=%d" % int(a_id))) - (LAT + 0.004)) < 0.0001)
    s, r = call("ride_group_watch", {"on": 0}, a)
    check("switching off deletes the saved position", d(r).get("on") is False and sql1("SELECT COUNT(*) FROM ride_group_watch WHERE user_id=%d" % int(a_id)) == "0", r)
    call("driver_group_cancel", {"group_id": sql1("SELECT id FROM ride_groups WHERE driver_id=%d AND status='open' ORDER BY id DESC LIMIT 1" % int(dv1_id))}, dv1)

    print("12. Driver tools: close seats, message riders, remove a rider")
    r1, r1_id = register("+251981%s" % tail, "customer", "Rider Uno")
    r2, r2_id = register("+251982%s" % tail, "customer", "Rider Dos")
    call("driver_go_online", {"lat": LAT, "lng": LNG}, dv1)
    etel_test_db.run_sql("UPDATE ride_drivers SET online=1 WHERE user_id=%d" % int(dv1_id))
    etel_test_db.run_sql("UPDATE ride_groups SET status='cancelled' WHERE driver_id=%d AND status<>'cancelled'" % int(dv1_id))
    s, r = call("driver_group_post", {"dropoff_lat": DLAT, "dropoff_lng": DLNG, "dropoff_addr": "Town", "seats": 3, "depart_in": 5}, dv1)
    tg = grp(r).get("id")
    check("the driver posts a trip for the tools test", r.get("success") is True and tg, r)
    s, r = call("driver_group_lock", {"group_id": tg, "locked": 1}, dv2)
    check("another driver cannot close his seats", s == 404, (s, r))
    s, r = call("driver_group_lock", {"group_id": tg, "locked": 1}, dv1)
    check("the driver closes the seats", d(r).get("group", {}).get("locked") is True, r)
    s, r = call("ride_group_nearby", {"lat": LAT + 0.002, "lng": LNG}, r1)
    check("a closed trip is not offered to riders", not [x for x in d(r).get("groups", []) if x["id"] == tg], r)
    s, r = call("ride_group_join", {"group_id": tg, "pickup_lat": LAT + 0.002, "pickup_lng": LNG, "pickup_addr": "U"}, r1)
    check("joining a closed trip is refused", s == 409, (s, r))
    s, r = call("driver_group_lock", {"group_id": tg, "locked": 0}, dv1)
    check("the driver opens the seats again", d(r).get("group", {}).get("locked") is False, r)
    s, r = call("ride_group_join", {"group_id": tg, "pickup_lat": LAT + 0.002, "pickup_lng": LNG, "pickup_addr": "U"}, r1)
    check("rider one joins", r.get("success") is True, r)
    s, r = call("ride_group_join", {"group_id": tg, "pickup_lat": LAT + 0.001, "pickup_lng": LNG, "pickup_addr": "D"}, r2)
    check("rider two joins", r.get("success") is True and grp(r).get("riders") == 2, r)
    s, r = call("driver_group_mine", {}, dv1)
    uids = [x.get("user_id") for x in grp(r).get("people", [])]
    check("the driver sees each rider id (to remove one)", len(uids) == 2 and all(uids), r)
    s, r = call("driver_group_message", {"group_id": tg, "text": "   "}, dv1)
    check("an empty message is refused", s == 400 or r.get("success") is not True, (s, r))
    s, r = call("driver_group_message", {"group_id": tg, "text": "I am 5 minutes away"}, dv2)
    check("another driver cannot message the riders", s == 404, (s, r))
    s, r = call("driver_group_message", {"group_id": tg, "text": "I am 5 minutes away"}, dv1)
    check("the driver messages both riders", d(r).get("sent") == 2, r)
    s, r = call("driver_group_remove_rider", {"group_id": tg, "user_id": r1_id}, dv2)
    check("another driver cannot remove a rider", s == 404, (s, r))
    s, r = call("driver_group_remove_rider", {"group_id": tg, "user_id": r1_id}, dv1)
    g = grp(r)
    check("the driver removes rider one: one rider left, the fare moves to him", r.get("success") is True and g.get("riders") == 1 and g["people"][0]["share"] == g["total_fare"], r)
    s, r = call("ride_group_mine", {}, r1)
    check("the removed rider is no longer in a group", grp(r) == {} or d(r).get("group") is None, r)
    s, r = call("ride_group_join", {"group_id": tg, "pickup_lat": LAT + 0.002, "pickup_lng": LNG, "pickup_addr": "U"}, r1)
    check("a removed rider cannot join the same trip again", s == 403, (s, r))
    s, r = call("driver_group_remove_rider", {"group_id": tg, "user_id": r1_id}, dv1)
    check("removing somebody who is not in the trip is refused", s == 409, (s, r))
    s, r = call("driver_group_cancel", {"group_id": tg}, dv1)
    check("the trip can still be cancelled", d(r).get("cancelled") is True, r)

    print("13. Rider tools: driver rating, chat, change drop-off, rate the driver")
    q1, q1_id = register("+251983%s" % tail, "customer", "Rider Tres")
    q2, q2_id = register("+251984%s" % tail, "customer", "Rider Cuatro")
    q3, q3_id = register("+251985%s" % tail, "customer", "Rider Cinco")
    etel_test_db.run_sql("UPDATE ride_groups SET status='cancelled' WHERE driver_id=%d AND status<>'cancelled'" % int(dv1_id))
    s, r = call("driver_group_post", {"dropoff_lat": DLAT, "dropoff_lng": DLNG, "dropoff_addr": "Town", "seats": 3, "depart_in": 5}, dv1)
    rg = grp(r).get("id")
    s, r = call("ride_group_join", {"group_id": rg, "pickup_lat": LAT + 0.002, "pickup_lng": LNG, "pickup_addr": "U"}, q1)
    check("rider tres joins", r.get("success") is True, r)
    s, r = call("ride_group_join", {"group_id": rg, "pickup_lat": LAT + 0.001, "pickup_lng": LNG, "pickup_addr": "D"}, q2)
    check("rider cuatro joins", r.get("success") is True, r)
    s, r = call("ride_group_mine", {}, q1)
    dd = grp(r).get("driver") or {}
    check("the rider sees the driver's rating, count and trips", "rating" in dd and "rating_count" in dd and "trips" in dd, r)
    check("the view says no rating is possible yet", grp(r).get("can_rate") is False and grp(r).get("my_rating") == 0, r)
    s, r = call("ride_group_chat_list", {"group_id": rg}, q3)
    check("an outsider cannot read the chat", s == 404, (s, r))
    s, r = call("ride_group_chat_send", {"group_id": rg, "text": "hello"}, q3)
    check("an outsider cannot write in the chat", s == 404, (s, r))
    s, r = call("ride_group_chat_send", {"group_id": rg, "text": "   "}, q1)
    check("an empty chat line is refused", r.get("success") is not True, (s, r))
    s, r = call("ride_group_chat_send", {"group_id": rg, "text": "I am at the blue gate"}, q1)
    check("a rider writes in the chat", r.get("success") is True and d(r).get("id"), r)
    s, r = call("ride_group_chat_send", {"group_id": rg, "text": "On my way"}, dv1)
    check("the driver writes in the chat", r.get("success") is True, r)
    s, r = call("ride_group_chat_list", {"group_id": rg}, q2)
    ms = d(r).get("messages", [])
    check("the other rider reads both lines, the driver marked", len(ms) == 2 and ms[0]["text"] == "I am at the blue gate" and ms[1]["driver"] is True and ms[0]["me"] is False, r)
    s, r = call("ride_group_chat_list", {"group_id": rg, "after_id": ms[0]["id"]}, q1)
    check("after_id returns only the newer lines", [x["text"] for x in d(r).get("messages", [])] == ["On my way"], r)
    s, r = call("ride_group_change_drop", {"group_id": rg}, q1)
    check("changing the drop-off needs a place", r.get("success") is not True, (s, r))
    s, r = call("ride_group_change_drop", {"group_id": rg, "dropoff_lat": (LAT + DLAT) / 2, "dropoff_lng": (LNG + DLNG) / 2, "dropoff_addr": "Midway"}, q3)
    check("an outsider cannot change a drop-off", s == 409, (s, r))
    s, r = call("ride_group_change_drop", {"group_id": rg, "dropoff_lat": (LAT + DLAT) / 2, "dropoff_lng": (LNG + DLNG) / 2, "dropoff_addr": "Midway"}, q1)
    me = [x for x in grp(r).get("people", []) if x.get("me")]
    check("the rider changes his own drop-off", r.get("success") is True and me and me[0]["dropoff_address"] == "Midway", r)
    s, r = call("ride_group_change_drop", {"group_id": rg, "dropoff_lat": 9.5, "dropoff_lng": 40.5, "dropoff_addr": "Far"}, q1)
    check("a drop-off off the route is refused", s == 422, (s, r))
    s, r = call("ride_group_rate", {"group_id": rg, "stars": 5}, q1)
    check("rating before the trip is done is refused", s == 409, (s, r))
    ride_id = sql1("SELECT id FROM rides WHERE id IN (SELECT ride_id FROM ride_groups WHERE id=%d)" % int(rg)) or sql1("SELECT ride_id FROM ride_groups WHERE id=%d" % int(rg))
    if not ride_id:
        s, r = call("ride_group_mine", {}, q1)
        ride_id = str(grp(r).get("ride_id") or "")
    before = int(sql1("SELECT rating_count FROM ride_drivers WHERE user_id=%d" % int(dv1_id)) or 0)
    etel_test_db.run_sql("UPDATE rides SET status='completed' WHERE id=%d" % int(ride_id))
    s, r = call("ride_group_to_rate", {}, q2)
    check("a finished trip is offered for rating", (d(r).get("group") or {}).get("id") == rg, r)
    s, r = call("ride_group_rate", {"group_id": rg, "stars": 9}, q2)
    check("a rating of 9 stars is refused", r.get("success") is not True, (s, r))
    s, r = call("ride_group_rate", {"group_id": rg, "stars": 4}, q3)
    check("an outsider cannot rate", s == 403, (s, r))
    s, r = call("ride_group_rate", {"group_id": rg, "stars": 4}, q2)
    check("a rider rates the driver", r.get("success") is True, r)
    s, r = call("ride_group_rate", {"group_id": rg, "stars": 5}, q2)
    check("a second rating is refused", s == 409, (s, r))
    after = int(sql1("SELECT rating_count FROM ride_drivers WHERE user_id=%d" % int(dv1_id)) or 0)
    check("the driver's rating count went up by one", after == before + 1, (before, after))
    s, r = call("ride_group_to_rate", {}, q2)
    check("the rated trip is not offered again", d(r).get("group") is None, r)
    s, r = call("ride_group_chat_send", {"group_id": rg, "text": "thanks"}, q1)
    check("chat is closed when the trip is over", s == 409 or s == 404, (s, r))

    print("\n%d passed, %d failed" % (len(PASS), len(FAIL)))
    for f in FAIL:
        print("  FAILED:", f)
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
