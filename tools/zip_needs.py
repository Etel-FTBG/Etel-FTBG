#!/usr/bin/env python3
"""Before building a post-merge zip: list every PHP file that the changed files load (require/include, any depth)
and say which of them are NOT in the zip. Add those that may be missing on the live server (older merges not uploaded).
Usage: python3 tools/zip_needs.py delivery/api/lib/foo.php delivery/api/boot.php ...   (repo paths)"""
import os, re, sys
PAT = re.compile(r"(?:require|include)(?:_once)?\s*\(?\s*(?:dirname\(__FILE__\)|__DIR__)\s*\.\s*'(/[^']+)'")
def needs(path, seen):
    if path in seen or not os.path.exists(path) or not path.endswith('.php'):
        return
    seen.add(path)
    base = os.path.dirname(path)
    for rel in PAT.findall(open(path, encoding='utf-8', errors='replace').read()):
        needs(os.path.normpath(base + rel), seen)
changed = [os.path.normpath(a) for a in sys.argv[1:]]
seen = set()
for c in changed:
    needs(c, seen)
extra = sorted(p for p in seen if p not in changed)
print('Files loaded by the changed PHP files but not in the zip (check each is on the live server):')
for p in extra:
    print('  ' + p)
