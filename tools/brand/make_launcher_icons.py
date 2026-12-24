"""Make the pictures on the ETEL app launcher (Etel-Driver-App/assets/apps/*.png, 256 x 256, transparent) from the brand files already in the repo.
Run from the repo root:  python3 tools/brand/make_launcher_icons.py     (needs Pillow)
  every app has its own family badge  <- EtelGroup/icons/brand/etel-<name>.webp
  (27 Nov 2026: Ride, Driver and Delivery shared one logo, Dagi's choice. 24 Dec 2026: Dagi approved the new ETEL app look, where each app has its own.)
  driver uses the Taxi badge until there is a Driver badge.
The pictures are bundled JavaScript assets: phones get them over the air (publish-update.yml), no new APK."""
from PIL import Image

OUT = 'Etel-Driver-App/assets/apps/%s.png'
SRC = {
    'ride': 'EtelGroup/icons/brand/etel-ride.webp',
    'driver': 'EtelGroup/icons/brand/etel-taxi.webp',
    'customer': 'EtelGroup/icons/brand/etel-delivery.webp',
    'agent': 'EtelGroup/icons/brand/etel-agent.webp',
    'equb': 'EtelGroup/icons/brand/etel-equb.webp',
    'investor': 'EtelGroup/icons/brand/etel-investor.webp',
    'admin': 'EtelGroup/icons/brand/etel-admin.webp',
    'pay': 'EtelGroup/icons/brand/etel-pay.webp',
    'gebeya': 'EtelGroup/icons/brand/etel-gebeya.webp',
    'madeya': 'EtelGroup/icons/brand/etel-madeya.webp',
    'id': 'EtelGroup/icons/brand/etel-id.webp',
    'courier': 'EtelGroup/icons/brand/etel-courier.webp',
    'service': 'EtelGroup/icons/brand/etel-service.webp',
}
for k, p in SRC.items():
    im = Image.open(p).convert('RGBA').resize((256, 256), Image.LANCZOS)
    im.save(OUT % k, optimize=True)
    print(k, '<-', p)
