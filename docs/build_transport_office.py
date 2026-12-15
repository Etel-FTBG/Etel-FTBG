# Builds the request letter and support sheet for the Hawassa City Transport and Logistics Office
# (Etel Delivery and Ride). Anything Etel must supply is in [square brackets]; no figure is invented.
# Run from this folder:  python3 build_transport_office.py OUT_DIR   (needs python-docx, Pillow)
import os, sys
import build_company_docs as C
import build_ride_v13 as R

VER = '1.0'
SUB = 'Etel Delivery and Ride'

def build(out):
    b = C.B()
    b.par('Date: ___/___/____          Ref: [reference]', after=8)
    for ln in ['To: Hawassa City Administration, Transport and Logistics Office [confirm exact office name]',
               'Hawassa, Sidama Region',
               'Subject: Request for recognition and support for Etel Delivery and Ride, a local ride and delivery platform']:
        b.par(ln, bold=(ln.startswith('Subject')), after=2)
    b.par('', after=4)
    for t in ['Dear Sir or Madam,',
              'I, Dagmawi Dikasso Aydiko, founder of Etel Family Technology and Business Group in Hawassa, introduce Etel Delivery and Ride, a platform built in Hawassa for parcel delivery and ride-hailing. Customers see the fare before the trip; every trip has a PIN, an SOS button and a receipt; drivers and couriers see their own earnings; and the office can be given clear records. The apps work in Amharic, Afan Oromo and English.',
              'The Federal Ministry of Transport advised us that licensing and supervision of this service in Hawassa belong to the Sidama Region and Hawassa City, not to the federal level. We therefore come to your office first, because we want to start the right way and work under your rules.',
              'We respectfully request: (1) written guidance on the permit or licence category our platform needs and the papers to submit; (2) a way to verify the licences and vehicles of the drivers who join us; (3) guidance on approved tariffs and on pick-up points; (4) a pilot arrangement with your office for the first months; and (5) a letter of support, which we also need for our application to the Development Bank of Ethiopia. The details are on the attached sheet.',
              'We would be glad to demonstrate the system to your team and to answer any question. Please tell us a convenient time and the contact person.',
              'Yours faithfully,']:
        b.par(t, after=5)
    b.par('Dagmawi Dikasso Aydiko', bold=True, after=1)
    b.par('Phone: 0924445206 / 0966734664   |   Email: Dagmawidikasso16@gmail.com', after=3)
    b.par('Signature and stamp: ________________', after=3)
    b.par('Attachments: support request sheet; business licence; TIN certificate; ID copy; short system description or demo link.', 9.5, italic=True)
    b.page_break()

    b.h1('Support Request Sheet')
    b.body('What we ask of the Hawassa City Transport and Logistics Office, and what we give in return.')
    b.table(['What we ask', 'Why it helps', 'Our commitment'], [
        ['1. Written guidance on the permit or licence category for a ride and delivery platform, and the papers needed', 'We operate lawfully from day one', 'We submit every paper requested and follow the rules'],
        ['2. A way to check each driver\'s licence, vehicle ownership and route permit (or a stated list of papers we should check)', 'Only registered vehicles and licensed drivers join', 'We accept a driver only after these checks; we give the office the list on request'],
        ['3. Guidance on approved tariffs by vehicle type (motorbike, bajaj, qute, car, minibus)', 'Fares stay fair and within city rules', 'Fares are shown before the trip and follow approved tariffs'],
        ['4. Agreed pick-up and drop-off points, and permission to meet drivers at stations or terminals [confirm]', 'Less congestion and fewer disputes at stations', 'We keep to the points and instructions you set'],
        ['5. A pilot arrangement for the first months in agreed zones, with a focal person', 'Tests the service under supervision before wider launch', 'Monthly report to your office: trips, vehicle types, complaints and safety incidents (no private customer data)'],
        ['6. Joint driver training on road safety and customer care [if you run it]', 'Safer service and better trained drivers', 'We bring the drivers, the venue support and the training material'],
        ['7. A letter of support for our funding application and other funders', 'Funders need to see local government backing', 'We share progress with your office']],
        [2.6, 1.9, 2.0])
    b.h2('What the platform gives the city')
    for t in ['Trip records and receipts, so rides and deliveries are traceable.',
              'Safety features: trip PIN, SOS button, driver and vehicle details shown before the trip.',
              'Earnings records for drivers and couriers, and new work for local people.',
              'Local ownership and support in Hawassa, with data kept under Etel\'s own control.']:
        b.bullet(t, '•')
    b.note('Before sending: confirm the exact office name, the right desk, and whether the Sidama Region Transport Bureau must also be copied. Do not promise dates or numbers the office has not agreed.')
    R.VERSION = VER
    R.letterhead(b.doc, 'Hawassa_Transport_Request', 'Transport Office Request')
    b.doc.save(out)


