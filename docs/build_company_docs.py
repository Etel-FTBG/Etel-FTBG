# Rebuilds the SDD, SRS, Security Documentation and User Guide of other Etel systems in the Etel group look
# (cover block, group letterhead and logo, navy / gold / blue tables). Source: the v1.0 .docx files in this folder.
# Run from this folder:  python3 build_company_docs.py OUT_DIR   (needs python-docx and Pillow; see build_ride_v13.py for the images)
# EtelPay and Delivery: text of v1.0 carried over, plus a short "Changes since v1.0" section.
import copy, os, sys
from docx import Document
from docx.shared import Pt, Emu, Inches, RGBColor
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from docx.enum.text import WD_BREAK
import build_ride_v13 as R

NAVY = '0A1D4D'; INK = '1F2A44'; GOLD = 'B78200'; TINT = 'EEF4FF'
DATE = 'December 2026'

# ------------------------------------------------------------ low-level helpers
def shade(el_pr, fill):
    shd = OxmlElement('w:shd'); shd.set(qn('w:val'), 'clear'); shd.set(qn('w:color'), 'auto'); shd.set(qn('w:fill'), fill); el_pr.append(shd)

def border(ppr, side, color, sz='8', space='2'):
    b = ppr.find(qn('w:pBdr'))
    if b is None:
        b = OxmlElement('w:pBdr'); ppr.append(b)
    e = OxmlElement('w:' + side)
    for k, v in (('val', 'single'), ('sz', sz), ('space', space), ('color', color)):
        e.set(qn('w:' + k), v)
    b.append(e)

class B(object):
    def __init__(self):
        self.doc = Document()
        s = self.doc.sections[0]
        s.page_width = Emu(7562215); s.page_height = Emu(10689590)
        s.left_margin = s.right_margin = Emu(685800); s.top_margin = Emu(731520); s.bottom_margin = Emu(685800)
        st = self.doc.styles['Normal']; st.font.name = 'Calibri'; st.font.size = Pt(10.5)
        st.element.rPr.rFonts.set(qn('w:eastAsia'), 'Calibri')
        self.body_w = 7562215 - 2 * 685800
        self.num_state = {}

    def par(self, text='', size=10.5, bold=False, italic=False, color=INK, before=0, after=6, indent=None, hanging=None, keep=False):
        p = self.doc.add_paragraph()
        pf = p.paragraph_format; pf.space_before = Pt(before); pf.space_after = Pt(after)
        if indent is not None:
            pf.left_indent = Inches(indent)
        if hanging is not None:
            pf.first_line_indent = Inches(-hanging)
        if keep:
            pf.keep_with_next = True
        if text:
            self.run(p, text, size, bold, italic, color)
        return p

    def run(self, p, text, size=10.5, bold=False, italic=False, color=INK, mono=False):
        r = p.add_run(text)
        r.font.size = Pt(size); r.bold = bold; r.italic = italic
        r.font.color.rgb = RGBColor.from_string(color)
        if mono:
            r.font.name = 'Consolas'; r._r.get_or_add_rPr().rFonts.set(qn('w:eastAsia'), 'Consolas')
        return r

    def h1(self, t):
        p = self.par(t, 16, True, color=NAVY, before=14, after=6, keep=True)
        border(p._p.get_or_add_pPr(), 'bottom', GOLD, '10', '2'); return p
    def h2(self, t):
        return self.par(t, 12.5, True, color=NAVY, before=10, after=4, keep=True)
    def h3(self, t):
        return self.par(t, 11, True, color=NAVY, before=8, after=3, keep=True)
    def body(self, t):
        return self.par(t)
    def bullet(self, t, marker='•'):
        return self.par(marker + ' ' + t, indent=0.25, hanging=0.2, after=3)
    def note(self, t):
        p = self.par(t, 10, after=8)
        ppr = p._p.get_or_add_pPr(); border(ppr, 'left', GOLD, '18', '6'); shade(ppr, TINT); return p
    def code(self, t):
        p = self.par('', after=6, indent=0.1)
        ppr = p._p.get_or_add_pPr(); shade(ppr, 'F3F7FF')
        self.run(p, t, 8.5, mono=True); return p

    def cover(self, title, subtitle, lines):
        t = self.doc.add_table(rows=1, cols=1)
        c = t.rows[0].cells[0]
        tcpr = c._tc.get_or_add_tcPr()
        shade(tcpr, '061230')
        b = OxmlElement('w:tcBorders'); bot = OxmlElement('w:bottom')
        for k, v in (('val', 'single'), ('sz', '36'), ('space', '0'), ('color', 'F6C22B')):
            bot.set(qn('w:' + k), v)
        b.append(bot); tcpr.append(b)
        def cp(first, text, size, color, bold=False, before=0, after=4):
            p = c.paragraphs[0] if first else c.add_paragraph()
            p.paragraph_format.space_before = Pt(before); p.paragraph_format.space_after = Pt(after)
            self.run(p, text, size, bold, color=color)
        cp(True, title, 24, 'F6C22B', True, 16, 6)
        cp(False, subtitle, 14, 'C9DBFF', after=6)
        for ln in lines:
            cp(False, ln, 9.5, 'C9DBFF', after=3)
        cp(False, '', 6, 'C9DBFF', after=10)
        self.par('', after=4)

    def table(self, header, rows, widths=None):
        n = len(header)
        t = self.doc.add_table(rows=1, cols=n)
        t.autofit = False
        tblpr = t._tbl.tblPr
        bd = OxmlElement('w:tblBorders')
        for side in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
            e = OxmlElement('w:' + side)
            for k, v in (('val', 'single'), ('sz', '4'), ('space', '0'), ('color', 'C9DBFF')):
                e.set(qn('w:' + k), v)
            bd.append(e)
        tblpr.append(bd)
        if not widths:
            widths = [1.0 / n] * n
        tot = float(sum(widths))
        wd = [int(self.body_w * w / tot) for w in widths]
        for i, col in enumerate(t.columns):
            col.width = Emu(wd[i])
        def fill_row(row, vals, head, alt):
            for i, (cell, v) in enumerate(zip(row.cells, vals)):
                cell.width = Emu(wd[i])
                tcpr = cell._tc.get_or_add_tcPr()
                shade(tcpr, NAVY if head else (TINT if alt else 'FFFFFF'))
                p = cell.paragraphs[0]
                p.paragraph_format.space_after = Pt(1); p.paragraph_format.space_before = Pt(1)
                parts = v if isinstance(v, list) else [(v, False, False, False)]
                for (tx, bo, it, mo) in parts:
                    self.run(p, tx, 9, bold=head or bo, italic=it, color='F6C22B' if head else INK, mono=mo)
        fill_row(t.rows[0], header, True, False)
        trpr = t.rows[0]._tr.get_or_add_trPr(); th = OxmlElement('w:tblHeader'); trpr.append(th)
        for i, r in enumerate(rows):
            row = t.add_row()
            fill_row(row, r, False, i % 2 == 0)
        self.par('', after=4)
        return t

    def page_break(self):
        self.doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)

