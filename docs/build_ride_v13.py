# Builds v1.3 of the four Etel Ride documents (SDD, SRS, Security, User Guide) from the v1.2 .docx files in this folder.
# Restyles them in the Etel group look (navy, gold, blue, green; new group logo letterhead) and adds the post-v1.2 changes.
# Run from this folder:  python3 build_ride_v13.py   (needs python-docx and Pillow; asset images come from the bank-proposals folder)
# Reads docs/<Name>.docx and writes the result back to the same name. Keep the v1.2 files in git history.
import copy, os, sys
from docx import Document
from docx.shared import Pt, Emu, Inches
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, '..', 'EtelGroup', 'investors', 'docs', 'bank-proposals')
TMP = os.environ.get('V13_TMP', '/tmp/ride_v13')
os.makedirs(TMP, exist_ok=True)
DATE = 'December 2026'
VERSION = '1.3'   # build_company_docs sets this for the other systems

COLOR_MAP = {'F2CC6B': 'F6C22B', 'E8DCB5': 'C9DBFF', '7A5A06': '0A1D4D', '1B1B1B': '1F2A44', 'C8960C': 'B78200'}
FILL_MAP = {'0D0D0D': '0A1D4D', 'FBF6E6': 'EEF4FF', 'C8960C': 'B78200'}

# ---------------------------------------------------------------- letterhead images
def font(sz):
    for p in ('/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'):
        if os.path.exists(p):
            return ImageFont.truetype(p, sz)
    return ImageFont.load_default()

def slim_header(path, width_px, right_text):
    h = 130
    im = Image.new('RGB', (width_px, h), (6, 18, 48))
    px = im.load()
    for x in range(width_px):
        t = x / float(width_px)
        r = int(6 + (19 - 6) * t); g = int(18 + (70 - 18) * t); b = int(48 + (168 - 48) * t)
        for y in range(h):
            px[x, y] = (r, g, b)
    d = ImageDraw.Draw(im)
    logo = Image.open(os.path.join(ASSETS, 'logo-master_hd.png')).convert('RGBA').resize((104, 104))
    im.paste(logo, (56, 10), logo)
    d.text((190, 36), 'ETEL FAMILY TECHNOLOGY AND BUSINESS GROUP', font=font(40), fill=(255, 255, 255))
    f2 = font(36)
    tw = d.textlength(right_text, font=f2)
    d.text((width_px - 170 - tw, 40), right_text, font=f2, fill=(246, 194, 43))
    d.rectangle([0, h - 12, width_px, h - 6], fill=(246, 194, 43))
    d.rectangle([140, h - 12, 330, h - 6], fill=(90, 162, 255))
    d.rectangle([340, h - 12, 470, h - 6], fill=(34, 194, 122))
    im.save(path, quality=92)

# ---------------------------------------------------------------- small xml helpers
def set_text(p_el, text):
    runs = p_el.findall(qn('w:r'))
    first = None
    for r in runs:
        if first is None and r.find(qn('w:t')) is not None:
            first = r
        else:
            p_el.remove(r)
    if first is None:
        first = OxmlElement('w:r'); p_el.append(first)
        t = OxmlElement('w:t'); first.append(t)
    ts = first.findall(qn('w:t'))
    for extra in ts[1:]:
        first.remove(extra)
    ts[0].text = text
    ts[0].set('{http://www.w3.org/XML/1998/namespace}space', 'preserve')
    return p_el

def find_par(doc, startswith=None, size=None, exact=None):
    for p in doc.paragraphs:
        if startswith is not None and not p.text.startswith(startswith):
            continue
        if exact is not None and p.text != exact:
            continue
        if size is not None and not (p.runs and p.runs[0].font.size == size):
            continue
        return p
    raise KeyError(startswith or exact or size)

class Tpl(object):
    def __init__(self, doc):
        self.h1 = copy.deepcopy(find_par(doc, size=203200)._p)
        self.h2 = copy.deepcopy(find_par(doc, size=158750)._p)
        self.body = None
        for p in doc.paragraphs:
            if len(p.text) > 60 and not p.text.startswith('•') and p.runs and p.runs[0].font.size is None and 'Version 1.' not in p.text[:12]:
                self.body = copy.deepcopy(p._p); break
        self.bullet = copy.deepcopy(find_par(doc, startswith='•')._p)
        self.label = None
        for p in doc.paragraphs:
            if p.runs and p.runs[0].font.size == 139700:
                self.label = copy.deepcopy(p._p); break
        self.sub = self.label if self.label is not None else self.h2
    def mk(self, kind, text):
        el = copy.deepcopy(getattr(self, kind))
        return set_text(el, text)

