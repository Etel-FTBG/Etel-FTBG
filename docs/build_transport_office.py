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
              'I, Dagmawi Dikasso Aydiko, founder of Etel Family Technology and Business Group in Hawassa, respectfully introduce Etel Delivery and Ride, a local platform I built to make passenger transport and parcel delivery in our city safer, fairer and easier to oversee.',
              'We appreciate the work your office does to keep transport in Hawassa orderly and safe. Our platform is built to support that work. Customers see the fare before the trip; every trip has a PIN, an SOS button and a receipt; the driver and vehicle details are known before the ride; drivers and couriers keep a record of their trips and earnings; and your office can receive clear summary reports. This replaces fares agreed on the spot and trips with no record, and creates new work for local drivers and couriers. The apps work in Amharic, Afan Oromo and English.',
              'The Federal Ministry of Transport advised us that licensing and supervision of this service in Hawassa belong to the Sidama Region and Hawassa City. We therefore came to your office first, because we want to work under your rules and together with you.',
              'To start the right way, we respectfully request: (1) guidance on the permit or licence category our platform needs and the papers to submit; (2) a way to verify the licences and vehicles of the drivers who join; (3) guidance on approved tariffs and pick-up points; (4) a pilot arrangement with your office for the first months; and (5) a letter of support, which we also need for our application to the Development Bank of Ethiopia. The details are on the attached sheet.',
              'We would be glad to demonstrate the system to your team, to improve it with your feedback, and to report to you regularly. Please tell us a convenient time and the contact person.',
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
     ('በከተማችን የተሳፋሪና የእቃ ማመላለሻ አገልግሎት የተሻለ፣ ደህንነቱ የተጠበቀና ለቁጥጥር የሚያመች እንዲሆን መምሪያችሁ እያከናወነ ያለውን ስራ እናደንቃለን፡፡ ይህንኑ ስራ ለመደገፍ እንዲቻል “ኢትኤል ዴሊቨሪ እና ራይድ” የተባለ የሀገር ውስጥ ዲጂታል የትራንስፖርትና እቃ ማድረሻ መተግበሪያ በሀዋሳ አበልጽጌያለሁ፡፡', 0),
     ('መተግበሪያው ተጠቃሚው የጉዞ ዋጋውን ከጉዞው በፊት እንዲያውቅ፣ እያንዳንዱ ጉዞ የጉዞ ፒን፣ የአደጋ ጊዜ ጥሪ (SOS) እና ደረሰኝ እንዲኖረው፣ የአሽከርካሪውና የተሸከርካሪው መረጃ አስቀድሞ እንዲታወቅ፣ አሽከርካሪዎችና ተላላኪዎች የጉዞና የገቢ መዝገብ እንዲኖራቸው፣ እንዲሁም ለመምሪያው የተጠቃለለ ሪፖርት በቀላሉ እንዲቀርብ ያስችላል፡፡ በዚህም በቦታው ብቻ የሚደራደር ዋጋንና መዝገብ የሌለው ጉዞን በመተካት ለአካባቢው አሽከርካሪዎችና ተላላኪዎች አዲስ የስራ እድል ይፈጥራል፡፡ መተግበሪያው በአማርኛ፣ በአፋን ኦሮሞና በእንግሊዝኛ ይሰራል፡፡', 0),
     ('የፌደራል ትራንስፖርት ሚኒስቴርም የዚህ አገልግሎት ፈቃድና ቁጥጥር የሲዳማ ክልልና የሀዋሳ ከተማ አስተዳደር ስልጣን መሆኑን ስለገለጸልን በህጉ መሰረት ከእናንተ ጋር ተቀራርበን ለመስራት ወደ መ/ቤታችሁ መጥተናል፡፡ ስለሆነም፡- (1) አገልግሎቱ ሊያገኝ የሚገባው የፈቃድ አይነትና የሚቀርቡ ሰነዶች እንዲገለጽልን፤ (2) የሚመዘገቡ አሽከርካሪዎችንና ተሸከርካሪዎችን ማረጋገጥ የምንችልበት አሰራር እንዲመቻች፤ (3) የታሪፍና የመጫኛ/ማውረጃ ቦታዎች አቅጣጫ እንዲሰጠን፤ (4) ለመጀመሪያዎቹ ወራት በጋራ የሙከራ ስራ እንድንሰራ እንዲፈቀድልን፤ (5) ለኢትዮጵያ ልማት ባንክ ለምናቀርበው የፋይናንስ ጥያቄ የድጋፍ ደብዳቤ እንዲሰጠን በትህትና አመለክታለሁ፡፡ ስርዓቱን በእናንተ አስተያየት መሰረት ለማሻሻልና በየጊዜው ሪፖርት ለማቅረብ ዝግጁ ነን፡፡', 0),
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
    """Etel Madeya (fuel queue system): positive request for recognition and cooperation,
    Hawassa Trade and Market Development Office. Features named here exist in EtelMadeya/."""
    b = C.B()
    if am:
        L = [('ቀን፡ ………………………………', 0), ('ለሀዋሳ ከተማ አስተዳደር ንግድና ገበያ ልማት መምሪያ', 0), ('ሀዋሳ፤', 0),
         ('ጉዳዩ፡- የዲጂታል ወረፋ ስርዓቱ ውጤታማ መሆኑን ተከትሎ እውቅናና የስራ ትብብር እንዲደረግ ስለመጠየቅ', 1),
         ('አመልካች እኔ ዳግማዊ ዲቃሶ አይዲኮ ስሆን የማመለክተውም ጉዳይ እንደሚከተለው ይሆናል፤-', 0),
         ('መንግስት የነዳጅ ስርጭትና ቁጥጥር ስራ ምርቱ ለህብረተሰቡ በፍትሐዊነት እንዲደርስና በከፍተኛ ድጎማ የሚቀርበው ይህ ሀብት በአግባቡ ስራ ላይ እንዲውል ልዩ ትኩረት ሰጥቶ ባለሙያዎቹን በየማደያው መድቦ እያከናወነ ያለውን ስራ በከፍተኛ አክብሮት እናደንቃለን፡፡ ይህንኑ የመንግስት ጥረት ለመደገፍ እንዲቻል “ኢትኤል ማደያ” የተባለ ዲጂታል የወረፋ አስተዳደር ሶፍትዌር በሀዋሳ አበልጽጌያለሁ፡፡', 0),
         ('ሶፍትዌሩ ተጠቃሚዎች በተሽከርካሪ ታርጋ ቁጥር ተመዝግበው ወረፋቸውን በቅደም ተከተል እንዲጠብቁ፣ የቀዳ ተሽከርካሪ ዳግም ለመቅዳት ሲመጣ በቀላሉ እንዲለይ፣ አላስፈላጊ ሰልፍና ወከባ እንዲቀንስ ያደርጋል፡፡ እንዲሁም የማደያ ባለሙያዎችን የእለት ስራ በማቅለል፣ የተጠቃለለ የስራ ሪፖርት ለሚመለከተው የመንግስት አካል በቀላሉ እንዲቀርብ ያስችላል፡፡', 0),
         ('ይህንን ሶፍትዌር ላለፉት ሶስት ሳምንታት በተለያዩ ማደያዎች ከእናንተ ባለሙያዎች ጋር በትብብር የሙከራ ስራ አከናውነን፤ ስርዓቱ የወረፋ አስተዳደሩን ችግር በመፍታት ረገድ ውጤታማ መሆኑን በጋራ አረጋግጠናል፡፡ ለዚህ መልካም ትብብር የመምሪያውን ባለሙያዎች እናመሰግናለን፡፡', 0),
         ('በመሆኑም ይህንን የተሳካ ውጤት ለማስቀጠልና ከመንግስት ጋር ተቀራርበን ለመስራት እንዲያስችለን፡- (1) ስርዓቱ በመ/ቤታችሁ እውቅና እንዲያገኝ፤ (2) በሌሎች ማደያዎች ላይም በእናንተ አቅጣጫና ቁጥጥር ስር እንዲስፋፋ፤ (3) ከባለሙያዎቻችሁ ጋር የሚቀጥል የጋራ የስራና የሪፖርት አሰራር እንዲኖር፤ (4) የሙከራውን ውጤት የሚገልጽ የድጋፍ ደብዳቤ እንዲሰጠን በትህትና አመለክታለሁ፡፡ ስርዓቱን በእናንተ አስተያየትና መመሪያ መሰረት ለማሻሻል ሙሉ ዝግጁነት አለን፡፡', 0),
         ('ከሰላምታ ጋር!', 0), ('ዳግማዊ ዲቃሶ አይዲኮ', 1), ('ስልክ፡ 0924445206 / 0966734664', 0), ('ፊርማና ማህተም፡ ________________', 0)]
    else:
        L = [('Date: ___/___/____', 0), ('To: Hawassa City Administration, Trade and Market Development Office', 0), ('Hawassa', 0),
         ('Subject: Request for recognition and cooperation, following the successful pilot of the digital fuel queue system', 1),
         ('I, Dagmawi Dikasso Aydiko, the applicant, submit the following matter for your consideration:', 0),
         ('We deeply respect the work the government is doing to make fuel reach the public fairly and to make sure this heavily subsidized resource is used properly, including placing its own staff at every fuel station. To support that effort, I have developed Etel Madeya, a digital queue management system for fuel stations, in Hawassa.', 0),
         ('With the system, vehicles are registered by plate number and wait their turn in order; a vehicle that has already refueled is easy to identify if it comes back; unnecessary queues and disruption are reduced; the daily work of station staff becomes easier; and a complete summary report can be given to the relevant government authority with little effort.', 0),
         ('Over the past three weeks we piloted the system at several service stations together with your technical staff. Together we saw that it works well and solves the queue problems. We thank your staff for their good cooperation.', 0),
         ('To continue this success and to work closely with the government, I respectfully request: (1) formal recognition of the system by your office; (2) permission to extend it to other fuel stations under your guidance and supervision; (3) a continuing joint working and reporting arrangement with your staff; and (4) a letter of support describing the pilot results. We are fully ready to improve the system according to your feedback and instructions.', 0),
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