# ------------------------------------------------------------ source conversion
def style_name(p):
    try:
        return p.style.name
    except Exception:
        return ''

def numfmt(doc, p):
    ppr = p._p.pPr
    if ppr is None or ppr.numPr is None or ppr.numPr.numId is None:
        return None, None
    nid = ppr.numPr.numId.val
    il = ppr.numPr.ilvl.val if ppr.numPr.ilvl is not None else 0
    try:
        num = doc.part.numbering_part.element
        for n in num.findall(qn('w:num')):
            if n.get(qn('w:numId')) == str(nid):
                aid = n.find(qn('w:abstractNumId')).get(qn('w:val'))
                for a in num.findall(qn('w:abstractNum')):
                    if a.get(qn('w:abstractNumId')) == aid:
                        for lv in a.findall(qn('w:lvl')):
                            if lv.get(qn('w:ilvl')) == str(il):
                                return nid, lv.find(qn('w:numFmt')).get(qn('w:val'))
    except Exception:
        pass
    return nid, 'bullet'

def runs_of(p):
    out = []
    for r in p.runs:
        if not r.text:
            continue
        f = (r.font.name or '') + (r.style.name if r.style is not None and r.style.name else '')
        mono = ('Consolas' in f) or ('Courier' in f) or ('Verbatim' in f) or ('Source' in f)
        out.append((r.text, bool(r.bold), bool(r.italic), mono))
    return out