def make_table(template_tbl, header, rows):
    tbl = copy.deepcopy(template_tbl)
    trs = tbl.findall(qn('w:tr'))
    head, tpl = trs[0], trs[1]
    for tr in trs[1:]:
        tbl.remove(tr)
    def fill(tr, vals):
        tcs = tr.findall(qn('w:tc'))
        for tc, v in zip(tcs, vals):
            ps = tc.findall(qn('w:p'))
            for extra in ps[1:]:
                tc.remove(extra)
            set_text(ps[0], v)
    fill(head, header)
    for vals in rows:
        tr = copy.deepcopy(tpl)
        fill(tr, vals)
        tbl.append(tr)
    return tbl

def spacer():
    return OxmlElement('w:p')

def add_end(doc, els):
    body = doc.element.body
    sect = body.find(qn('w:sectPr'))
    for e in els:
        sect.addprevious(e)

def add_before(anchor_el, els):
    for e in els:
        anchor_el.addprevious(e)

# ---------------------------------------------------------------- restyle
def recolor(root):
    for e in root.iter(qn('w:color')):
        v = e.get(qn('w:val'))
        if v in COLOR_MAP:
            e.set(qn('w:val'), COLOR_MAP[v])
    for e in root.iter(qn('w:shd')):
        v = e.get(qn('w:fill'))
        if v in FILL_MAP:
            e.set(qn('w:fill'), FILL_MAP[v])
    for tag in ('w:bottom', 'w:left', 'w:top', 'w:right'):
        for e in root.iter(qn(tag)):
            v = e.get(qn('w:color'))
            if v in COLOR_MAP:
                e.set(qn('w:color'), COLOR_MAP[v])

def restyle_cover(doc, new_version_line):
    tbl = doc.tables[0]._tbl
    tc = tbl.find('.//' + qn('w:tc'))
    ps = tc.findall(qn('w:p'))
    if ps[0].find('.//' + qn('w:drawing')) is not None:   # the old logo; the letterhead on this page carries the new one
        tc.remove(ps[0])
    shd = tc.find(qn('w:tcPr')).find(qn('w:shd'))
    shd.set(qn('w:fill'), '061230')
    b = OxmlElement('w:tcBorders')
    bot = OxmlElement('w:bottom')
    for k, v in (('val', 'single'), ('sz', '36'), ('space', '0'), ('color', 'F6C22B')):
        bot.set(qn('w:' + k), v)
    b.append(bot)
    tc.find(qn('w:tcPr')).append(b)
    for t in tc.iter(qn('w:t')):
        if t.text and t.text.startswith('Version 1.2'):
            t.text = new_version_line
    ps = tc.findall(qn('w:p'))
    sp = ps[0].find(qn('w:pPr'))
    if sp is not None and sp.find(qn('w:spacing')) is not None:
        sp.find(qn('w:spacing')).set(qn('w:before'), '300')

def add_field(par, instr):
    r = par.add_run()
    for kind, txt in (('begin', None), (None, instr), ('end', None)):
        if kind:
            f = OxmlElement('w:fldChar'); f.set(qn('w:fldCharType'), kind); r._r.append(f)
        else:
            it = OxmlElement('w:instrText'); it.set('{http://www.w3.org/XML/1998/namespace}space', 'preserve'); it.text = txt; r._r.append(it)
    return r

