"""
Receipt check (admin_receipt_check, api/lib/receipt_check.php) through the real server and real tables. No bank is contacted: the test server
(tests/ci/pay_stub_prepend.php) answers for the banks from a file this test writes. So this proves OUR rules, not that a live bank still answers this way.
Rows carry the marker RCPT and are removed at the end. Needs the running API and a throwaway test database; skips without one.
"""
import json
import os
import sys
import tempfile
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import etel_test_db  # noqa: E402

BASE = os.environ.get("ETEL_API_BASE", "http://127.0.0.1:8765/api/")
BANKFILE = os.path.join(tempfile.gettempdir(), "etel_rc_test_bank.json")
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
    ok, why = etel_test_db.run_sql("SET time_zone = '+03:00'; " + q)
    if not ok:
        print("  sql failed: " + str(why)[:300])
    return ok


def one(q):
    res = etel_test_db.query_text(q)
    return (res[1] or "").strip() if res[0] else ""


def banks(d):
    with open(BANKFILE, "w") as f:
        json.dump(d, f)


CBE = "https://mbreciept.cbe.com.et/api/receipt/"
BOA = "https://cs.bankofabyssinia.com/api/onlineSlip/getDetails/?id="
MINE = "SELECT id FROM orders WHERE order_code LIKE 'RCPT-%'"


def cleanup():
    sql("DELETE rc FROM receipt_checks rc JOIN bank_payments b ON rc.pay_type='bank' AND rc.pay_id=b.id WHERE b.order_id IN (" + MINE + ")")
    sql("DELETE rc FROM receipt_checks rc JOIN telebirr_payments b ON rc.pay_type='telebirr' AND rc.pay_id=b.id WHERE b.order_id IN (" + MINE + ")")
    sql("DELETE FROM bank_payments WHERE order_id IN (" + MINE + ")")
    sql("DELETE FROM telebirr_payments WHERE order_id IN (" + MINE + ")")
    sql("DELETE FROM staff_audit_log WHERE action = 'receipt_check'")
    sql("DELETE FROM orders WHERE order_code LIKE 'RCPT-%'")
    if os.path.exists(BANKFILE):
        os.remove(BANKFILE)


ok, why = etel_test_db.run_sql("SELECT 1")
if not ok:
    print("SKIP: no test database (%s)" % why)
    sys.exit(0)

print("receipt check")
st, r = call("login", {"phone": "0900000000", "password": "admin1234"})
admin = (r.get("data") or {}).get("token")
st, r = call("login", {"phone": "+251911000001", "password": "etel1234"})
cust = (r.get("data") or {}).get("token")
if not (admin and cust):
    check("demo accounts can sign in", False)
    sys.exit(1)
check("nobody signed in is refused", call("admin_receipt_check", {"type": "bank", "id": 1, "input": "x"})[0] == 401)
check("a customer is refused", call("admin_receipt_check", {"type": "bank", "id": 1, "input": "x"}, cust)[0] == 403)
check("an empty receipt is 400", call("admin_receipt_check", {"type": "bank", "id": 1, "input": " "}, admin)[0] == 400)

uid = one("SELECT id FROM users WHERE phone IN ('0911000001','+251911000001') LIMIT 1")
old_accounts = dict((k, one("SELECT account_number FROM bank_accounts WHERE bank_key='" + k + "'")) for k in ("cbe", "abysinia"))
call("admin_receipt_check", {"type": "bank", "id": 999999, "input": "x"}, admin)   # creates the table on a fresh database
cleanup()
sql("UPDATE bank_accounts SET account_number='1000999995236' WHERE bank_key='cbe'; UPDATE bank_accounts SET account_number='88887654321' WHERE bank_key='abysinia'")


def pay(n, bank, amount, total, ref):
    code = "RCPT-" + str(n)
    sql("INSERT INTO orders (order_code, customer_id, status, fare_total, placed_at, payment_method, payment_status) VALUES ('" + code + "', " + uid + ", 'pending', " + str(total) + ", NOW(), '" + bank + "', 'unpaid')")
    oid = one("SELECT id FROM orders WHERE order_code='" + code + "'")
    if bank == "telebirr":
        sql("INSERT INTO telebirr_payments (user_id, order_id, amount, phone, merchant_transaction_id, status, created_at) VALUES (" + uid + "," + oid + "," + str(amount) + ",'0911000001','" + ref + "','pending',NOW())")
        return int(one("SELECT id FROM telebirr_payments WHERE order_id=" + oid))
    sql("INSERT INTO bank_payments (user_id, order_id, bank, amount, reference_no, status, created_at) VALUES (" + uid + "," + oid + ",'" + bank + "'," + str(amount) + ",'" + ref + "','pending',NOW())")
    return int(one("SELECT id FROM bank_payments WHERE order_id=" + oid))


today = one("SELECT DATE_FORMAT(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 3 HOUR), '%b %e, %Y, %l:%i %p')")
iso = one("SELECT DATE_FORMAT(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 3 HOUR), '%Y-%m-%d')")