def convert(src_path, b, shift_levels=None):
    d = Document(src_path)
    paras = d.paragraphs
    h1s = [p for p in paras if style_name(p) == 'Heading 1']
    if shift_levels is None:
        shift_levels = len(h1s) <= 2
    # cover info
    first_h1 = h1s[0]
    idx = paras.index(first_h1)
    titles = [p for p in paras[:idx] if style_name(p) == 'Title']
    title = titles[-1].text if titles else 'Document'
    if style_name(paras[1]) == 'Heading 2':
        subtitle = paras[1].text
        meta = [p.text for p in paras[2:idx] if p.text.strip()]
    else:
        subtitle = paras[5].text
        meta = [p.text for p in paras[:5] if p.text.strip()]
    start = first_h1._p
    body = d.element.body
    items = []
    seen = False
    for el in body:
        if el is start:
            seen = True
        if not seen:
            continue
        if el.tag == qn('w:p') or el.tag == qn('w:tbl'):
            items.append(el)
    from docx.text.paragraph import Paragraph
    from docx.table import Table
    counter = {}
    prev_num = None
    for el in items:
        if el.tag == qn('w:tbl'):
            t = Table(el, d)
            grid = [int(g.get(qn('w:w')) or 0) for g in el.find(qn('w:tblGrid')).findall(qn('w:gridCol'))]
            if not grid or not all(grid):
                grid = None
            rows = []
            for r in t.rows:
                cells = []
                seen_tc = set()
                for c in r.cells:
                    if id(c._tc) in seen_tc:
                        continue
                    seen_tc.add(id(c._tc))
                    parts = []
                    for k, cp in enumerate(c.paragraphs):
                        rs = runs_of(cp)
                        if not rs:
                            continue
                        if parts:
                            parts.append(('\n', False, False, False))
                        parts.extend(rs)
                    cells.append(parts if parts else '')
                rows.append(cells)
            if not rows:
                continue
            n = len(rows[0])
            hdr = [''.join(x[0] for x in c) if isinstance(c, list) else c for c in rows[0]]
            body_rows = [r + [''] * (n - len(r)) if len(r) < n else r[:n] for r in rows[1:]]
            b.table(hdr, body_rows, grid[:n] if grid and len(grid) >= n else None)
            prev_num = None
            continue
        p = Paragraph(el, d)
        s = style_name(p)
        txt = p.text
        if not txt.strip():
            prev_num = None
            continue
        if s == 'Heading 1':
            b.h1(txt); prev_num = None
        elif s == 'Heading 2':
            (b.h1 if shift_levels else b.h2)(txt); prev_num = None
        elif s == 'Heading 3':
            (b.h2 if shift_levels else b.h3)(txt); prev_num = None
        elif s == 'Source Code':
            b.code(txt); prev_num = None
        else:
            nid, fmt = numfmt(d, p)
            if nid is not None:
                if fmt == 'decimal':
                    if prev_num != nid:
                        counter[nid] = 0
                    counter[nid] = counter.get(nid, 0) + 1
                    pp = b.par('', indent=0.25, hanging=0.25, after=3)
                    b.run(pp, '%d. ' % counter[nid])
                else:
                    pp = b.par('', indent=0.25, hanging=0.2, after=3)
                    b.run(pp, '• ')
                prev_num = nid
            else:
                pp = b.par('', after=6)
                prev_num = None
            for (tx, bo, it, mo) in runs_of(p):
                b.run(pp, tx, 10.5 if not mo else 9, bo, it, mono=mo)
    return title, subtitle, meta

def clean_meta(meta, version):
    out = []
    for m in meta:
        if m.startswith('Version:'):
            rest = m.split('|', 1)[1].strip() if '|' in m else ''
            out.append('Version %s | %s | Etel Family Technology and Business Group' % (version, DATE))
            if rest:
                out.append(rest)
        elif m.startswith('Etel-FTBG'):
            continue
        else:
            out.append(m)
    if not any(x.startswith('Version ') for x in out):
        out.insert(0, 'Version %s | %s | Etel Family Technology and Business Group' % (version, DATE))
    return [re_version(x, version) for x in out]

def re_version(x, version):
    return x.replace('Version: 1.0', 'Version: ' + version)

def build_from_source(src_path, out_path, key, short, version, extra, rev_text):
    """extra(b): called after the converted body to add the 'Changes since v1.0' section."""
    # first pass into a scratch builder to learn the cover text, then build in the right order
    tmp = B()
    title, subtitle, meta = convert(src_path, tmp)
    b = B()
    b.cover(title, subtitle, clean_meta(meta, version))
    b.note(rev_text)
    convert(src_path, b)
    extra(b)
    R.VERSION = version
    R.letterhead(b.doc, key, short)
    b.doc.save(out_path)
    return out_path

if __name__ == '__main__':
    pass