def letterhead(doc, key, short):
    pw_in = {}
    for i, sec in enumerate(doc.sections):
        w_in = sec.page_width / 914400.0
        px = int(round(w_in * 464))
        hp = os.path.join(TMP, '%s_%s_h_%d.jpg' % (key, VERSION, px))
        if not os.path.exists(hp):
            slim_header(hp, px, short + ' v' + VERSION)
        sec.header_distance = Emu(0); sec.footer_distance = Emu(0)
        lm = sec.left_margin
        def put(par, img, width):
            par.paragraph_format.left_indent = Emu(-int(lm)); par.paragraph_format.space_after = Pt(0); par.paragraph_format.space_before = Pt(0)
            par.add_run().add_picture(img, width=Emu(int(width)))
        # body header (every page after the first, and the only one for sections 2 and 3)
        sec.header.is_linked_to_previous = False
        hdr = sec.header
        for p in hdr.paragraphs[1:]:
            p._p.getparent().remove(p._p)
        hp0 = hdr.paragraphs[0]
        for r in list(hp0.runs):
            r._r.getparent().remove(r._r)
        put(hp0, hp, sec.page_width)
        # footer: text and page number, then the letterhead footer band
        sec.footer.is_linked_to_previous = False
        ft = sec.footer
        old = ' '.join(p.text for p in ft.paragraphs)
        label = old.split(' v1.')[0].strip() if ' v1.' in old else key
        for p in ft.paragraphs[1:]:
            p._p.getparent().remove(p._p)
        fp = ft.paragraphs[0]
        for r in list(fp._p.findall(qn('w:r'))):
            fp._p.remove(r)
        fp.paragraph_format.left_indent = Emu(0)
        r = fp.add_run('%s v%s  |  Page ' % (label, VERSION)); r.font.size = Pt(8); r.font.color.rgb = None
        rpr = r._r.get_or_add_rPr(); c = OxmlElement('w:color'); c.set(qn('w:val'), '0A1D4D'); rpr.append(c)
        f = add_field(fp, ' PAGE ')
        f.font.size = Pt(8)
        fb = ft.add_paragraph()
        put(fb, os.path.join(ASSETS, 'lh_footer.jpg'), sec.page_width)
    # full letterhead on the first page of the first section
    s0 = doc.sections[0]
    s0.different_first_page_header_footer = True
    fh = s0.first_page_header; fh.is_linked_to_previous = False
    p0 = fh.paragraphs[0]
    p0.paragraph_format.left_indent = Emu(-int(s0.left_margin)); p0.paragraph_format.space_after = Pt(0)
    p0.add_run().add_picture(os.path.join(ASSETS, 'lh_header.jpg'), width=Emu(int(s0.page_width)))
    ff = s0.first_page_footer; ff.is_linked_to_previous = False
    fp = ff.paragraphs[0]
    fp.alignment = 1
    r = fp.add_run('%s v%s  |  Page ' % (key, VERSION)); r.font.size = Pt(8)
    rpr = r._r.get_or_add_rPr(); c = OxmlElement('w:color'); c.set(qn('w:val'), '0A1D4D'); rpr.append(c)
    add_field(fp, ' PAGE ').font.size = Pt(8)
    fb = ff.add_paragraph()
    fb.paragraph_format.left_indent = Emu(-int(s0.left_margin)); fb.paragraph_format.space_after = Pt(0)
    fb.add_run().add_picture(os.path.join(ASSETS, 'lh_footer.jpg'), width=Emu(int(s0.page_width)))

# ---------------------------------------------------------------- shared wording
AUDIT_NOTE = ('Audit status: these changes were made after v1.2, which was the version prepared for the INSA audit. They are described from the code in the repository. '
              'Etel has reviewed them, but INSA has not re-audited them, and this document does not confirm what is running on the live server today.')

ROLE_ROWS = [
    ('Super Admin', 'Everything (*). Cannot be edited or deleted.', 'Full control, including staff, roles and money.'),
    ('General Manager', 'View all areas; manage orders and rides.', 'Runs rides. Changes no money and no people.'),
    ('Ride Manager', 'rides.view, rides.manage, users.view, sos.view, analytics.view', 'Runs rides and looks at drivers.'),
    ('Driver Manager', 'users.view, users.manage, rides.view', 'Approves and manages drivers.'),
    ('Dispatcher', 'orders and rides view and manage, users.view', 'Sends rides to drivers.'),
    ('Safety / Traffic Officer', 'sos.view, sos.manage, rides.view, users.view', 'Handles SOS alerts.'),
    ('Call Center Agent', 'support.view, support.manage, orders.view, rides.view, rides.book, users.view',
     'Books a ride for a caller. Can cancel it only before a driver accepts.'),
    ('Customer Support', 'support.view, support.manage, orders.view, rides.view', 'Answers tickets. Cannot change rides.'),
    ('Reporting User (view only)', 'orders.view, rides.view, users.view, service_givers.view, items.view, analytics.view', 'Looks at numbers. Changes nothing.'),
]

DEMO_DENIED = ('Roles and Staff (owner.only), the danger zone (system.reset), updater and the 2FA rule (system.backup), payouts and money changes '
               '(finance.manage, agents.pay, equity.manage, platform_economics.manage) and keys (integrations.manage)')

# ---------------------------------------------------------------- per-document content
def rev_note(doc, text):
    p = find_par(doc, startswith='Version 1.1 adds')
    el = copy.deepcopy(p._p)
    set_text(el, text)
    p._p.addprevious(el)

