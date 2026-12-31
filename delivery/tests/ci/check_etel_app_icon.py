#!/usr/bin/env python3
"""ETEL all-in-one app icon (28 Dec 2026). On phones with Android 13 "Themed icons" an adaptive icon that has a monochrome layer is repainted as a flat grey/one-colour
shape, so the ETEL logo showed colourless. Without the monochromeImage layer the phone keeps the normal coloured icon. The small notification icon (expo-notifications) still
uses the same monochrome PNG file on purpose: that is a different thing and must stay. An icon change needs a NEW build, but runtimeVersion STAYS 1: the JavaScript is unchanged, so the new APK and the old ones keep sharing updates."""
import json, os, sys
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..')
bad = []
def need(c, m):
    if not c: bad.append(m)
j = json.load(open(os.path.join(root, 'Etel-Driver-App', 'app.base.json'), encoding='utf-8'))['expo']
ai = j['android']['adaptiveIcon']
need('monochromeImage' not in ai, 'app.base.json: android.adaptiveIcon must have NO monochromeImage (it makes the icon grey with Themed icons)')
need(ai.get('foregroundImage') and ai.get('backgroundImage') and ai.get('backgroundColor'), 'app.base.json: the adaptive icon keeps its foreground, background image and background colour')
n = [p for p in j['plugins'] if isinstance(p, list) and p[0] == 'expo-notifications']
need(n and n[0][1].get('icon') == './assets/android-icon-monochrome.png', 'app.base.json: the notification icon must still be android-icon-monochrome.png')
need(os.path.exists(os.path.join(root, 'Etel-Driver-App', 'assets', 'android-icon-monochrome.png')), 'assets/android-icon-monochrome.png must stay (the notification icon uses it)')
need(j['version'] == '1.8.0' and j['runtimeVersion'] == '1', 'app.base.json: version 1.8.0 and runtimeVersion stays "1" (check_app_icons.py: a picture change must not cut installed apps off from updates)')
if bad:
    print('check_etel_app_icon: FAILED'); [print('  - ' + b) for b in bad]; sys.exit(1)
print('check_etel_app_icon: OK')
