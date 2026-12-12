"""
Admin Payments page (admin_payments_page, admin_payment_reject), through the real server and real tables:
only an admin may read it, the queue holds the Telebirr and bank payments that wait on a person, and every row carries its check
(amount below the order total, reference used before). Rejecting needs a reason, saves it, and cannot be done twice.
Part paid: a payment below what is due can be counted as received (the order stays unpaid and the customer owes only the rest); it is refused when
the reference was used before, when the amount covers what is due, and for an order that is paid.
The rows this test adds carry the marker PAYPT (order codes) and the reference prefix PAYPT and are removed at the end.

Needs the running API (php -S ... -t .) and a throwaway test database. Skips cleanly without a database.
"""
import json
import os
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import etel_test_db  # noqa: E402

BASE = os.environ.get("ETEL_API_BASE", "http://127.0.0.1:8765/api/")
fails = []


def check(name, cond, detail=""):
    print(("  PASS  " if cond else "  FAIL  ") + name + ("" if cond else "  -> " + str(detail)[:400]))
    if not cond:
        fails.append(name)


def call(action, body=None, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(BASE + "boot.php", data=json.dumps(dict(body or {}, action=action)).encode(), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as f:
            return f.status, json.loads(f.read().decode())
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode())
        except Exception:
            return e.code, {}


def sql(q):
    # the app runs the database in the Ethiopian zone (boot.php), so the test rows are written in the same zone
    ok, why = etel_test_db.run_sql("SET time_zone = '+03:00'; " + q)
    if not ok:
        print("  sql failed: " + str(why)[:300])
    return ok


def one(q):
    res = etel_test_db.query_text(q)
    return (res[1] or "").strip() if res[0] else ""


def cleanup():
    mine = "SELECT id FROM orders WHERE order_code LIKE 'PAYPT-%'"
    sql("DELETE FROM bank_payments WHERE reference_no LIKE 'PAYPT%' OR order_id IN (" + mine + ")")
    sql("DELETE FROM telebirr_payments WHERE merchant_transaction_id LIKE 'PAYPT%' OR order_id IN (" + mine + ")")
    sql("DELETE FROM staff_audit_log WHERE action IN ('payment_reject', 'payment_part_paid') AND detail LIKE '%PAYPT%'")
    sql("DELETE FROM orders WHERE order_code LIKE 'PAYPT-%'")


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("admin payments page")
st, r = call("login", {"phone": "0900000000", "password": "admin1234"})
admin = (r.get("data") or {}).get("token")
st, r = call("login", {"phone": "+251911000001", "password": "etel1234"})
cust = (r.get("data") or {}).get("token")
if not (admin and cust):
    check("demo accounts can sign in", False, (bool(admin), bool(cust)))
    sys.exit(1)

for a in ("admin_payments_page", "admin_payment_reject"):
    st, r = call(a, {"type": "bank", "id": 1, "reason": "x y z"})
    check(a + ": nobody signed in is refused", st == 401, (st, r))
    st, r = call(a, {"type": "bank", "id": 1, "reason": "x y z"}, cust)
    check(a + ": a customer is refused", st == 403, (st, r))

cleanup()
uid = one("SELECT id FROM users WHERE phone IN ('0911000001','+251911000001') LIMIT 1") or "1"
admin_id = one("SELECT id FROM users WHERE phone = '0900000000' LIMIT 1") or "1"


def order(code, total, pay):
    sql("INSERT INTO orders (order_code, customer_id, status, fare_total, placed_at, payment_method, payment_status) VALUES ('" + code + "', " + uid + ", 'pending', " + str(total) + ", NOW(), 'telebirr', '" + pay + "')")
    return one("SELECT id FROM orders WHERE order_code = '" + code + "'")


o1 = order("PAYPT-1", 900, "unpaid")
o2 = order("PAYPT-2", 615, "unpaid")
o3 = order("PAYPT-3", 500, "unpaid")
o9 = order("PAYPT-9", 300, "paid")
BP = "(user_id, order_id, bank, amount, reference_no, status, verified_by, created_at, verified_at)"
TP = "(user_id, order_id, amount, phone, merchant_transaction_id, status, created_at, completed_at)"
seeded = all([o1, o2, o3, o9,
    # an old verified payment that used reference 123 (confirmed by the admin)
    sql("INSERT INTO bank_payments " + BP + " VALUES (" + uid + ", " + o9 + ", 'abysinia', 300, '123-PAYPT', 'verified', " + admin_id + ", DATE_SUB(NOW(), INTERVAL 5 DAY), DATE_SUB(NOW(), INTERVAL 5 DAY))"),
    # A: Abyssinia, only 10 sent for 900, and the reference (spaces / dashes / case do not matter) was used before
    sql("INSERT INTO bank_payments " + BP + " VALUES (" + uid + ", " + o1 + ", 'abysinia', 10, '123 paypt', 'pending', NULL, DATE_SUB(NOW(), INTERVAL 12 MINUTE), NULL)"),
    # B: CBE, the right amount, a new reference -> clean
    sql("INSERT INTO bank_payments " + BP + " VALUES (" + uid + ", " + o2 + ", 'cbe', 615, 'PAYPT-FT25345', 'pending', NULL, DATE_SUB(NOW(), INTERVAL 25 MINUTE), NULL)"),
    # C: Telebirr, the right amount -> clean, waited longest
    sql("INSERT INTO telebirr_payments " + TP + " VALUES (" + uid + ", " + o3 + ", 500, '0911000001', 'PAYPT-TB8XK21QM', 'pending', DATE_SUB(NOW(), INTERVAL 2 HOUR), NULL)"),
])
check("test payments were added", seeded)

st, r = call("admin_payments_page", {}, admin)
d = r.get("data") or {}
check("an admin gets the page", st == 200 and r.get("success") is True, (st, str(r)[:300]))
for k in ("rows", "counts", "generated_at"):
    check("answer has '" + k + "'", k in d, list(d.keys()))
c = d.get("counts") or {}
for k in ("confirm", "cash_count", "cash_total", "refunds", "payouts"):
    check("counts has '" + k + "'", k in c, c)
mine = [x for x in d.get("rows") or [] if x["order_code"].startswith("PAYPT-")]
by = dict((x["order_code"], x) for x in mine)
check("three payments wait (the verified one is not in the queue)", sorted(by) == ["PAYPT-1", "PAYPT-2", "PAYPT-3"], sorted(by))
check("count of 'to confirm' includes them", c.get("confirm", 0) >= 3, c)
a, b, t = by.get("PAYPT-1", {}), by.get("PAYPT-2", {}), by.get("PAYPT-3", {})
check("A: method Abyssinia, says 10, total 900, missing 890", (a.get("method"), a.get("says"), a.get("total"), a.get("missing")) == ("Abyssinia", 10, 900, 890), a)
check("A: checks are amount_low and ref_used, not ok", sorted(a.get("checks") or []) == ["amount_low", "ref_used"] and a.get("ok") == 0, a.get("checks"))
rb = a.get("ref_before") or {}
check("A: the old use is named (order, who confirmed)", rb.get("order_code") == "PAYPT-9" and bool(rb.get("who")) and bool(rb.get("at")), rb)
check("B: CBE, clean, ok", b.get("method") == "CBE" and b.get("checks") == [] and b.get("ok") == 1 and b.get("missing") == 0, b)
check("C: Telebirr, clean, ok", t.get("method") == "Telebirr" and t.get("checks") == [] and t.get("ok") == 1 and t.get("type") == "telebirr", t)
check("waiting minutes are right (12, 25, about 120)", (a.get("waiting_min"), b.get("waiting_min")) in ((12, 25), (12, 26), (13, 25), (13, 26)) and 118 <= t.get("waiting_min", 0) <= 122, (a.get("waiting_min"), b.get("waiting_min"), t.get("waiting_min")))
order_of = [x["order_code"] for x in mine]
check("longest wait is first", order_of == ["PAYPT-3", "PAYPT-2", "PAYPT-1"], order_of)
check("customer name and phone are there", bool(a.get("customer")) and bool(a.get("phone")), a)
# a payment for an order that was paid some other way is flagged
sql("UPDATE orders SET payment_status = 'paid' WHERE order_code = 'PAYPT-2'")
st, r = call("admin_payments_page", {}, admin)
b2 = [x for x in (r.get("data") or {}).get("rows") or [] if x["order_code"] == "PAYPT-2"]
check("an order that is already paid is flagged order_paid", b2 and b2[0]["checks"] == ["order_paid"], b2)
sql("UPDATE orders SET payment_status = 'unpaid' WHERE order_code = 'PAYPT-2'")

# rejecting
bank_a = str(a.get("id"))
for body, why in (({"type": "bank", "id": int(bank_a)}, "no reason"), ({"type": "bank", "id": int(bank_a), "reason": "no"}, "a reason that is too short"),
                  ({"type": "cash", "id": 1, "reason": "wrong"}, "an unknown type"), ({"type": "bank", "reason": "wrong way"}, "no id")):
    st, r = call("admin_payment_reject", body, admin)
    check("reject: " + why + " is 400", st == 400, (st, r))
check("reject: still pending after the refusals", one("SELECT status FROM bank_payments WHERE id = " + bank_a) == "pending")
st, r = call("admin_payment_reject", {"type": "bank", "id": int(bank_a), "reason": "PAYPT called the customer: sent only 10 ETB by mistake"}, admin)
check("reject: a bank payment with a reason works", st == 200 and r.get("success") is True and (r.get("data") or {}).get("status") == "rejected", (st, r))
check("reject: status and the reason are saved", one("SELECT status FROM bank_payments WHERE id = " + bank_a) == "rejected" and "sent only 10 ETB" in one("SELECT notes FROM bank_payments WHERE id = " + bank_a))
check("reject: who decided is saved", one("SELECT verified_by FROM bank_payments WHERE id = " + bank_a) == admin_id)
check("reject: a line is written in the audit log", one("SELECT COUNT(*) FROM staff_audit_log WHERE action = 'payment_reject' AND detail LIKE '%PAYPT called%'") == "1")
check("reject: the order stays unpaid", one("SELECT payment_status FROM orders WHERE order_code = 'PAYPT-1'") == "unpaid")
st, r = call("admin_payment_reject", {"type": "bank", "id": int(bank_a), "reason": "PAYPT again"}, admin)
check("reject: the same payment twice is 409", st == 409, (st, r))
st, r = call("admin_payment_reject", {"type": "telebirr", "id": int(t["id"]), "reason": "PAYPT no SMS found"}, admin)
check("reject: a Telebirr payment works", st == 200 and one("SELECT status FROM telebirr_payments WHERE id = " + str(t["id"])) == "failed" and "no SMS found" in one("SELECT error_message FROM telebirr_payments WHERE id = " + str(t["id"])), (st, r))
st, r = call("admin_payments_page", {}, admin)
codes = [x["order_code"] for x in (r.get("data") or {}).get("rows") or [] if x["order_code"].startswith("PAYPT-")]
check("rejected payments leave the queue", codes == ["PAYPT-2"], codes)
# confirming keeps its old, guarded action: a payment below the order total is still refused there
st, r = call("admin_confirm_bank_payment", {"payment_id": int(b["id"]), "decision": "confirm"}, admin)
check("confirm (old action) still works for the clean payment", st == 200 and one("SELECT payment_status FROM orders WHERE order_code = 'PAYPT-2'") == "paid", (st, r))

# ---------- part paid ----------
for a in ("admin_payment_part_paid",):
    st, r = call(a, {"type": "bank", "id": 1, "reason": "x y z"})
    check(a + ": nobody signed in is refused", st == 401, (st, r))
    st, r = call(a, {"type": "bank", "id": 1, "reason": "x y z"}, cust)
    check(a + ": a customer is refused", st == 403, (st, r))
o4 = order("PAYPT-4", 800, "unpaid")
o6 = order("PAYPT-6", 900, "unpaid")
o7 = order("PAYPT-7", 500, "unpaid")
o8 = order("PAYPT-8", 800, "unpaid")
sql("UPDATE orders SET paid_amount = 300 WHERE order_code = 'PAYPT-8'")
check("part-paid test orders were added", all([o4, o6, o7, o8]))
sql("INSERT INTO bank_payments " + BP + " VALUES (" + uid + ", " + o4 + ", 'cbe', 300, 'PAYPT-PART1', 'pending', NULL, DATE_SUB(NOW(), INTERVAL 5 MINUTE), NULL)")
sql("INSERT INTO bank_payments " + BP + " VALUES (" + uid + ", " + o6 + ", 'abysinia', 10, '123 paypt', 'pending', NULL, DATE_SUB(NOW(), INTERVAL 6 MINUTE), NULL)")
sql("INSERT INTO telebirr_payments " + TP + " VALUES (" + uid + ", " + o7 + ", 200, '0911000001', 'PAYPT-TB-PART', 'pending', DATE_SUB(NOW(), INTERVAL 7 MINUTE), NULL)")
sql("INSERT INTO bank_payments " + BP + " VALUES (" + uid + ", " + o8 + ", 'cbe', 400, 'PAYPT-LOW8', 'pending', NULL, DATE_SUB(NOW(), INTERVAL 8 MINUTE), NULL)")
st, r = call("admin_payments_page", {}, admin)
by = dict((x["order_code"], x) for x in (r.get("data") or {}).get("rows") or [] if x["order_code"].startswith("PAYPT-"))
p4, p6, p7, p8 = by.get("PAYPT-4", {}), by.get("PAYPT-6", {}), by.get("PAYPT-7", {}), by.get("PAYPT-8", {})
check("rows say paid so far, still due, and whether part paid is possible", (p4.get("paid"), p4.get("due"), p4.get("missing"), p4.get("can_part")) == (0, 800, 500, 1), p4)
check("a payment whose reference was used before cannot be part paid", p6.get("can_part") == 0 and "ref_used" in (p6.get("checks") or []), p6)
check("an order that was part paid before: due is 500, 400 is still low", (p8.get("paid"), p8.get("due"), p8.get("missing"), "amount_low" in (p8.get("checks") or [])) == (300, 500, 100, True), p8)
check("the rest of an order is compared with what is due: 200 of 500 on a clean order is low", p7.get("can_part") == 1, p7)
for body, why, code in (({"type": "bank", "id": p4["id"]}, "no reason", 400), ({"type": "bank", "id": p4["id"], "reason": "ok"}, "too short a reason", 400),
                        ({"type": "cash", "id": 1, "reason": "wrong way"}, "an unknown type", 400)):
    st, r = call("admin_payment_part_paid", body, admin)
    check("part paid: " + why + " is " + str(code), st == code, (st, r))
st, r = call("admin_payment_part_paid", {"type": "bank", "id": p6["id"], "reason": "PAYPT trying a used reference"}, admin)
check("part paid: a reference used before is 409", st == 409 and "already used" in json.dumps(r), (st, r))
check("part paid: nothing was counted for it", one("SELECT paid_amount FROM orders WHERE order_code = 'PAYPT-6'") in ("0", "0.00") and one("SELECT status FROM bank_payments WHERE id = " + str(p6["id"])) == "pending")
st, r = call("admin_payment_part_paid", {"type": "bank", "id": p4["id"], "reason": "PAYPT called the customer: he pays the rest tomorrow"}, admin)
check("part paid: a bank payment with a reason works", st == 200 and r.get("success") is True and (r.get("data") or {}).get("due") == 500, (st, r))
check("part paid: payment is verified with the reason", one("SELECT status FROM bank_payments WHERE id = " + str(p4["id"])) == "verified" and "pays the rest" in one("SELECT notes FROM bank_payments WHERE id = " + str(p4["id"])))
check("part paid: order keeps unpaid, 300 counted", one("SELECT payment_status FROM orders WHERE order_code = 'PAYPT-4'") == "unpaid" and one("SELECT paid_amount FROM orders WHERE order_code = 'PAYPT-4'") in ("300", "300.00"))
check("part paid: audit line written", one("SELECT COUNT(*) FROM staff_audit_log WHERE action = 'payment_part_paid' AND detail LIKE '%PAYPT called%'") == "1")
st, r = call("admin_payment_part_paid", {"type": "bank", "id": p4["id"], "reason": "PAYPT again"}, admin)
check("part paid: twice is 409 and counts once", st == 409 and one("SELECT paid_amount FROM orders WHERE order_code = 'PAYPT-4'") in ("300", "300.00"), (st, r))
st, r = call("admin_payment_part_paid", {"type": "telebirr", "id": p7["id"], "reason": "PAYPT part by Telebirr"}, admin)
check("part paid: a Telebirr payment works", st == 200 and one("SELECT status FROM telebirr_payments WHERE id = " + str(p7["id"])) == "completed" and one("SELECT paid_amount FROM orders WHERE order_code = 'PAYPT-7'") in ("200", "200.00"), (st, r))
# the customer pays the rest: 500 is enough now
sql("INSERT INTO bank_payments " + BP + " VALUES (" + uid + ", " + o4 + ", 'cbe', 500, 'PAYPT-PART2', 'pending', NULL, DATE_SUB(NOW(), INTERVAL 1 MINUTE), NULL)")
st, r = call("admin_payments_page", {}, admin)
rest = [x for x in (r.get("data") or {}).get("rows") or [] if x["reference"] == "PAYPT-PART2"]
check("the rest (500) of a part paid order is clean", rest and rest[0]["checks"] == [] and rest[0]["due"] == 500 and rest[0]["paid"] == 300, rest)
st, r = call("admin_payment_part_paid", {"type": "bank", "id": rest[0]["id"], "reason": "PAYPT should be a confirm"}, admin)
check("part paid: an amount that covers what is due is 400 (use Confirm)", st == 400, (st, r))
st, r = call("admin_confirm_bank_payment", {"payment_id": rest[0]["id"], "decision": "confirm"}, admin)
check("confirming the rest (old action) marks the order paid", st == 200 and one("SELECT payment_status FROM orders WHERE order_code = 'PAYPT-4'") == "paid", (st, r))
st, r = call("admin_confirm_bank_payment", {"payment_id": p8["id"], "decision": "confirm"}, admin)
check("the old confirm refuses 400 when 500 is still due", st == 400 and "still due" in json.dumps(r), (st, r))

cleanup()
print("")
if fails:
    print("FAILED: " + ", ".join(fails))
    sys.exit(1)
print("admin payments page: all checks passed")