def sdd(doc):
    T = Tpl(doc)
    role_tpl = doc.tables[1]._tbl
    els = [T.mk('h1', '12. Version 1.3 additions (changes after v1.2)'),
           T.mk('body', 'This section records changes made to the shared backend after v1.2 that Etel Ride uses. ' + AUDIT_NOTE),
           T.mk('h2', '12.1 Staff roles and capabilities'),
           T.mk('body', 'Admin access is now given through ready-made company roles. Each role holds the smallest set of capabilities that fits its job. The roles are written once to the role_permissions table (flag staff_roles_seeded) and are editable afterwards, except Super Admin, which always means everything and cannot be changed or deleted. A role that already exists, such as Dispatcher, is never overwritten. The table shows the roles that matter for Etel Ride.'),
           make_table(role_tpl, ('Role', 'Capabilities', 'Use in Etel Ride'), ROLE_ROWS), spacer(),
           T.mk('h2', '12.2 Per-action authorization: rides.manage and rides.book'),
           T.mk('body', 'A new capability, rides.book, lets a call center agent book a ride for someone who phoned in. It is enough for that one action only.'),
           T.mk('bullet', '• admin_phone_book_ride (RideAdminController): needs an admin account with rides.manage or rides.book. It finds the caller by phone, or creates a customer account without a password (the caller can set one later through the normal reset flow). It checks the pickup against the service areas and creates the ride in status searching, exactly as book_ride does, so nearby drivers see it. A fixed distance or an open metered trip is allowed.'),
           T.mk('bullet', '• admin_cancel_ride: rides.manage may cancel a ride that is searching or accepted. A role that holds only rides.book may cancel only while the ride is still searching. After a driver accepts, the action is refused with 403 and the message asks for a Ride Manager.'),
           T.mk('bullet', '• Every other ride change (complete, manual complete, reassign and so on) still needs rides.manage.'),
           T.mk('h2', '12.3 Admin notification centre'),
           T.mk('body', 'The admin pages have a bell and a Notifications page (NotificationController: admin_notifications and admin_notifications_mark). Items are not stored. They are read live from where the problem lives: SOS alerts, ride and order issues, support tickets, client errors, System health and new people waiting for approval. Each source is read only when the caller holds the capability that opens its own page. Only the read marks are stored, one row per staff member and item in admin_notif_reads, so one person reading an item never hides it from another. A small admin_notif_cache table holds shared results. No password, hash or token is ever returned.'),
           T.mk('h2', '12.4 Staff and demo team'),
           T.mk('body', 'Staff accounts are recorded in staff_members (kind real or demo, role_name, status) and every change is written to staff_audit_log with the actor, flagged if the actor is a demo account. Only the Super Admin can create staff or demo accounts. A real account is an EtelID member given a role. A demo account is a test account. Demo accounts can sign in only while the test period is on (pricing_rules.demo_test_period, default 0 = off). A demo account never holds these capabilities, even if its role is edited later: ' + DEMO_DENIED + '. A second lock, etel_demo_denied_action, refuses the matching actions by name.'),
           T.mk('h2', '12.5 Admin sign-in with EtelID'),
           T.mk('body', 'The admin page now offers Continue with EtelID. EtelID gives the browser a one-time code (64 hex characters, valid 60 seconds, one use) and a state value. The server swaps the code for the member with its service key (admin_etelid_sso, target delivery-admin), rejects a limited Ride-only EtelID, and then runs exactly the same checks as the password sign-in admin_etelid_login (etel_admin_etelid_finish). No password reaches the server on this path. The attempt is rate limited per IP address (100 failures in 600 seconds). Access still requires an existing admin account for that phone number, or a role assigned in the Etel Group Employees panel for etel-delivery.'),
           T.mk('body', 'Changes that only affect Etel Delivery and Etel Market (parcel quotes, job links, the Market owes list) are outside the scope of this document.')]
    add_end(doc, els)
    toc = find_par(doc, exact='11. Traceability')
    new = copy.deepcopy(toc._p); set_text(new, '12. Version 1.3 additions')
    toc._p.addnext(new)
    rev_note(doc, 'Version 1.3 (%s) adds Section 12 (staff roles, the rides.book capability and its limits, the admin notification centre, the staff and demo team, and Continue with EtelID on the admin sign-in) and restyles the document in the Etel group look. No change was made to the v1.2 sections.' % DATE)

