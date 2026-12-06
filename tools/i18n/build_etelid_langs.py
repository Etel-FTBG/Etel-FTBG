#!/usr/bin/env python3
"""Builds the language switcher files of the Etel-ID plugin (6 Dec 2026), served from id.etel.et ITSELF.

    python3 tools/i18n/build_etelid_langs.py          writes EtelId/public/js/etel-langs.js and EtelId/public/i18n/{am,om,ti,so,aa}.js
    python3 tools/i18n/build_etelid_langs.py --check  only compares (CI): fails when a generated file is out of date

Why a copy: id.etel.et sits under the main site's security rule (CSP), which lets scripts load only from 'self' and a short list of CDNs. The picker used to load from
ethelmarket.com and was blocked, so no EtelID page ever showed it. A copy under the plugin folder is 'self' for id.etel.et and always loads.
Sources (edit these, never the generated files):
  delivery/js/etel-langs.js          the picker (patched here: no Coming Soon injection, the dictionary version follows the script's own ?v=)
  tools/i18n/strings.tsv             the shared words (English, am, om, ti, so, aa)
  tools/i18n/etelid_strings.tsv      the Etel-ID words (English, am); they win over the shared table.  An empty cell = not translated: stays English.
"""
import os
import sys

root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_langs as bl   # esc() and CODES

SRC_JS = os.path.join(root, 'delivery', 'js', 'etel-langs.js')
OUT_JS = os.path.join(root, 'EtelId', 'public', 'js', 'etel-langs.js')
OUT_DIR = os.path.join(root, 'EtelId', 'public', 'i18n')
SHARED = os.path.join(root, 'tools', 'i18n', 'strings.tsv')
EXTRA = os.path.join(root, 'tools', 'i18n', 'etelid_strings.tsv')

SOON = "(function(){try{var s=document.createElement('script');s.src='/EtelGroup/js/etel-soon.js?v=2';document.head.appendChild(s)}catch(e){}})();\n"
DICT_OLD = "s.src = base + 'i18n/' + cur + '.js?v=13'; s.async = true;"
DICT_NEW = "s.src = base + 'i18n/' + cur + '.js' + ((/\\?[^#]*$/.exec(mySrc) || [''])[0]); s.async = true;   /* Etel-ID: the dictionary has the version of this script's own address */"


def patched_js():
    s = open(SRC_JS, encoding='utf-8').read()
    assert SOON in s and DICT_OLD in s, 'delivery/js/etel-langs.js changed: update the patches in tools/i18n/build_etelid_langs.py'
    s = s.replace(SOON, '/* (Coming Soon injection removed: Etel-ID has its own gate) */\n', 1).replace(DICT_OLD, DICT_NEW, 1)
    head = '/* ETEL-ID COPY of delivery/js/etel-langs.js: made by tools/i18n/build_etelid_langs.py. Do not edit here. */\n'
    return head + s


def table(path, cols):
    rows = [l.rstrip('\n').split('\t') for l in open(path, encoding='utf-8').read().split('\n') if l.strip()]
    assert rows[0][0] == 'English', path
    out = {}
    for r in rows[1:]:
        r = r + [''] * (len(rows[0]) - len(r))
        out[r[0]] = dict(zip(rows[0][1:], r[1:]))
    return out


def dicts():
    shared, extra = table(SHARED, bl.CODES), table(EXTRA, ['am'])
    res = {}
    for code in bl.CODES:
        d = {}
        for k, v in shared.items():
            if v.get(code):
                d[k] = v[code]
        if code == 'am':
            for k, v in extra.items():
                if v.get('am'):
                    d[k] = v['am']
        lines = ['/* ETEL-ID language dictionary %s: English text -> translated text. Made by tools/i18n/build_etelid_langs.py from tools/i18n/strings.tsv and etelid_strings.tsv. Drafts: need a native reader. */' % code,
                 'EtelLangs.add("%s", {' % code]
        keys = sorted(d)
        lines.append(',\n'.join('"%s":"%s"' % (bl.esc(k), bl.esc(d[k])) for k in keys))
        lines.append('});\n')
        res[code] = '\n'.join(lines)
    return res


def main():
    check = '--check' in sys.argv
    want = {OUT_JS: patched_js()}
    for code, txt in dicts().items():
        want[os.path.join(OUT_DIR, code + '.js')] = txt
    bad = 0
    for path, txt in want.items():
        cur = open(path, encoding='utf-8').read() if os.path.exists(path) else None
        if cur == txt:
            continue
        if check:
            print('OUT OF DATE: ' + os.path.relpath(path, root)); bad += 1
        else:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            open(path, 'w', encoding='utf-8', newline='\n').write(txt)
            print('wrote ' + os.path.relpath(path, root))
    if check:
        print('FAILED: run python3 tools/i18n/build_etelid_langs.py' if bad else 'OK: Etel-ID language files are up to date')
        sys.exit(1 if bad else 0)

if __name__ == '__main__':
    main()