def amharic(out):
    """Short one-page Amharic version, in the same plain style as the Etel Madeya letter."""
    from docx.oxml.ns import qn
    b = C.B()
    L = [
     ('ቀን፡ ………………………………', 0), ('ለሀዋሳ ከተማ አስተዳደር ትራንስፖርትና ሎጂስቲክስ መምሪያ [የመ/ቤቱን ትክክለኛ ስም ያረጋግጡ]', 0), ('ሀዋሳ፤', 0),
     ('ጉዳዩ፡- የእውቅናና የስራ ትብብር እንዲደረግ ስለመጠየቅ', 1),
     ('አመልካች እኔ ዳግማዊ ዲቃሶ አይዲኮ ስሆን የማመለክተውም ጉዳይ እንደሚከተለው ይሆናል፤-', 0),
     ('እንደሚታወቀው በከተማችን የሰዎችና የእቃ ማመላለሻ አገልግሎት በአብዛኛው በስልክ ጥሪና በአካል በመነጋገር የሚከናወን ሲሆን፤ ዋጋው በቦታው ላይ የሚደራደርበት፣ ደረሰኝና የጉዞ መዝገብ የሌለው፣ ተጠቃሚው አሽከርካሪውን ከመሳፈሩ በፊት የማያውቅበት፣ እንዲሁም አሽከርካሪዎችና ተላላኪዎች የስራና የገቢ መዝገብ የሌላቸው ሆኖ ይታያል፡፡ ይህንን ችግር የሚቀርፍ፤ የጉዞ ዋጋ ከጉዞው በፊት የሚታይበት፣ የጉዞ ፒን፣ የአደጋ ጊዜ ጥሪ (SOS) እና ደረሰኝ ያለው፣ የአሽከርካሪዎችንና የተሸከርካሪዎችን መረጃ የሚይዝ፣ ለሚመለከተው የመንግስት አካል የተጠቃለለ ሪፖርት ማቅረብ የሚያስችል፣ በአማርኛ፣ በአፋን ኦሮሞና በእንግሊዝኛ የሚሰራ “ኢትኤል ዴሊቨሪ እና ራይድ” የተባለ ዲጂታል የእቃ ማድረሻና የትራንስፖርት መተግበሪያ በሀዋሳ አበልጽጌያለሁ፡፡', 0),
     ('የፌደራል ትራንስፖርት ሚኒስቴርም የዚህ አገልግሎት ፈቃድና ቁጥጥር የሲዳማ ክልልና የሀዋሳ ከተማ አስተዳደር ስልጣን መሆኑን ስለገለጸልን ወደ መ/ቤታችሁ መጥተናል፡፡ ስለሆነም በህጉ መሰረት ለመስራት እንዲያስችለን፡- (1) አገልግሎቱ ሊያገኝ የሚገባው የፈቃድ አይነትና የሚቀርቡ ሰነዶች እንዲገለጽልን፤ (2) የሚመዘገቡ አሽከርካሪዎችንና ተሸከርካሪዎችን ማረጋገጥ የምንችልበት አሰራር እንዲመቻች፤ (3) የታሪፍና የመጫኛ/ማውረጃ ቦታዎች አቅጣጫ እንዲሰጠን፤ (4) ለመጀመሪያዎቹ ወራት በጋራ የሙከራ ስራ እንድንሰራ እንዲፈቀድልን፤ (5) ለኢትዮጵያ ልማት ባንክ ለምናቀርበው የፋይናንስ ጥያቄ የድጋፍ ደብዳቤ እንዲሰጠን በትህትና አመለክታለሁ፡፡', 0),
     ('ከሰላምታ ጋር!', 0), ('ዳግማዊ ዲቃሶ አይዲኮ', 1), ('ስልክ፡ 0924445206 / 0966734664', 0), ('ፊርማና ማህተም፡ ________________', 0),
    ]
    for t, bold in L:
        b.par(t, bold=bool(bold), after=6)
    for p in b.doc.paragraphs:
        for r in p.runs:
            r.font.name = 'Nyala'
            rf = r._r.get_or_add_rPr().rFonts
            for k in ('w:ascii', 'w:hAnsi', 'w:cs', 'w:eastAsia'):
                rf.set(qn(k), 'Nyala')
    R.VERSION = VER
    R.letterhead(b.doc, 'Hawassa_Transport_Request_Am', 'Transport Office Request (Amharic)')
    b.doc.save(out)

