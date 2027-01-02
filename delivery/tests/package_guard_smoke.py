"""
ETEL Delivery -- the two hard rules of a package (api/lib/package_guard.php):
  1. it moves only with the pickup PIN and the delivery PIN (no shop, customer tap, Etel card or plain status change);
  2. a Telebirr or bank package stays away from couriers until staff confirm the money.

    php -S 127.0.0.1:8765 -t . > /tmp/etel-php.log 2>&1 &
    python3 tests/package_guard_smoke.py

Needs the seeded demo admin. Creates real rows: throwaway database only.
"""
import os
import sys
import time

import etel_test_db as db
from package_smoke import call, check, register, FAIL, PASS

N = int(time.time()) % 1000000


def one(sql):
    r = db.query_sql(sql)
    return r[0][0] if r and r[0] else None


def main():
    s, r = call("login", {"phone": "0900000000", "password": "admin1234"})
    admin = (r.get("data") or {}).get("token")
    if not admin:
        print("  SKIP no seeded demo admin")
        return 0
    db.park_couriers()
    cust = register("+251924%06d" % N, "customer")
    cour = register("+251926%06d" % N, "courier", {"vehicle": "car"})
    shop = register("+251927%06d" % N, "customer")
    # a shop in the sender's own area, with nothing to do with the package
    db.run_sql("UPDATE users SET role='service_giver' WHERE phone LIKE '%%927%06d'" % N)
    db.run_sql("INSERT INTO service_givers (user_id, business_name, zone, service_giver_code) SELECT id, 'Guard shop', 'Tabor', 'GRD%06d' FROM users WHERE phone LIKE '%%927%06d'" % (N, N))
    check("accounts and the neighbour shop exist", all([cust, cour, shop]) and one("SELECT COUNT(*) FROM service_givers WHERE service_giver_code = 'GRD%06d'" % N) == "1")

    def book(pay):
        s, r = call("customer_package_create", {"pickup": {"address": "a", "zone": "Tabor"}, "drop": {"address": "b", "zone": "University"}, "size": "small", "weight_kg": 2,
                    "vehicle_class": "car", "description": "guard", "recipient_name": "R", "recipient_phone": "0911223344", "ack_prohibited": True, "payment_method": pay}, cust)
        return (r.get("data") or {}).get("order_id"), r

    def jobs():
        s, r = call("courier_get_available_orders", {}, cour, "?pkg=1")
        return [o["id"] for o in ((r.get("data") or {}).get("orders") or [])]

    def accept(oid):
        jobs()
        return call("courier_accept_order", {"order_id": oid}, cour)[1].get("success") is True

    def status(oid):
        return one("SELECT status FROM orders WHERE id = %d" % oid)

    def track(oid):
        return ((call("track_order", {"order_id": oid}, cust)[1].get("data") or {}).get("order")) or {}

    def pin(oid, k):
        return one("SELECT %s FROM orders WHERE id = %d" % (k, oid))

    def finish(oid):
        a = call("courier_package_pickup", {"order_id": oid, "pin": pin(oid, "pickup_pin")}, cour)[1]
        b = call("courier_package_deliver", {"order_id": oid, "pin": pin(oid, "delivery_pin")}, cour)[1]
        return a.get("success") is True and b.get("success") is True and status(oid) == "delivered"

    print("1. Only the PINs move a package")
    oid, r = book("cash")
    check("a cash package goes out at once", oid in jobs() and accept(oid), r)
    s, r = call("courier_update_order_status", {"order_id": oid, "status": "in_transit"}, cour)
    check("the courier cannot jump to 'on the way' without the pickup PIN", s == 400 and status(oid) == "assigned", r)
    s, r = call("request_pickup_confirmation", {"order_id": oid}, cour)
    check("the courier cannot ask a shop to confirm the pickup", s == 409, r)
    s, r = call("sg_confirm_pickup", {"order_id": oid}, shop)
    check("a shop in the same area cannot confirm the pickup", s == 409 and "PIN" in str(r.get("message")) and status(oid) == "assigned", r)
    s, r = call("courier_package_pickup", {"order_id": oid, "pin": pin(oid, "pickup_pin")}, cour)
    check("the pickup PIN works", r.get("success") is True and status(oid) == "picked_up", r)
    s, r = call("courier_update_order_status", {"order_id": oid, "status": "in_transit"}, cour)
    check("'on the way' after the pickup PIN is fine", r.get("success") is True and status(oid) == "in_transit", r)
    s, r = call("request_delivery_confirmation", {"order_id": oid}, cour)
    check("the courier cannot ask the sender to confirm the delivery", s == 409, r)
    db.run_sql("INSERT INTO order_confirmations (order_id, type, status, requested_by) VALUES (%d, 'delivery', 'pending', 1)" % oid)   # one left from an older version
    s, r = call("customer_confirm_delivery", {"order_id": oid}, cust)
    check("the sender cannot finish it with a tap, even for an old request", s == 409 and status(oid) == "in_transit", r)
    s, r = call("courier_package_deliver", {"order_id": oid, "pin": pin(oid, "delivery_pin")}, cour)
    check("the recipient's PIN finishes it", r.get("success") is True and status(oid) == "delivered", r)

    key = ""
    for line in open(os.path.join(os.path.dirname(__file__), "..", "api", ".env")):
        if line.strip().startswith("ETELID_SERVICE_KEY="):
            key = line.split("=", 1)[1].strip()
    if key:   # the Etel card (NFC) calls need the service key; without one this part is not run
        oid, r = book("cash")
        accept(oid)
        who = {"order_id": oid, "courier_phone": "+251926%06d" % N}
        s, r = call("nfc_confirm_pickup", dict(who, confirmer_phone="+251927%06d" % N), None, "?key=" + key)
        check("the Etel card cannot confirm a package pickup", s == 409 and status(oid) == "assigned", r)
        call("courier_package_pickup", {"order_id": oid, "pin": pin(oid, "pickup_pin")}, cour)
        s, r = call("nfc_confirm_delivery", dict(who, confirmer_phone="+251924%06d" % N), None, "?key=" + key)
        check("the Etel card cannot confirm a package delivery", s == 409 and status(oid) == "picked_up", r)
        s, r = call("nfc_list_courier_orders", dict(who, stage="delivery", confirmer_phone="+251924%06d" % N), None, "?key=" + key)
        check("the card list does not offer a package", r.get("success") is True and oid not in [o["id"] for o in (r.get("data") or {}).get("orders", [])], r)
        call("courier_package_deliver", {"order_id": oid, "pin": pin(oid, "delivery_pin")}, cour)
    else:
        print("  SKIP the Etel card checks: no ETELID_SERVICE_KEY in api/.env")

    print("2. Staff can still correct a package, and it is logged")
    oid, r = book("cash")
    accept(oid)
    s, r = call("admin_update_order", {"order_id": oid, "status": "delivered"}, admin)
    check("staff can set it delivered", r.get("success") is True and status(oid) == "delivered", r)
    check("the log says staff did it without the PIN", one("SELECT COUNT(*) FROM order_admin_actions WHERE order_id = %d AND action = 'no_pin' AND admin_id IS NOT NULL" % oid) == "1")

    print("3. Money first")
    ref = "GRD%d" % int(time.time())
    for pay in ("telebirr", "cbe"):
        oid, r = book(pay)
        check(pay + ": the booking says it waits for the payment", (r.get("data") or {}).get("awaiting_payment") is True, r)
        check(pay + ": no courier sees it", oid and oid not in jobs())
        check(pay + ": a courier cannot take it by its number", not accept(oid) and status(oid) == "pending")
        check(pay + ": the sender's tracking says it waits", track(oid).get("awaiting_payment") is True)
        s, r = call("admin_assign_courier", {"order_id": oid, "courier_id": int(one("SELECT c.id FROM couriers c JOIN users u ON u.id = c.user_id WHERE u.phone LIKE '%%926%06d'" % N))}, admin)
        check(pay + ": staff cannot hand it to a courier either", r.get("success") is False and status(oid) == "pending", r)
        total = float(one("SELECT fare_total FROM orders WHERE id = %d" % oid))
        if pay == "telebirr":
            s, r = call("initiate_telebirr_payment", {"order_id": oid, "amount": total, "phone": "0911223344"}, cust)
            act = "admin_confirm_telebirr_payment"
        else:
            s, r = call("confirm_bank_payment", {"order_id": oid, "bank": pay, "amount": total, "reference_no": ref}, cust)
            act = "admin_confirm_bank_payment"
        check(pay + ": telling us about the payment is not enough", r.get("success") is True and oid not in jobs(), r)
        db.run_sql("UPDATE orders SET placed_at = DATE_SUB(placed_at, INTERVAL 5 HOUR) WHERE id = %d" % oid)   # staff look at it hours later
        s, r = call(act, {"payment_id": (r.get("data") or {}).get("payment_id"), "decision": "confirm"}, admin)
        check(pay + ": after staff confirm, couriers see it, even hours after the booking", r.get("success") is True and oid in jobs(), r)
        check(pay + ": tracking no longer says it waits", track(oid).get("awaiting_payment") is False)
        check(pay + ": it can be taken and delivered", accept(oid) and finish(oid))
    oid, r = book("telebirr")
    s, r = call("initiate_telebirr_payment", {"order_id": oid, "amount": float(one("SELECT fare_total FROM orders WHERE id = %d" % oid)), "phone": "0911223344"}, cust)
    call("admin_confirm_telebirr_payment", {"payment_id": (r.get("data") or {}).get("payment_id"), "decision": "reject"}, admin)
    check("a rejected payment keeps it away from couriers", oid not in jobs())
    s, r = call("customer_cancel_order", {"order_id": oid, "reason": "changed_mind"}, cust)
    check("the sender can cancel a waiting package", status(oid) == "cancelled", r)
    oid, r = book("wallet")
    check("the wallet is refused (no payment step yet)", oid is None and "Etel Pay" in str(r.get("message")), r)

    print("4. Phone orders")
    for pay, table in (("telebirr", "telebirr_payments"), ("cbe", "bank_payments")):
        s, r = call("admin_phone_order_create", {"phone": "+251924%06d" % N, "pickup": {"address": "a", "zone": "Tabor"}, "drop": {"address": "b", "zone": "University"}, "size": "small", "weight_kg": 2,
                    "vehicle_class": "car", "description": "guard", "recipient_name": "R", "recipient_phone": "0911223344", "ack_prohibited": True, "payment_method": pay}, admin)
        oid = (r.get("data") or {}).get("order_id")
        check(pay + " phone order: held, and its payment is listed for staff to confirm", oid and oid not in jobs() and one("SELECT COUNT(*) FROM %s WHERE order_id = %d AND status = 'pending'" % (table, oid)) == "1", r)
        call("customer_cancel_order", {"order_id": oid, "reason": "other"}, cust)

    print("\n%d ok, %d failed" % (len(PASS), len(FAIL)))
    for f in FAIL:
        print("  FAILED:", f)
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
