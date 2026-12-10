# Builds the DBE application kit for Etel Delivery and Ride:
#   1. DBE_Business_Plan (docx), 2. DBE_Letters (docx: cover letter, MoLS request, IP brief),
#   3. DBE_Papers_Guide (docx: every paper, where to get it, who, status), 4. DBE_Financial_Projections (xlsx, formulas, blank inputs).
# No number is invented: anything Etel must supply is in [square brackets] or a yellow input cell.
# Run from this folder:  python3 build_dbe_kit.py OUT_DIR   (needs python-docx, openpyxl, Pillow)
import os, sys
import build_company_docs as C
import build_ride_v13 as R

VER = '1.0'
STATUS = ('Status: a draft to be completed. Nothing here has been submitted to DBE. '
          'Items in [square brackets] must be filled or confirmed by the Etel team; no figure has been invented.')
META = ['Version %s | %s | Etel Family Technology and Business Group' % (VER, C.DATE), STATUS]
SUB = 'Etel Delivery and Ride'

def finish(b, path, key, short):
    R.VERSION = VER
    R.letterhead(b.doc, key, short)
    b.doc.save(path)

# ---------------------------------------------------------------- business plan
def plan(out):
    b = C.B()
    b.cover('Business Plan', SUB + ' | DBE Innovative Start-up Financing', META)
    b.note('How to use: fill every [bracket] with a true fact. Delete a sentence rather than guess. Financial figures come from the Financial Projections workbook, so the two must match.')
    b.h1('1. Executive Summary')
    b.body('Etel Delivery and Ride is an Ethiopian platform that brings parcel delivery and ride-hailing together in one system for customers, riders, couriers and drivers, with an admin console to run it. It is built and ready to launch in Hawassa. It is part of Etel Family Technology and Business Group, which also built EtelID (one sign-in), EtelPay (a wallet with escrow) and EtelGebeya (a marketplace); the last two are waiting to be published.')
    b.bullet('Request: [amount in ETB] under DBE quasi-equity Innovative Start-up Financing.')
    b.bullet('Use: launch and growth in Hawassa [and next cities], driver incentives, marketing, hosting and security, and working reserve.')
    b.bullet('Ownership offered: [percent], to be agreed with DBE.')
    b.bullet('Founders: [names], Ethiopian citizens.')
    b.h1('2. Company')
    b.table(['Item', 'Detail'], [
        ['Legal name', '[registered name]'], ['Licence', '[business or trade licence number and issue date]'],
        ['TIN', '[number]'], ['Address', '[address], Hawassa, Ethiopia'],
        ['Ownership', '[founders and share %]'], ['Group', 'Etel Family Technology and Business Group']], [1.6, 4.6])
    b.h1('3. The Problem')
    b.body('[Describe, in your own words and with one true example, how people in Hawassa move parcels and themselves today: waiting, unclear prices, no receipt, no safety checks, drivers without steady work. Add what you saw yourself.]')
    b.h1('4. The Solution')
    b.table(['Part', 'What it does'], [
        ['Customer app (Delivery)', 'Send a package, track it, pay, get a receipt'],
        ['Ride app', 'Request a ride with a trip-start PIN, SOS button and fare breakdown'],
        ['Driver and courier apps', 'Accept jobs, navigate, earn, see statements'],
        ['Service-giver page', 'For service providers who join the network'],
        ['Admin console', 'Pricing, commission and incentive plans, system health, support, reports'],
        ['EtelID', 'One account for every Etel service'],
        ['EtelPay (next)', 'Wallet for fares and parcels with escrow protection']], [1.8, 4.4])
    b.h1('5. Innovation and Intellectual Property')
    for t in ['One account and one wallet across delivery, rides and (next) the marketplace.',
              'Both delivery and ride-hailing on one driver network.',
              'Amharic and English from the start, for Ethiopian addresses and habits.',
              'Safety and trust: trip PIN, SOS, receipts with fare breakdown, optional Bluetooth receipt printing, admin two-step sign-in.',
              'A driver growth plan with caps and anti-abuse rules: launch commission holiday, daily bonuses, referral rewards.']:
        b.bullet(t)
    b.body('IP position: [state honestly. Registered: ... / Applied: ... / Not yet registered]. Planned: register the ETEL name and logo as a trademark and register the software for copyright, or request MoLS training support while this is in progress.')
    b.h1('6. Market')
    b.bullet('Target area: Hawassa first, then [cities].')
    b.bullet('Customers: [riders, senders, businesses, shops]. Estimated number: [figure and source].')
    b.bullet('Drivers and couriers: [estimated number who can join, and how many you have already spoken to].')
    b.bullet('Evidence: [surveys, interviews, pilot rides or deliveries. Use only what really happened.]')
    b.h2('Competition')
    b.table(['Competitor', 'What they offer', 'Our difference'], [
        ['[name]', '[service]', '[difference]'], ['[name]', '[service]', '[difference]'], ['Informal taxis and couriers', 'Phone calls, cash, no receipt', 'Price shown first, tracking, receipt, safety checks']], [1.6, 2.2, 2.4])
    b.h1('7. Business Model')
    b.bullet('Revenue: a platform commission on each delivery and ride [state the standard rate you will use with DBE].')
    b.bullet('Launch commission plan for new drivers: 0 percent for 60 days, 2 percent for the next 30 days, then the standard rate [confirm the live setting].')
    b.bullet('Later revenue: marketplace delivery jobs from EtelGebeya and wallet services from EtelPay, after their launch approvals.')
    b.bullet('Prices: set in the admin console [state base fare, per km, minimum fare once decided].')
    b.h1('8. Go-to-Market and Launch Plan')
    b.table(['Item', 'Plan'], [
        ['Launch zones', '[three zones in Hawassa]'], ['Launch date', '[date]'],
        ['Drivers in first 2 weeks', '[number you can sign up]'],
        ['Launch period rule', 'Capped: at most 90 days, or earlier when the 4-week average reaches 150 trips a day'],
        ['Driver bonuses and referrals', 'Daily trip bonus tiers, referral reward, monthly and per-driver caps, minimum fare and distance, admin void'],
        ['Marketing', '[monthly budget in ETB]. Channels: social media, posters, driver recruitment, partner shops'],
        ['Customer support', '[hours, people, phone]']], [1.9, 4.3])
    b.h1('9. Operations and Team')
    b.table(['Role', 'Name', 'Responsibility'], [
        ['Founder and CEO', '[name]', 'Strategy, partners, finance'],
        ['Technology', '[name]', 'System, security, releases'],
        ['Operations and drivers', '[name]', 'Driver onboarding, quality, support'],
        ['Marketing', '[name]', 'Launch and growth']], [1.7, 1.5, 3.0])
    b.body('Hiring plan with DBE funds: [roles and number].')
    b.h1('10. Technology and Security')
    b.bullet('Web and installable apps; Amharic and English; works on ordinary phones.')
    b.bullet('Documents: SDD, SRS, Security Documentation and User Guide (version 1.3).')
    b.bullet('Security: code-level review with fixes applied; INSA certificate [status and renewal date]; admin two-step sign-in; system health checks in the admin console.')
    b.bullet('Hosting: [current] with a plan to move to stronger hosting as volume grows [date and cost].')
    b.bullet('Payments: through EtelPay [state the NBE licence position clearly].')
    b.h1('11. Financial Plan')
    b.body('Three-year projections are in the workbook DBE_Financial_Projections.xlsx. Fill the yellow cells; the sheets calculate revenue, costs, profit and the break-even point. Summary to copy here once filled:')
    b.table(['', 'Year 1', 'Year 2', 'Year 3'], [
        ['Trips and parcels', '[ ]', '[ ]', '[ ]'], ['Revenue (ETB)', '[ ]', '[ ]', '[ ]'],
        ['Total costs (ETB)', '[ ]', '[ ]', '[ ]'], ['Profit or loss (ETB)', '[ ]', '[ ]', '[ ]']], [2.2, 1.3, 1.3, 1.3])
    b.h2('Key assumptions to state')
    b.bullet('Average fare, trips per driver per day, active drivers each month, standard commission, cost of drivers support, hosting, marketing.')
    b.h1('12. Funding Request and Use of Funds')
    b.table(['Use', 'Share (proposed, to confirm)', 'Amount (ETB)'], [
        ['Working reserve', '26%', '[ ]'], ['Marketing', '25%', '[ ]'], ['Promotion', '15%', '[ ]'],
        ['Driver bonuses', '12%', '[ ]'], ['Referral rewards', '10%', '[ ]'], ['Materials', '12%', '[ ]'],
        ['Total', '100%', '[amount requested]']], [2.2, 2.3, 1.7])
    b.body('Form: quasi-equity. Ownership offered: [percent]. Return and exit terms: as agreed with DBE after legal advice.')
    b.h1('13. Impact')
    b.bullet('Jobs and income for drivers and couriers: [target numbers].')
    b.bullet('Local employment in the company: [target].')
    b.bullet('Safer and more transparent transport and delivery; receipts and records that formalise informal work.')
    b.bullet('Keeps fees and data in Ethiopian hands; Amharic-first service.')
    b.h1('14. Risks and How We Handle Them')
    b.table(['Risk', 'Response'], [
        ['Slow driver or customer uptake', 'Launch commission holiday, referral rewards, small first zones'],
        ['Cost of incentives', 'Monthly caps and per-driver caps; plan runs only when switched on'],
        ['Security incident', 'Code review, two-step admin sign-in, health checks, INSA re-audit'],
        ['Hosting limits', 'Plan to upgrade hosting and backups [date]'],
        ['Regulation (payments)', 'Wallet is separate and waits for approvals; delivery works without it [confirm]'],
        ['Key-person risk', 'Documented systems (SDD, SRS, guides); [named backup people]']], [2.2, 4.0])
    b.h1('15. Milestones')
    b.table(['When', 'Milestone'], [
        ['Month 0', 'DBE decision; funds received'], ['Month 1', 'Hawassa launch in [3 zones]'],
        ['Month 3', 'End of launch period; first full-rate month'], ['Month 6', '[drivers and trips target]'],
        ['Month 12', '[second city / EtelGebeya delivery jobs / EtelPay wallet]'], ['Month 24', '[target]']], [1.4, 4.8])
    b.h1('16. Attachments')
    b.body('See the Papers Guide for the full list of attachments and where each comes from.')
    finish(b, out, 'DBE_Business_Plan_Etel_Delivery_Ride', 'DBE Business Plan')