def cbe(**k):
    p = {"referenceNo": "FT26AAAA0001", "payer": "ABEBE KEBEDE", "payerAccount": "1****4321", "receiver": "ETEL", "receiverAccount": "1****5236", "amount": "615.00 ETB", "dateTime": today, "status": "COMPLETED"}
    p.update(k)
    return [200, json.dumps({"payment": p})]


def boa(**k):
    p = {"Transaction Reference": "FT26BBBB0001", "Payer's Name": "SELAM", "Receiver's Name": "ETEL", "Receiver's Account": "88887654321", "Transferred Amount": "300.00", "currency": "ETB", "Transaction Date": iso}
    p.update(k)
    return [200, json.dumps({"header": {}, "body": [p]})]


def rc(pid, text, kind="bank"):
    st, r = call("admin_receipt_check", {"type": kind, "id": pid, "input": text}, admin)
    return dict(r.get("data") or {}, _st=st, _r=str(r)[:300])


try:
    a = pay(1, "cbe", 615, 615, "FT26AAAA0001")
    L = "https://mbreciept.cbe.com.et/"
    banks({CBE + "goodreceipt01": cbe(), CBE + "otheracct0001": cbe(receiverAccount="1****9999"), CBE + "lowamount0001": cbe(amount="61.50 ETB"),
           CBE + "oldreceipt001": cbe(dateTime="Oct 3, 2026, 9:05 AM"), CBE + "failedpay0001": cbe(status="FAILED"), CBE + "pendingpay001": cbe(status="PENDING"),
           CBE + "usdreceipt001": cbe(amount="615.00 USD"), CBE + "shortmask0001": cbe(receiverAccount="1****36"), CBE + "gonereceipt01": [502, '{"error":true,"message":"Could not retrieve the transaction. Please try again later."}'],
           CBE + "htmlanswer001": [200, "<html>Request Rejected</html>"], CBE + "dupreceipt001": cbe(amount="615.00 ETB"),
           BOA + "FT26BBBB000154321": boa(), BOA + "FT26BBBB000999999": boa(), BOA + "FT26CCCC000154321": [200, json.dumps({"body": [{"Payer's Name": "Invalid reference number"}]})]})
    d = rc(a, "FT26AAAA0001")
    check("CBE: an FT number alone asks for the link and saves nothing", d.get("verdict") == "need_link" and one("SELECT COUNT(*) FROM receipt_checks WHERE pay_type='bank' AND pay_id=" + str(a)) == "0", d)
    for evil in ("https://evil.example/fHCxExampleRcpt01", "http://127.0.0.1/api/x", "../../etc/passwd", "https://mbreciept.cbe.com.et.evil.example/goodreceipt01"):
        check("CBE: refused input " + evil, rc(a, evil).get("verdict") == "bad_input")
    for rid, verdict, problem in (("otheracct0001", "problem", "other_account"), ("lowamount0001", "problem", "amount_low"), ("oldreceipt001", "problem", "old"), ("failedpay0001", "problem", "not_completed"),
                                  ("pendingpay001", "problem", "not_completed"), ("usdreceipt001", "problem", "currency"), ("shortmask0001", "problem", "account_unknown")):
        d = rc(a, L + rid)
        check("CBE: " + rid + " -> " + problem, d.get("verdict") == verdict and d.get("problems") == [problem], d)
    d = rc(a, "Dear customer, see " + L + "goodreceipt01 thank you")
    check("CBE: a good receipt matches", d.get("verdict") == "match" and d.get("problems") == [] and d["receipt"]["ref"] == "FT26AAAA0001", d)
    check("CBE: a receipt the bank no longer shows is 'not confirmed'", rc(a, L + "gonereceipt01").get("verdict") == "not_confirmed")
    check("CBE: a web page instead of an answer is 'no answer'", rc(a, L + "htmlanswer001").get("verdict") == "no_answer")
    check("CBE: no answer at all is 'no answer'", rc(a, L + "unknownrcpt01").get("verdict") == "no_answer")
    st, r = call("admin_payments_page", {}, admin)
    row = [x for x in r["data"]["rows"] if x["order_code"] == "RCPT-1"][0]
    check("the good result stays on the payment after the bank stops answering", (row.get("receipt") or {}).get("verdict") == "match", row)
    check("checking never marks the order paid", one("SELECT payment_status FROM orders WHERE order_code='RCPT-1'") == "unpaid" and one("SELECT status FROM bank_payments WHERE id=" + str(a)) == "pending")

    # the same bank payment on two orders: once as an FT number, once as a link
    b = pay(2, "cbe", 615, 615, L + "dupreceipt001")
    check("same receipt on a second order: fine while the first is not confirmed", rc(b, L + "dupreceipt001").get("verdict") == "match")
    st, r = call("admin_confirm_bank_payment", {"payment_id": a, "decision": "confirm"}, admin)
    check("staff confirm the first", st == 200, r)
    st, r = call("admin_payments_page", {}, admin)
    row = [x for x in r["data"]["rows"] if x["order_code"] == "RCPT-2"][0]
    check("the second now says the reference was used, on which order", "ref_used" in row["checks"] and row["ref_before"]["order_code"] == "RCPT-1", row)
    st, r = call("admin_confirm_bank_payment", {"payment_id": b, "decision": "confirm"}, admin)
    check("the server refuses to confirm the second", st == 409 and one("SELECT payment_status FROM orders WHERE order_code='RCPT-2'") == "unpaid", (st, r))
    check("checking it again says so too", rc(b, L + "dupreceipt001").get("problems") == ["ref_used"])
    check("a decided payment is not checked again", rc(a, L + "goodreceipt01")["_st"] == 409)

    c = pay(3, "abysinia", 300, 300, "FT26BBBB0001")
    d = rc(c, "ft26 bbbb-0001")
    check("Abyssinia: the reference alone works (our last five digits are added)", d.get("verdict") == "match", d)
    check("Abyssinia: unknown reference is 'not confirmed'", rc(c, "FT26CCCC0001").get("verdict") == "not_confirmed")
    check("Abyssinia: an answer about another reference is not accepted", rc(c, "https://cs.bankofabyssinia.com/slip/?trx=FT26BBBB000999999").get("verdict") == "no_answer")

    t = pay(4, "telebirr", 500, 500, "ETEL-RCPT-4")
    u = pay(5, "telebirr", 500, 500, "ETEL-RCPT-5")
    d = rc(t, "dt12ab34cd", "telebirr")
    check("Telebirr: gives the official page to open", d.get("verdict") == "open_page" and d.get("open_url") == "https://transactioninfo.ethiotelecom.et/receipt/DT12AB34CD", d)
    st, r = call("admin_confirm_telebirr_payment", {"payment_id": t, "decision": "confirm"}, admin)
    check("Telebirr: staff confirm", st == 200, r)
    d = rc(u, "DT12AB34CD", "telebirr")
    check("Telebirr: the same number on a second order is flagged", d.get("problems") == ["ref_used"], d)
    st, r = call("admin_confirm_telebirr_payment", {"payment_id": u, "decision": "confirm"}, admin)
    check("Telebirr: the server refuses to confirm it", st == 409, (st, r))
    # ---------- at checkout: the customer's app asks right after sending the receipt ----------
    banks({CBE + "checkout00001": cbe(referenceNo="FT26AAAA0009"), CBE + "checkout00002": cbe(referenceNo="FT26AAAA0010", receiverAccount="1****9999")})
    me = one("SELECT id FROM users WHERE phone = '+251911000001' LIMIT 1") or uid

    def mine(n, ref):
        pid = pay(n, "cbe", 615, 615, ref)
        sql("UPDATE bank_payments SET user_id=" + me + " WHERE id=" + str(pid))
        return pid

    def ask(pid, token=cust):
        st, r = call("customer_receipt_check", {"payment_id": pid}, token)
        return st, r.get("data") or {}

    g = mine(6, L + "checkout00001")
    h = mine(7, L + "checkout00002")
    check("checkout: nobody signed in is refused", ask(g, None)[0] == 401)
    st, d = ask(g)
    check("checkout: a good receipt is told to the customer", st == 200 and d == {"result": "confirmed"}, (st, d))
    check("checkout: it does not mark the order paid", one("SELECT payment_status FROM orders WHERE order_code='RCPT-6'") == "unpaid" and one("SELECT status FROM bank_payments WHERE id=" + str(g)) == "pending")
    st, d = ask(h)
    check("checkout: a wrong account tells the customer nothing about why", st == 200 and d == {"result": "team_will_check"}, (st, d))
    check("checkout: staff see the reason", one("SELECT verdict FROM receipt_checks WHERE pay_type='bank' AND pay_id=" + str(h)) == "problem")
    other = pay(8, "cbe", 615, 615, L + "checkout00001")
    sql("UPDATE bank_payments SET user_id=999999 WHERE id=" + str(other))
    check("checkout: somebody else's payment is 404", ask(other)[0] == 404)
    oid = one("SELECT order_id FROM bank_payments WHERE id=" + str(h))
    sql("DELETE FROM bank_payments WHERE id=" + str(h))
    sql("UPDATE orders SET customer_id=" + me + ", payment_method='cbe' WHERE id=" + oid)
    st, r = call("confirm_bank_payment", {"order_id": int(oid), "bank": "cbe", "amount": 615, "reference_no": "Dear customer your receipt " + L + "checkout00009. Thank you for banking with us, this is a long message"}, cust)
    check("checkout: a pasted SMS keeps only the link", st == 200 and one("SELECT reference_no FROM bank_payments WHERE order_id=" + oid) == L + "checkout00009", (st, r))
finally:
    for k, v in old_accounts.items():
        sql("UPDATE bank_accounts SET account_number='" + v.replace("'", "") + "' WHERE bank_key='" + k + "'")
    cleanup()

print("")
if fails:
    print("FAILED: " + ", ".join(fails))
    sys.exit(1)
print("receipt check: all checks passed")
