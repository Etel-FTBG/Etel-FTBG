"""Sets exact A3 + 3 mm bleed page boxes on the print PDFs. Run: python3 fix_pdf.py"""
import glob
from pypdf import PdfReader, PdfWriter
from pypdf.generic import RectangleObject
MM = 72 / 25.4
for f in glob.glob('out/*/*-A3-print.pdf'):
    r = PdfReader(f); w = PdfWriter()
    pg = r.pages[0]
    W, H = 303 * MM, 426 * MM
    top = float(pg.mediabox.top)
    pg.mediabox = RectangleObject([0, top - H, W, top])
    pg.cropbox = pg.mediabox; pg.bleedbox = pg.mediabox
    pg.trimbox = RectangleObject([3 * MM, top - H + 3 * MM, W - 3 * MM, top - 3 * MM])
    w.add_page(pg); w.add_metadata({'/Title': 'ETEL showcase poster, A3 with 3 mm bleed'})
    w.write(f)
    print(f)