# ---------------------------------------------------------------- letters
def letters(out):
    b = C.B()
    b.cover('Letters for the DBE Application', SUB, META)
    b.note('Three drafts: (A) cover letter to DBE, (B) request to the Ministry of Labor and Skills for training and pitching support, (C) brief for registering intellectual property. Fill the brackets, print on letterhead, sign and stamp.')

    b.h1('A. Cover Letter to the Development Bank of Ethiopia')
    for ln in ['Date: [date]  |  Ref: [reference]', 'To: The Development Bank of Ethiopia, Innovative Start-up Financing, Credit', 'Broz Tito Street (Kazanchis), Addis Ababa', 'Subject: Application for Innovative Start-up (Idea) Financing: Etel Delivery and Ride']:
        b.par(ln, after=2)
    b.par('', after=4)
    for t in ['Dear Sir or Madam,',
              'We, [company legal name], a start-up of Etel Family Technology and Business Group in Hawassa, apply for Innovative Start-up Financing under the Development Bank of Ethiopia programme.',
              'Our innovation is Etel Delivery and Ride, a single platform for parcel delivery and ride-hailing, with Amharic and English apps for customers, riders, couriers and drivers, one sign-in through EtelID, trust and safety features, and a driver growth plan with caps. The platform is built and ready to launch in Hawassa [state launch date or current traction].',
              'We confirm that: the innovator and the major shareholder are Ethiopian citizens; the business is implemented in Ethiopia; the business licence was issued on [date], less than five years ago; we are willing to share business ownership with the Bank through the programme; and we have working space and infrastructure at [address].',
              'We request [amount in ETB]. The plan for its use, our projections and all required documents are attached. We are ready to present, to demonstrate the system, and to answer any question.',
              'Yours faithfully,', '[Name], [title]  |  [Phone] | [Email]', 'Signature and stamp: ________________']:
        b.par(t, after=4)
    b.par('Attachments: business plan; financial projections; licence; Start-up Label Certificate [or request]; IP certificate [or MoLS support request]; ID copies; technical documents; proof of working space.', 9.5, italic=True)
    b.page_break()

    b.h1('B. Request to the Ministry of Labor and Skills')
    b.body('Use this letter only if the IP certificate is not ready. DBE states that early-stage start-ups without an IP certificate can be financed if the Ministry supports them with training and capacity building, including pitching.')
    for ln in ['Date: [date]', '', 'To: The Ministry of Labor and Skills [confirm the right directorate for start-up support]', '', 'Subject: Request for training and capacity-building support for an innovative start-up']:
        b.par(ln, after=2)
    b.par('', after=4)
    for t in ['Dear Sir or Madam,',
              'We are [company legal name], an Ethiopian start-up in Hawassa that has built Etel Delivery and Ride, a platform for parcel delivery and ride-hailing with Amharic and English apps. We are applying to the Development Bank of Ethiopia for Innovative Start-up Financing.',
              'We do not yet hold an intellectual property certificate. We therefore request the Ministry\'s support through training and capacity-building programmes, including refining our business model, developing our pitch, and other entrepreneurial training, and a letter confirming this support for our application.',
              'We attach a short description of the business and our registration papers. We are available at your convenience.',
              'Yours faithfully,', '', '[Name], [title]', '[Phone] | [Email]', 'Signature and stamp: ________________']:
        b.par(t, after=6)
    b.page_break()

    b.h1('C. Brief for Registering Intellectual Property')
    b.note('Check the current process and fees with the Ethiopian Intellectual Property Authority before applying. This brief is a starting list, not legal advice.')
    b.table(['What to protect', 'Type', 'What to prepare'], [
        ['ETEL name and logo (group and the transport logo)', 'Trademark', 'Logo files, list of services (delivery, transport, payments), applicant details'],
        ['Software of the apps and admin console', 'Copyright', 'Description of the work, author names, date of creation, a deposit copy [confirm what is accepted]'],
        ['Any novel technical method [if any]', 'Patent or utility model', 'Talk to an IP attorney first; do not publish details before filing'],
        ['App names and domain names', 'Trademark / registration', 'Domain ownership proof']], [2.2, 1.4, 2.6])
    b.h2('Steps')
    for t in ['List who created each work and confirm they have assigned rights to the company in writing.', 'Gather the files and descriptions above.', 'Visit or contact the IP authority and ask for the current forms, fees and timeline.', 'File, keep the receipt or acknowledgement, and attach it to the DBE application even before the certificate is issued.', 'If a certificate will take too long, use letter B.']:
        b.bullet(t, '•')
    finish(b, out, 'DBE_Letters_Etel_Delivery_Ride', 'DBE Letters')

