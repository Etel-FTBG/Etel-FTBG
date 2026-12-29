#!/usr/bin/env python3
"""Master page: the small "Create your Etel-ID / Log in" bottom card."""
import os
import sys

root = os.path.abspath(os.path.join(__file__, '..', '..', '..', '..'))


def rd(p):
    f = os.path.join(root, p)
    return open(f, encoding='utf-8').read() if os.path.exists(f) else ''


home, js, css, bad = rd('EtelGroup/index.html'), rd('EtelGroup/js/eg-join.js'), rd('EtelGroup/css/eg-join.css'), []
need = lambda ok, msg: ok or bad.append(msg)
need('id="eg-join"' in home and ' hidden' in home.split('id="eg-join"')[-1][:120], 'card missing, or not hidden at first')
need('/EtelGroup/js/eg-join.js?v=' in home and '/EtelGroup/css/eg-join.css?v=' in home, 'card script or style not loaded')
need('etel_sso' in js, 'a logged-in member must not see the card')
need('eg_join_closed' in js, 'closing is not remembered')
need(0 < len(js.encode()) < 30000 and 0 < len(css.encode()) < 30000, 'new files missing or over 30KB')
if bad:
    print('FAIL:\n  ' + '\n  '.join(bad))
    sys.exit(1)
print('ok: master page join card')