def srs(doc):
    T = Tpl(doc)
    # new requirement rows
    auth = doc.tables[3]._tbl
    adm = doc.tables[5]._tbl
    def add_rows(tbl, rows):
        trs = tbl.findall(qn('w:tr'))
        tpl = trs[-1]
        for vals in rows:
            tr = copy.deepcopy(tpl)
            for tc, v in zip(tr.findall(qn('w:tc')), vals):
                ps = tc.findall(qn('w:p'))
                for extra in ps[1:]:
                    tc.remove(extra)
                set_text(ps[0], v)
            tbl.append(tr)
    add_rows(auth, [('FR-AUTH-07', 'The system shall let an admin sign in with Continue with EtelID using a one-time code (valid 60 seconds, single use) and shall apply the same checks as the password sign-in. No password shall reach the server on this path.', 'AuthController::admin_etelid_sso, lib/admin_etelid_finish.php')])
    add_rows(adm, [
        ('FR-ADM-03', 'The system shall provide ready-made company staff roles, each with the smallest set of capabilities that fits its job, editable by the Super Admin except the Super Admin role itself.', 'lib/staff_roles.php'),
        ('FR-ADM-04', 'An admin with the rides.book capability (for example a Call Center Agent) shall be able to book a ride for a caller by phone. The system shall find the caller by phone or create an account without a password.', 'RideAdminController::admin_phone_book_ride'),
        ('FR-ADM-05', 'An admin with rides.book but not rides.manage shall be able to cancel a ride only while its status is searching. After a driver accepts, the system shall refuse with 403.', 'RideAdminController::admin_cancel_ride'),
        ('FR-ADM-06', 'The system shall show each admin a notification centre that lists only the items that admin may open, and shall keep read marks per person.', 'NotificationController, lib/admin_notifications.php'),
        ('FR-ADM-07', 'Only the Super Admin shall create staff and demo accounts. A demo account shall sign in only during the test period and shall never hold the money, roles, system or key capabilities.', 'lib/staff_demo.php'),
    ])
    els = [T.mk('h2', '6.3 Changes in version 1.3'),
           T.mk('body', 'Requirements FR-AUTH-07 and FR-ADM-03 to FR-ADM-07 were added for the changes made after v1.2: company staff roles, the rides.book capability and its cancel limit, the admin notification centre, the staff and demo team, and Continue with EtelID on the admin sign-in. ' + AUDIT_NOTE)]
    add_end(doc, els)
    open_item = find_par(doc, startswith='• Resolved in v1.2')
    el = copy.deepcopy(open_item._p)
    set_text(el, '• Open in v1.3: the changes listed in Section 6.3 have not been re-audited by INSA, and the version running on the live server has not been checked against this document.')
    add_end(doc, [el])
    rev_note(doc, 'Version 1.3 (%s) adds requirements FR-AUTH-07 and FR-ADM-03 to FR-ADM-07 and Section 6.3 for the staff roles, rides.book, notification centre, staff and demo team and EtelID admin sign-in, and restyles the document in the Etel group look.' % DATE)

def sec(doc):
    T = Tpl(doc)
    lab = T.label
    def label(t):
        return set_text(copy.deepcopy(lab), t)
    els = [T.mk('h1', '11. Version 1.3 changes (post-audit review)'),
           T.mk('body', 'Scope: the changes made to the shared backend after v1.2 that touch Etel Ride. Method: the code was read for each change. This is Etel’s own review by reading the repository, not a new INSA audit and not a test of the live server.'),
           label('Verified in the code'),
           T.mk('bullet', '• rides.book is narrow. admin_phone_book_ride accepts rides.manage or rides.book. In admin_cancel_ride, a role holding only rides.book can update a ride only while its status is searching (the SQL limits the status), and is refused with 403 otherwise. The code states that every other ride change still needs rides.manage; only the two actions above were read in detail.'),
           T.mk('bullet', '• Demo accounts are locked down. They can sign in only while pricing_rules.demo_test_period is on (default off). They can never hold owner.only, system.reset, system.backup, finance.manage, agents.pay, equity.manage, platform_economics.manage or integrations.manage, and etel_demo_denied_action refuses roles, staff, 2FA rule, backup, top-up, payout, user-creation, updater, migration and reset actions by name even if the role is edited later.'),
           T.mk('bullet', '• The notification centre reads each source only when the caller holds the capability that opens it, keeps read marks per person (admin_notif_reads), and returns no password, hash or token.'),
           T.mk('bullet', '• Continue with EtelID (admin_etelid_sso): the code must be 64 hex characters and the state 16 to 64 safe characters, the code is single use and valid 60 seconds, attempts are rate limited per IP address, a limited Ride-only EtelID is refused, and the result goes through the same checks as the password sign-in. No password reaches the server on this path.'),
           T.mk('bullet', '• staff_audit_log records who changed staff and roles, and flags a demo actor.'),
           label('Limits of this review'),
           T.mk('bullet', '• ' + AUDIT_NOTE),
           T.mk('bullet', '• The audit certificate covers the version that was audited. Submit these changes for review at the next INSA renewal.'),
           T.mk('bullet', '• Not changed in v1.3: Amharic wording and Ethiopian legal items.')]
    add_end(doc, els)
    rev_note(doc, 'Version 1.3 (%s) adds Section 11 (post-audit review of the staff roles, rides.book, demo team, notification centre and EtelID admin sign-in) and restyles the document in the Etel group look.' % DATE)