# ---------------------------------------------------------------- papers guide
def guide(out):
    b = C.B()
    b.cover('DBE Papers Guide', SUB + ' | every paper, where it comes from, who does it', META)
    b.note('Tick each row as it is done. Where the issuing office or the rule is not certain, the row says confirm: check with the office before relying on it.')
    b.h1('1. Eligibility Papers (DBE criteria)')
    b.table(['Paper', 'What it proves', 'Where to get it', 'Who', 'Status'], [
        ['Business or trade licence', 'Company exists and is under 5 years old', 'Trade office (renewed licence) [confirm]', 'Dagi', '[ ]'],
        ['Start-up Label Certificate', 'Legitimacy and start-up status', 'The government body that issues start-up labels [confirm which office and requirements]', 'Dagi', '[ ]'],
        ['IP certificate', 'Intellectual property (DBE preference)', 'Ethiopian Intellectual Property Authority [confirm]. Or Ministry of Labor and Skills letter (Letter B)', 'Dagi', '[ ]'],
        ['Ethiopian citizenship proof', 'Innovator or major shareholder is Ethiopian', 'Kebele ID or passport; for Ethiopian-origin foreign nationals, the relevant document [confirm]', 'Founders', '[ ]'],
        ['Shareholding proof', 'Who owns the company', 'Memorandum or registration documents', 'Dagi', '[ ]'],
        ['Working space proof', 'Adequate space and infrastructure', 'Lease or ownership paper; photos of the office', 'Dagi', '[ ]']], [1.4, 1.5, 2.0, 0.6, 0.6])
    b.h1('2. Application Papers')
    b.table(['Paper', 'Source in this kit', 'Status'], [
        ['Cover letter to DBE', 'Letters, part A', '[ ]'], ['MoLS support request (if no IP certificate)', 'Letters, part B', '[ ]'],
        ['Business plan', 'Business Plan document', '[ ]'], ['Financial projections', 'Projections workbook', '[ ]'],
        ['Technical documents (SDD, SRS, Security, User Guide)', 'Ride v1.3 and Delivery sets already built', '[ ]'],
        ['Previous outline and criteria check', 'DBE Application Outline', '[ ]']], [3.0, 2.6, 0.6])
    b.h1('3. Evidence Papers')
    b.table(['Paper', 'Why it helps', 'Status'], [
        ['INSA security certificate or audit letter', 'Shows the system is secure', '[ ]'],
        ['Screenshots and a 2-minute demo video of the live apps', 'Shows the product works', '[ ]'],
        ['Driver and customer interest list (names, with permission)', 'Shows demand', '[ ]'],
        ['Letters of support from partners [if any]', 'Shows trust', '[ ]'],
        ['Bank statement or tax clearance [as DBE requests]', 'Shows the company is in order', '[ ]'],
        ['Pitch deck for the DBE meeting [to build]', 'The presentation', '[ ]']], [3.0, 2.6, 0.6])
    b.h1('4. Decisions Before Filing')
    for t in ['Which company applies: the Delivery and Ride company, with Pay and Gebeya as roadmap only.', 'How much ownership to offer DBE, and under what terms. Take DBE terms to a lawyer first.', 'The standard commission rate to state in the plan.', 'The launch date and the three launch zones.', 'Real traction numbers, or an honest statement that the launch is next.']:
        b.bullet(t)
    b.h1('5. Suggested Order of Work')
    b.table(['Step', 'Action'], [
        ['1', 'Confirm licence date, shareholding and citizenship papers'], ['2', 'Find out the exact Start-up Label procedure and apply'],
        ['3', 'File for IP registration or send letter B to MoLS'], ['4', 'Fill the projections workbook, then finish the business plan'],
        ['5', 'INSA re-audit and certificate renewal'], ['6', 'Prepare screenshots, demo video and the pitch'], ['7', 'Assemble the pack, send letter A, then follow up with DBE']], [0.6, 5.6])
    finish(b, out, 'DBE_Papers_Guide_Etel_Delivery_Ride', 'DBE Papers Guide')

