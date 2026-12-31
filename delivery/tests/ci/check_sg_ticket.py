#!/usr/bin/env python3
"""Shop app: the kitchen ticket opens on the page (never a new window) with Back and Print. Behaviour: tests/ui_servicegiver_order_details.js."""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def read(p):
    f = os.path.join(ROOT, p)
    return open(f, encoding="utf-8").read() if os.path.exists(f) else ""


html, js = read("servicegiver.html"), read("js/servicegiver-ticket.js")
bad = []
if not 0 < html.find("js/servicegiver.js?v=") < html.find("js/servicegiver-ticket.js?v="):
    bad.append("servicegiver.html must load servicegiver-ticket.js after servicegiver.js")
if "window.printKitchenTicketWindow" not in js or "window.open(" in js or "sg-tk-back" not in js or "popstate" not in js:
    bad.append("the ticket must show on the page with a Back button that also follows the phone's Back")
if bad:
    print("FAIL check_sg_ticket")
    for b in bad:
        print(" -", b)
    sys.exit(1)
print("ok check_sg_ticket")