def _fonts(b, am):
    from docx.oxml.ns import qn
    if not am: return
    for p in b.doc.paragraphs:
        for r in p.runs:
            r.font.name = 'Nyala'
            rf = r._r.get_or_add_rPr().rFonts
            for k in ('w:ascii', 'w:hAnsi', 'w:cs', 'w:eastAsia'):
                rf.set(qn(k), 'Nyala')

def madeya(out, am):
    """Etel Madeya (fuel queue system): request for recognition and cooperation, Hawassa Trade and Market Development Office.
    Text follows the founder's own letter; the English is a faithful rendering of it."""
    b = C.B()
    if am:
        L = [('ቀን፡ ………………………………', 0), ('ለሀዋሳ ከተማ አስተዳደር ንግድና ገበያ ልማት መምሪያ', 0), ('ሀዋሳ፤', 0),
         ('ጉዳዩ፡- የስራ ትብብር እንዲደረግ ስለመጠየቅ', 1),
         ('አመልካች እኔ ዳግማዊ ዲቃሶ አይዲኮ ስሆን የማመለክተውም ጉዳይ እንደሚከተለው ይሆናል፤-', 0),
         ('እንደሚታወቀው የነዳጅ ስርጭትና ቁጥጥር ስራ ምርት ለተጠቃሚው የህብረተሰብ ክፍል በፍትሐዊነት ለማድረስ እንዲሁም በመንግስት ከፍተኛ ገንዘብ ድጎማ የሚቀርበው ይህ ሀብት እንዳይበዘበዝ መንግስታችን ልዩ ትኩረት በመስጠት የራሱን ባለሙያዎች በየማደያዎቹ በመመደብ የቁጥጥር ስራውን እያከናወነ መሆኑ ይታወቃል፡፡ ይሁን እንጂ ካለው የምርት አቅርቦት ማነስም ሆነ ከሚታዬው የዓለም የዘርፉ ተግዳሮት የተነሳ እንዲሁም ከግለሰቦች ስግብግብ ባህርይ በየማደያው ምርቶችን ለማዳረስ የወረፋ ማስከበር ስራው በተለምዶ ሲሰራ እጅግ አሰልቺና ለማጭበርበር በሚያመች መልኩ ሲከናወን ይታያል፡፡ በመሆኑም ይህንን ችግር የሚቀርፍ፤ የተጠቃሚዎችን ወረፋ ጠብቆ የመቅዳት ስራ ዲጅታል በሆነ መንገድ በመመዝገብ፤ የቀዱ ዳግም ለመቅዳት የሚመጡ አጭበርባሪዎች በቀላሉ ለመለየት፤ አላስፈላጊ ሰልፎችንና ወከባዎችን ለመከላከል የሚያስችል እና ስራውን የሚያቀል ለቁጥጥር የሚያመች የስራውን ሪፖርት ለሚፈልገው መንግስት አካል በቀላሉ የተጠቃለለ የስራ ሪፖርት ማቅረብ የሚያስችል ዲጂታል ሶፍትዌር ያበለጸግሁ እና ይህንንም ሶፍትዌር ላለፉት ሶስት ሳምንታት በተለያዩ ማደያ ከእናንተ ባለሙያዎች ጋር በትብብር የሙከራ ስራዎችን አከናውነን ውጤታማ ስራ መሰራቱን የተረዳን ስለሆነ በቀጣይም ይህንን ችግር ለመፍታት በሙሉ አቅም ለመስራት እንዲያስችለን ከመ/ቤታችሁ በኩል እውቅናና የስራ ትብብር እንዲደረግልን ስል በትህትና አመለክታለሁ፡፡', 0),
         ('ከሰላምታ ጋር!', 0), ('ዳግማዊ ዲቃሶ አይዲኮ', 1), ('ስልክ፡ 0924445206 / 0966734664', 0), ('ፊርማና ማህተም፡ ________________', 0)]
    else:
        L = [('Date: ___/___/____', 0), ('To: Hawassa City Administration, Trade and Market Development Office', 0), ('Hawassa', 0),
         ('Subject: Request for cooperation and formal recognition', 1),
         ('I, Dagmawi Dikasso Aydiko, the applicant, submit the following matter for your consideration:', 0),
         ('It is well known that the government places special emphasis on the distribution and regulation of petroleum products to ensure they reach the public equitably. Because this resource is heavily subsidized by the state, the government has assigned its own personnel to fuel stations to oversee operations and prevent exploitation. However, because of limited product supply, global challenges in the sector, and the greed of certain individuals, the traditional way of managing queues at fuel stations has become inefficient, tedious and open to fraud.', 0),
         ('A solution is therefore needed that digitizes queue management and refueling, so that people who try to refuel more than once can be identified easily, unnecessary queues and disruptions are prevented, oversight is easier, and a complete work report can be given to the relevant government authority. I have developed a digital software system for this purpose. Over the past three weeks we have carried out pilot tests of the system at several service stations in cooperation with your technical staff, and the results were successful.', 0),
         ('Given these results, I respectfully request your office\'s formal recognition and cooperation, so that we can work at full capacity to resolve these problems.', 0),
         ('Yours faithfully,', 0), ('Dagmawi Dikasso Aydiko', 1), ('Phone: 0924445206 / 0966734664   |   Email: Dagmawidikasso16@gmail.com', 0), ('Signature and stamp: ________________', 0)]
    for t, bold in L:
        b.par(t, bold=bool(bold), after=6)
    _fonts(b, am)
    R.VERSION = VER
    R.letterhead(b.doc, 'Madeya_Request_' + ('Am' if am else 'En'), 'Etel Madeya Request')
    b.doc.save(out)

if __name__ == '__main__':
    d = sys.argv[1] if len(sys.argv) > 1 else '/tmp/transport'
    os.makedirs(d, exist_ok=True)
    build(os.path.join(d, 'Hawassa_Transport_Office_Request_Etel_Ride.docx'))
    amharic(os.path.join(d, 'Hawassa_Transport_Office_Request_Etel_Ride_Amharic.docx'))
    madeya(os.path.join(d, 'Madeya_Request_Trade_Office_English.docx'), False)
    madeya(os.path.join(d, 'Madeya_Request_Trade_Office_Amharic.docx'), True)