# ---------------------------------------------------------------- projections workbook
def projections(out):
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment
    wb = Workbook()
    navy = PatternFill('solid', fgColor='0A1D4D'); yel = PatternFill('solid', fgColor='FFF4C2'); tint = PatternFill('solid', fgColor='EEF4FF')
    hf = Font(bold=True, color='F6C22B'); bf = Font(bold=True, color='0A1D4D')
    ws = wb.active; ws.title = 'Inputs'
    ws['A1'] = 'Etel Delivery and Ride: DBE projections. Fill the yellow cells (ETB, plain numbers). Nothing is pre-filled.'; ws['A1'].font = bf
    hdr = ['Input', 'Year 1', 'Year 2', 'Year 3', 'Note']
    for i, h in enumerate(hdr, 1):
        c = ws.cell(3, i, h); c.fill = navy; c.font = hf
    rows = [
        ('Active drivers and couriers (average)', 'From your signing plan'),
        ('Trips and parcels per driver per day', 'Real or pilot figure'),
        ('Operating days per year', 'e.g. days the service runs'),
        ('Average fare (ETB)', 'Set from pricing'),
        ('Blended commission rate (0.05 = 5%)', 'Include the launch holiday in Year 1'),
        ('Salaries and team cost (ETB)', 'Full team'),
        ('Rent and office (ETB)', ''),
        ('Hosting, maps, SMS (ETB)', ''),
        ('Gateway and bank fees (ETB)', ''),
        ('Licences, taxes, insurance (ETB)', ''),
        ('Marketing and promotion (ETB)', 'Launch budget split'),
        ('Driver bonuses and referral rewards (ETB)', 'Capped by the incentive plan'),
        ('Other costs (ETB)', ''),
        ('Contingency (0.10 = 10%)', 'Applied to total costs'),
        ('Funding received (ETB)', 'DBE amount in Year 1')]
    for r, (name, note) in enumerate(rows, 4):
        ws.cell(r, 1, name)
        for c in (2, 3, 4):
            ws.cell(r, c).fill = yel
        ws.cell(r, 5, note)
    ws.column_dimensions['A'].width = 46; ws.column_dimensions['E'].width = 40
    for col in 'BCD':
        ws.column_dimensions[col].width = 16
    p = wb.create_sheet('Projection')
    for i, h in enumerate(['Line', 'Year 1', 'Year 2', 'Year 3'], 1):
        c = p.cell(1, i, h); c.fill = navy; c.font = hf
    lines = ['Total trips and parcels', 'Gross fares (ETB)', 'Platform revenue (ETB)', 'Costs before contingency (ETB)',
             'Contingency (ETB)', 'Total costs (ETB)', 'Profit or loss (ETB)', 'Cumulative cash with funding (ETB)', 'Break-even trips per day']
    for r, name in enumerate(lines, 2):
        p.cell(r, 1, name).font = bf
    for ci, col in enumerate('BCD', 2):
        I = lambda row: 'Inputs!%s%d' % (col, row)
        p.cell(2, ci, '=%s*%s*%s' % (I(4), I(5), I(6)))
        p.cell(3, ci, '=%s*%s' % (col + '2', I(7)))
        p.cell(4, ci, '=%s*%s' % (col + '3', I(8)))
        p.cell(5, ci, '=SUM(Inputs!%s9:%s16)' % (col, col))
        p.cell(6, ci, '=%s*%s' % (col + '5', I(17)))
        p.cell(7, ci, '=%s+%s' % (col + '5', col + '6'))
        p.cell(8, ci, '=%s-%s' % (col + '4', col + '7'))
        prev = '' if col == 'B' else '+%s9' % chr(ord(col) - 1)
        p.cell(9, ci, '=%s+%s%s' % (I(18), col + '8', prev))
        p.cell(10, ci, '=IFERROR(%s/(%s*%s*%s),0)' % (col + '7', I(6), I(7), I(8)))
        for rr in range(2, 11):
            p.cell(rr, ci).number_format = '#,##0'
    p.column_dimensions['A'].width = 40
    for col in 'BCD':
        p.column_dimensions[col].width = 18
    n = wb.create_sheet('Notes')
    for i, t in enumerate(['How it works:',
                           '1. Fill Inputs. Use real or pilot figures. Leave a cell empty rather than guessing.',
                           '2. Projection recalculates: trips = drivers x trips per driver per day x operating days; revenue = trips x average fare x commission.',
                           '3. Break-even trips per day = total costs / (average fare x commission x operating days).',
                           '4. Cumulative cash adds the DBE funding in Year 1, then each year result.',
                           '5. Copy the Year 1 to 3 summary into the Business Plan, section 11. The numbers must match.',
                           '6. Show DBE the assumptions as well as the totals.'], 1):
        n.cell(i, 1, t)
    n.column_dimensions['A'].width = 120
    wb.save(out)

def main(d):
    os.makedirs(d, exist_ok=True)
    plan(os.path.join(d, 'DBE_Business_Plan_Etel_Delivery_Ride.docx'))
    letters(os.path.join(d, 'DBE_Letters_Etel_Delivery_Ride.docx'))
    guide(os.path.join(d, 'DBE_Papers_Guide_Etel_Delivery_Ride.docx'))
    projections(os.path.join(d, 'DBE_Financial_Projections_Etel_Delivery_Ride.xlsx'))

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '/tmp/dbe_kit')