def guide(doc):
    T = Tpl(doc)
    anchor = find_par(doc, startswith='5. Equb')._p
    tbl = doc.tables[1]._tbl
    els = [T.mk('h2', '4.1 Call Center Agent: book a ride for a caller'),
           T.mk('body', 'Use this when a person phones and wants a ride but cannot use the app. You need the Call Center Agent role.'),
           T.mk('bullet', '• Open the admin page and choose the phone booking screen. Enter the caller’s mobile number (for example 0911234567) and name.'),
           T.mk('bullet', '• Choose the vehicle type. Enter the distance in km, or choose Open Trip if the trip is metered.'),
           T.mk('bullet', '• Place the pickup on the map and add a pickup note. If you do not place it, the system uses the centre of Hawassa. The pickup must be inside a service area.'),
           T.mk('bullet', '• Send. The ride starts as Searching and nearby drivers see it. If the caller has no account, one is made without a password. The caller can set a password later with Forgot password.'),
           T.mk('bullet', '• You can cancel the ride only while it is still Searching. After a driver accepts, ask a Ride Manager.'),
           T.mk('h2', '4.2 The notification bell'),
           T.mk('body', 'The bell at the top of the admin page shows what needs attention: SOS alerts, ride and order issues, support tickets, errors, system health and people waiting for approval. You see only the items your role may open. Open an item to go to its page. Mark an item or a whole tab as read. Reading an item hides it only for you, not for your colleagues.'),
           T.mk('h2', '4.3 Signing in to the admin page with EtelID'),
           T.mk('body', 'Choose Continue with EtelID on the admin sign-in page. Sign in at EtelID and you come back signed in. You never type your EtelID password on the admin page. You can only enter if an admin account or an EtelID role was already given to your phone number. If your EtelID is limited to Ride, finish your profile in the EtelID portal first.'),
           T.mk('h2', '4.4 Staff and demo team (Super Admin only)'),
           T.mk('body', 'The Super Admin gives company roles to staff and can make demo accounts for training and tests. The table shows the main roles. Demo accounts sign in only while the Super Admin switches the test period on. They can never change roles, money, system settings or keys.'),
           make_table(tbl, ('Role', 'What it can do'), [(r[0], r[2]) for r in ROLE_ROWS]), spacer()]
    add_before(anchor, els)
    rev_note(doc, 'Version 1.3 (%s) adds Sections 4.1 to 4.4 (phone booking by a Call Center Agent, the notification bell, signing in with EtelID, the staff and demo team) and restyles the guide in the Etel group look.' % DATE)

BUILD = [
    ('SDD_Etel_Ride', sdd, 'SDD'),
    ('SRS_Etel_Ride', srs, 'SRS'),
    ('Security_Documentation_Etel_Ride', sec, 'Security'),
    ('UserGuide_Etel_Ride', guide, 'User Guide'),
]

def main(src_dir, out_dir):
    for name, fn, short in BUILD:
        doc = Document(os.path.join(src_dir, name + '.docx'))
        fn(doc)
        restyle_cover(doc, 'Version 1.3 | %s | Etel Group' % DATE)
        recolor(doc.element.body)
        letterhead(doc, name, short)
        out = os.path.join(out_dir, name + '.docx')
        doc.save(out)
        print('wrote', out)

if __name__ == '__main__':
    src = sys.argv[1] if len(sys.argv) > 1 else HERE
    out = sys.argv[2] if len(sys.argv) > 2 else HERE
    main(src, out)
