# Builds the DBE Idea Financing application outline for Etel Delivery and Ride (English), in the Etel group look.
# Written from the DBE Idea Financing page (7 eligibility points) and the repository notes. No numbers are invented:
# anything Etel must supply is in [square brackets].
# Run from this folder:  python3 build_dbe_outline.py OUT_DIR   (needs python-docx and Pillow)
import os, sys
import build_company_docs as C
import build_ride_v13 as R

VER = '1.0'
STATUS = ('Status: a working outline to prepare the application. It is not a submitted application. '
          'Items in [square brackets] must be filled or confirmed by the Etel team before anything is sent to DBE.')
META = ['Version %s | %s | Etel Family Technology and Business Group' % (VER, C.DATE), STATUS]

def build(out):
    b = C.B()
    b.cover('DBE Idea Financing: Application Outline', 'Etel Delivery and Ride', META)
    b.note('Purpose: to prepare the application to the Development Bank of Ethiopia (DBE) Innovative Start-up (Idea) Financing. The applicant is the Delivery and Ride company. EtelPay and EtelGebeya are shown only as the next stage; they are not part of the request.')

    b.h1('1. Applicant Summary')
    b.table(['Item', 'Entry'], [
        ['Applicant', 'Etel Delivery and Ride, part of Etel Family Technology and Business Group, Hawassa'],
        ['Legal name and licence', '[Registered company name] / business or trade licence no. [number], issued [date]'],
        ['Founder and major shareholder', '[Name(s), Ethiopian citizen, share %]'],
        ['What it does', 'One platform for parcel delivery and ride-hailing: customers, riders, couriers and service providers, with an admin console'],
        ['Where', 'Hawassa first; [next cities]'],
        ['Stage', 'Built and ready to launch in Hawassa. [Add launch date, or traction if already live]'],
        ['Request', '[Amount in ETB] under DBE quasi-equity Innovative Start-up Financing']], [1.7, 4.5])

    b.h1('2. Fit with the DBE Criteria')
    b.body('DBE lists seven points. Status below is an honest first read; it must be confirmed against the real papers.')
    b.table(['#', 'DBE requirement', 'Etel Delivery and Ride', 'Status / action'], [
        ['1', 'IP certificate (or MoLS training support if none)', 'No IP certificate known', 'GAP. Apply for IP registration of the software and brand, or request the MoLS route (training and pitching support)'],
        ['2', 'Ethiopian innovator or major shareholder; innovative idea', 'Ethiopian family-owned group. Innovation: see Section 3', 'Likely fits. Confirm shareholding papers'],
        ['3', 'Implemented in Ethiopia; not more than 5 years since licence', 'Operates in Hawassa', 'CONFIRM licence date of this company'],
        ['4', 'Willing to share ownership with DBE', 'Owner decision needed', 'DECIDE: share offered [%], and which company holds it'],
        ['5', 'Start-up Label Certificate', 'Not confirmed', 'CONFIRM. If missing, ask the issuing authority how to obtain it'],
        ['6', 'Working space and infrastructure', 'Office in Hawassa; systems on hosted servers', 'Likely fits. Prepare the hosting answer (see Section 7)'],
        ['7', 'Business plan and documents', 'Technical documents ready (Section 5). Business plan and projections not yet written for DBE', 'PARTLY READY. Write the DBE business plan and financial projections']], [0.3, 1.8, 2.1, 2.0])

    b.h1('3. The Innovation')
    b.body('What makes Etel Delivery and Ride different from existing offerings in Ethiopia:')
    b.bullet('One account for everything. Customers sign in once with EtelID and use the same account for delivery, rides, and later the wallet and the marketplace.')
    b.bullet('Both delivery and ride-hailing on one platform, with one driver network, one wallet and one admin console, instead of separate apps.')
    b.bullet('Built in Amharic and English from the start, for Ethiopian streets, addresses and payment habits.')
    b.bullet('Trust and safety features: trip-start PIN, SOS button, receipts with the fare breakdown, optional Bluetooth thermal receipt printing, admin two-step sign-in.')
    b.bullet('A driver growth system designed to prevent abuse: launch commission holiday, bonuses and referral rewards with monthly caps and anti-farming rules.')
    b.bullet('Works as a web app and an installable app, so it runs on ordinary phones with weak connections.')
    b.note('Say in the application what is genuinely new. Do not claim features that are not live.')

    b.h1('4. Problem and Market')
    b.bullet('Problem: [describe the delivery and ride problem in Hawassa and similar cities in your own words, with a real example].')
    b.bullet('Market size: [number of target customers and drivers, with the source]. Do not use figures that cannot be sourced.')
    b.bullet('Competition: [list who operates in Hawassa today and how Etel differs].')
    b.bullet('Customers: riders, parcel senders, businesses that need deliveries, drivers and couriers who earn from the platform.')

    b.h1('5. Product Readiness')
    b.table(['Evidence', 'State'], [
        ['Apps', 'Customer app, Ride app, Driver app, Courier page, Service-giver page, Admin console [confirm which are live for users]'],
        ['Technical documents', 'SDD, SRS, Security Documentation and User Guide, version 1.3, in the Etel group look'],
        ['Security review', 'Code-level findings recorded and fixes applied. INSA certificate: [status and renewal date]. A new INSA re-audit is [planned / date]'],
        ['Languages', 'English and Amharic. The Amharic is a draft until reviewed by a native speaker [confirm]'],
        ['Launch plan', 'Hawassa launch with a driver commission holiday, bonus and referral plan, capped launch period'],
        ['Traction', '[Real numbers only: registered drivers, trips, parcels, revenue. If none yet, say that the launch is next.]']], [1.6, 4.6])

    b.h1('6. Business Model')
    b.bullet('Delivery and ride fares, with a platform commission on each trip [confirm the rate to state to DBE; marketing material does not show it].')
    b.bullet('Launch: new drivers pay 0 percent for the first 60 days, 2 percent for the next 30 days, then the standard rate [confirm current setting].')
    b.bullet('Launch growth spending is capped and tracked in the admin console.')
    b.bullet('Later: more services on the same network (EtelPay wallet, EtelGebeya marketplace delivery).')

    b.h1('7. Technology, Hosting and Risk')
    b.body('Expect these questions and prepare short answers:')
    b.table(['Question', 'Answer to prepare'], [
        ['Why shared hosting?', '[Current setup, backups, and the plan to move to stronger hosting as volume grows, with a date and cost]'],
        ['Who maintains it?', '[Named people or team, and what happens if one leaves]'],
        ['What if it fails?', '[Backups, recovery steps, and a health check that already exists in the admin console]'],
        ['Is the data safe?', 'Point to the security review, two-step sign-in for admins, and the INSA re-audit plan'],
        ['Does it handle money?', 'Payments go through EtelPay. [Explain the NBE licence position for EtelPay clearly]']], [1.8, 4.4])

    b.h1('8. Roadmap: EtelPay and EtelGebeya')
    b.body('These two are built and waiting to be published. Present them as the next stage that adds volume to the delivery network, not as assets or revenue of this application.')
    b.bullet('EtelGebeya: marketplace orders create delivery jobs for the Delivery network (the link is built and is switched on when launched).')
    b.bullet('EtelPay: the wallet for fares, parcels and marketplace payments, with escrow for buyer protection.')
    b.bullet('Both depend on approvals and launch dates: [dates / status].')

    b.h1('9. Financing Request')
    b.table(['Item', 'Entry'], [
        ['Amount requested', '[ETB]'],
        ['Form', 'Quasi-equity (Innovative Start-up Financing)'],
        ['Ownership offered to DBE', '[percent, to be decided by the owners]'],
        ['Use of funds', 'Proposed split, to be confirmed: Reserve 26 percent, Marketing 25, Promotion 15, Driver bonuses 12, Referral 10, Materials 12'],
        ['Milestones', '[Launch, first 1,000 trips, driver count, break-even point]'],
        ['Repayment or return to DBE', '[Per DBE terms. Do not agree until a lawyer has read them]']], [1.8, 4.4])
    b.note('Sharing ownership is a serious step. Take the DBE terms to a lawyer before agreeing to any percentage.')

    b.h1('10. Documents to Prepare')
    for t in ['Company registration, business or trade licence, and TIN [attach]',
              'Start-up Label Certificate [attach, or note how it will be obtained]',
              'IP certificate, or the MoLS support request letter',
              'ID copies of the founders and proof of Ethiopian citizenship',
              'Business plan and 3-year projections for DBE [to be written]',
              'Technical documents: SDD, SRS, Security Documentation, User Guide (version 1.3)',
              'INSA security certificate or audit letter [status]',
              'Proof of working space (lease or ownership)',
              'Screenshots or a short demo of the live apps']:
        b.bullet(t)

    b.h1('11. Action List Before Applying')
    b.table(['Action', 'Owner', 'Status'], [
        ['Confirm licence date is under 5 years', 'Dagi', '[ ]'],
        ['Check for a Start-up Label Certificate; apply if missing', 'Dagi', '[ ]'],
        ['IP registration, or MoLS training request', 'Dagi', '[ ]'],
        ['Decide the ownership share to offer', 'Owners and lawyer', '[ ]'],
        ['INSA re-audit and certificate renewal', 'Dagi', '[ ]'],
        ['Native Amharic review of the apps', 'Reviewer', '[ ]'],
        ['Write the DBE business plan and projections', 'Dagi with Claude', '[ ]'],
        ['Prepare the hosting and NBE answers', 'Dagi', '[ ]'],
        ['Collect real traction numbers (or state the launch plan)', 'Dagi', '[ ]']], [3.3, 1.7, 1.2])

    R.VERSION = VER
    R.letterhead(b.doc, 'DBE_Idea_Financing_Outline_Etel_Delivery_Ride', 'DBE Application Outline')
    b.doc.save(out)

if __name__ == '__main__':
    d = sys.argv[1] if len(sys.argv) > 1 else '/tmp/dbe_out'
    os.makedirs(d, exist_ok=True)
    build(os.path.join(d, 'DBE_Idea_Financing_Outline_Etel_Delivery_Ride.docx'))
