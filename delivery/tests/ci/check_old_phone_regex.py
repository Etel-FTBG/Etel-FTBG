"""
Audit I1: a regular-expression LITERAL that uses \\p{...} (Unicode property) with the u flag is a syntax error on old phones
(old Android WebView, Chrome before 64): the WHOLE script file fails to parse, so nothing in it runs and the page logs an error
(seen in client_errors for js/etel-display-settings.js).

Rule: in delivery/js/*.js and in html pages, \\p{...} and \\P{...} may only appear inside a STRING that is given to
new RegExp(...) inside try/catch (with a fallback), never as a /literal/. In source text a string spells it with TWO
backslashes ('\\\\p{L}'); a literal has ONE.

    python3 tests/ci/check_old_phone_regex.py
"""
import glob
import os
import re
import sys

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
pat = re.compile(r'(?<!\\)\\[pP]\{')
bad = []
files = glob.glob(os.path.join(root, 'js', '**', '*.js'), recursive=True) + glob.glob(os.path.join(root, '**', '*.html'), recursive=True)
for f in sorted(set(files)):
    rel = os.path.relpath(f, root)
    if rel.startswith(('node_modules', 'tests', 'docs')):
        continue
    for n, line in enumerate(open(f, encoding='utf-8', errors='replace'), 1):
        if line.lstrip().startswith(('//', '*', '/*')):
            continue   # a comment may talk about it
        if pat.search(line):
            bad.append('%s:%d  %s' % (rel, n, line.strip()[:110]))
if bad:
    print('check_old_phone_regex: FAILED - a regex literal with \\p{...} breaks old phones (use new RegExp in try/catch with a fallback):')
    for b in bad:
        print('  ' + b)
    sys.exit(1)
print('check_old_phone_regex: ok')
