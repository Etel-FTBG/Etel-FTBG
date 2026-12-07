# Builds the meeting talking scripts: Etel_<Bank>_Meeting_Script_<EN|AM>.docx (needs python-docx; letterhead images from lh.py).
# Follows the 15 slides of build_meeting.js. Anything in [square brackets] must be filled in by Dagi.
from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
NAVY=RGBColor(0x0A,0x1D,0x4D); GOLD=RGBColor(0xB7,0x82,0x00); GREY=RGBColor(0x33,0x3F,0x5C)
BANKS={'CBE':dict(en='Commercial Bank of Ethiopia',am='ኢትዮጵያ ንግድ ባንክ',s_en='CBE',s_am='ኢትዮጵያ ንግድ ባንክ'),'Abyssinia':dict(en='Bank of Abyssinia',am='አቢሲንያ ባንክ',s_en='Abyssinia',s_am='አቢሲንያ ባንክ'),'Dashen':dict(en='Dashen Bank',am='ዳሸን ባንክ',s_en='Dashen',s_am='ዳሸን ባንክ')}
RULES_EN=['Speak simply and slowly. One idea per sentence.','Say only what the deck and the Q&A sheet support. If you do not know, say: "We will confirm this in writing."','Never promise dates, fees or volumes that are not decided.','Be honest about limits. The technical team will find them anyway.','Keep the demo short. Have screenshots ready in case the internet fails.']
RULES_AM=['ቀላል አድርገው በዝግታ ይናገሩ። በአንድ ዓረፍተ ነገር አንድ ሐሳብ።','ገለጻውና የጥያቄ-መልስ ወረቀቱ የሚደግፈውን ብቻ ይናገሩ። ካላወቁ፦ "ይህንን በጽሑፍ እናረጋግጣለን" ይበሉ።','ያልተወሰነ ቀን፣ ክፍያ ወይም መጠን ቃል አይግቡ።','ስለ ገደቦች እውነቱን ይናገሩ። የቴክኒክ ቡድኑ ለማንኛውም ያገኛቸዋል።','ማሳያውን አጭር ያድርጉ። ኢንተርኔት ቢቋረጥ ስክሪንሾቶች ያዘጋጁ።']
# (slide, minutes, title_en, title_am, say_en, say_am)
S=[
(1,1,'Cover','ሽፋን',
 'Thank you for meeting us. I am [Name] from Etel Family Technology and Business Group in Hawassa. In the next [30] minutes I will show who we are, how our system works, and what {B} gains. Then our technical team will show the system itself.',
 'ስለተገናኛችሁን እናመሰግናለን። እኔ [ስም]፣ ከሀዋሳ ኢትኤል ቤተሰብ ቴክኖሎጂ እና ቢዝነስ ግሩፕ ነኝ። በቀጣዮቹ [30] ደቂቃዎች እኛ ማን እንደሆንን፣ ስርዓታችን እንዴት እንደሚሰራና {B} ምን እንደሚያገኝ አሳያለሁ። ከዚያ የቴክኒክ ቡድናችን ስርዓቱን ራሱ ያሳያል።'),
(2,1,'Meeting plan','የስብሰባው እቅድ',
 'Two parts. First the business: the problem, the workflow, and the benefits. Then the technology: architecture, security, and how we connect to {B}. Please ask questions at any time.',
 'ሁለት ክፍሎች። መጀመሪያ ቢዝነሱ፦ ችግሩ፣ የአሰራር ሂደቱና ጥቅሞቹ። ከዚያ ቴክኖሎጂው፦ አወቃቀሩ፣ ደህንነቱና ከ{B} ጋር እንዴት እንደምንገናኝ። በማንኛውም ጊዜ ጥያቄ ይጠይቁ።'),
(3,2,'Who we are','እኛ ማን ነን',
 'We are a registered Ethiopian company in Hawassa, with a TIN, a software development licence and a land transport licence. We passed the INSA security audit. Our own team builds four groups of services: Ride and Delivery, EtelPay, EtelID, and our marketplace and taxi.',
 'እኛ በሀዋሳ የተመዘገብን የኢትዮጵያ ኩባንያ ነን፤ የቲን ቁጥር፣ የሶፍትዌር ልማት ፈቃድና የየብስ ትራንስፖርት ፈቃድ አለን። የኢንሳ የደህንነት ኦዲት አልፈናል። የራሳችን ቡድን አራት የአገልግሎት ቡድኖችን ይገነባል፦ ራይድ እና ዴሊቨሪ፣ ኢትኤል ፔይ፣ ኢትኤል አይዲ እንዲሁም ገበያና ታክሲ።'),
(4,2,'The problem we solve','የምንፈታው ችግር',
 'Daily life in our cities still runs on cash and informal services. Cash is slow and leaves no record. Drivers, couriers and small shops earn money but have no digital history. Passengers have no easy proof of a trip. The government finds it hard to register, license and plan around informal transport and trade.',
 'በከተሞቻችን የዕለት ተዕለት ኑሮ አሁንም በጥሬ ገንዘብና ባልተደራጁ አገልግሎቶች ላይ ይመሰረታል። ጥሬ ገንዘብ ቀርፋፋ ነው፤ መዝገብም አይተውም። አሽከርካሪዎች፣ ተላላኪዎችና ትናንሽ ሱቆች ገቢ ያገኛሉ፤ ዲጂታል ታሪክ ግን የላቸውም። ተሳፋሪዎች ስለ ጉዞ ቀላል ማረጋገጫ የላቸውም። መንግሥት ባልተደራጀ ትራንስፖርትና ንግድ ላይ መመዝገብ፣ ፈቃድ መስጠትና ማቀድ ይከብደዋል።'),
(5,2,'Our solution','መፍትሄችን',
 'One identity, many services, one wallet, and {B} at the centre of the money flow. Customers pay in. Drivers, couriers and shops get paid out. Wallets are topped up. Every payment is recorded once and both sides can check it.',
 'አንድ መታወቂያ፣ ብዙ አገልግሎቶች፣ አንድ ዋሌት፤ {B} በገንዘብ ፍሰቱ መሃል። ደንበኞች ይከፍላሉ። አሽከርካሪዎች፣ ተላላኪዎችና ሱቆች ይከፈላሉ። ዋሌቶች ይሞላሉ። እያንዳንዱ ክፍያ አንድ ጊዜ ተመዝግቦ ሁለቱም ወገን ሊያረጋግጠው ይችላል።'),
(6,2,'The workflow','የአሰራር ሂደቱ',
 'Five steps. One: the customer signs in and books. Two: the customer pays with {B} mobile banking, wallet or QR. Three: the bank confirms to us and we mark the order paid. Four: the driver, courier or shop serves, and a trip PIN or QR proves it. Five: earnings go to the partner and both sides reconcile. If a payment fails, it is reversed and logged.',
 'አምስት ደረጃዎች። አንድ፦ ደንበኛው ገብቶ ይይዛል። ሁለት፦ ደንበኛው በ{B} ሞባይል ባንኪንግ፣ በዋሌት ወይም በQR ይከፍላል። ሦስት፦ ባንኩ ያረጋግጥልናል፤ እኛም ትዕዛዙን እንደተከፈለ እንመዘግባለን። አራት፦ አሽከርካሪው፣ ተላላኪው ወይም ሱቁ ያገለግላል፤ የጉዞ ፒን ወይም QR ያረጋግጠዋል። አምስት፦ ገቢው ወደ አጋሩ ይገባል፤ ሁለቱም ወገን ያስታርቃሉ። ክፍያ ቢከሽፍ ይመለሳል፤ ይመዘገባልም።'),
(7,2,'What {B} gains','{B} ምን ያገኛል',
 'More daily transactions through your channels, new account holders among drivers and shops, new fee income, and clean reconciliation with one reference per payment. Your customers use your app for real daily services, not only for transfers. We start small, so the risk is low.',
 'በቻናሎቻችሁ የሚያልፉ ተጨማሪ ዕለታዊ ግብይቶች፣ በአሽከርካሪዎችና በሱቆች መካከል አዳዲስ የሂሳብ ባለቤቶች፣ አዲስ የአገልግሎት ክፍያ ገቢና ለእያንዳንዱ ክፍያ አንድ ማጣቀሻ ያለው ንጹህ ማስታረቅ። ደንበኞቻችሁ መተግበሪያችሁን ለማስተላለፍ ብቻ ሳይሆን ለእውነተኛ ዕለታዊ አገልግሎቶች ይጠቀማሉ። በትንሹ ስለምንጀምር ስጋቱ ዝቅተኛ ነው።'),
(8,2,'Community and government','ማኅበረሰብና መንግሥት',
 'For the community: safe payment without cash, receipts, a trip PIN, an SOS button, and digital earnings and savings. For the government: transport and trade move from informal to recorded, with verified drivers and vehicles and traceable payments. We share data with authorities only as the law requires.',
 'ለማኅበረሰቡ፦ ያለ ጥሬ ገንዘብ አስተማማኝ ክፍያ፣ ደረሰኝ፣ የጉዞ ፒን፣ የSOS ቁልፍና ዲጂታል ገቢና ቁጠባ። ለመንግሥት፦ ትራንስፖርትና ንግድ ከመደበኛ ካልሆነ ወደ ተመዘገበ ይሸጋገራሉ፤ የተረጋገጡ አሽከርካሪዎችና ተሽከርካሪዎች፣ ሊከታተሉ የሚችሉ ክፍያዎች። መረጃን ለባለሥልጣናት የምናጋራው ሕግ በሚጠይቀው መጠን ብቻ ነው።'),
(9,2,'Plan and what we ask','እቅድና የምንጠይቀው',
 'Four phases: technical review, sandbox and testing, a pilot in Hawassa, then go-live. We will fix dates after we see your API documents. From {B} we ask for API documentation and a sandbox, a technical contact, a merchant account, your list of channels, and the timeline and fees.',
 'አራት ደረጃዎች፦ የቴክኒክ ግምገማ፣ የሙከራ አካባቢና ሙከራ፣ በሀዋሳ የሙከራ ትግበራ፣ ከዚያ ወደ ሥራ መግባት። የኤፒአይ ሰነዶቻችሁን ካየን በኋላ ቀኖችን እንወስናለን። ከ{B} የምንጠይቀው፦ የኤፒአይ ሰነድና የሙከራ አካባቢ፣ የቴክኒክ ተወካይ፣ የነጋዴ ሂሳብ፣ የቻናሎቻችሁ ዝርዝር እንዲሁም የጊዜ ሰሌዳና ክፍያዎች ነው።'),
(10,3,'Architecture (hand over to the technical lead)','አወቃቀር (ለቴክኒክ መሪው ያስተላልፉ)',
 'Six installable web apps call one secure API. The API checks the caller and sends each action to one of 17 controllers on a MySQL database. EtelID handles sign-in. EtelPay is a separate service with its own API and database. Live trip updates use Server-Sent Events. EtelPay and Ride and Delivery talk only through signed service calls.',
 'ስድስት ሊጫኑ የሚችሉ የድር መተግበሪያዎች አንድ አስተማማኝ ኤፒአይ ይጠራሉ። ኤፒአይው ጠሪውን ያረጋግጣል፤ እያንዳንዱን ተግባር በMySQL ዳታቤዝ ላይ ወደሚሰሩ 17 ተቆጣጣሪዎች አንዱ ይመራል። መግቢያውን ኢትኤል አይዲ ያስተናግዳል። ኢትኤል ፔይ የራሱ ኤፒአይና ዳታቤዝ ያለው የተለየ አገልግሎት ነው። የቀጥታ የጉዞ ዝመናዎች Server-Sent Events ይጠቀማሉ። ኢትኤል ፔይና ራይድ እና ዴሊቨሪ የሚነጋገሩት በተፈረሙ የአገልግሎት ጥሪዎች ብቻ ነው።'),
(11,3,'How we connect to {B}','ከ{B} ጋር እንዴት እንገናኛለን',
 'This is our proposed design; your API rules decide the final protocol. Server to server over HTTPS. We create a payment request with a unique reference. {B} returns the instruction. The customer approves. {B} sends a signed result to our callback; we verify it and also query the status. One reference means a repeat call cannot pay twice. We can add IP allow-listing and signed requests.',
 'ይህ የእኛ የታቀደ ዲዛይን ነው፤ የመጨረሻውን ፕሮቶኮል የሚወስነው የእናንተ ኤፒአይ ነው። ሰርቨር-ከሰርቨር በHTTPS። ልዩ ማጣቀሻ ያለው የክፍያ ጥያቄ እንፈጥራለን። {B} መመሪያውን ይመልሳል። ደንበኛው ያጸድቃል። {B} የተፈረመ ውጤት ወደ ምላሻችን ይልካል፤ እናረጋግጠዋለን፤ ሁኔታውንም ደግመን እንጠይቃለን። አንድ ማጣቀሻ ማለት የተደገመ ጥሪ ሁለት ጊዜ አይከፍልም ማለት ነው። የIP ፈቃድ ዝርዝርና የተፈረሙ ጥያቄዎችን መጨመር እንችላለን።'),
(12,3,'Security and audit','ደህንነትና ኦዲት',
 'We passed the INSA audit. In our code: signed tokens that are revoked at once on logout or a password change, service keys checked in constant time, roles with named capabilities, login and OTP limits, prepared statements only, and atomic balance checks with escrow and one-time reversals. We will share the SRS, SDD, TDD, security documents and the INSA package, and we welcome your own penetration test.',
 'የኢንሳ ኦዲት አልፈናል። በኮዳችን፦ በመውጣት ወይም በይለፍ ቃል ለውጥ ወዲያው የሚሻሩ የተፈረሙ ቶከኖች፣ በቋሚ ጊዜ የሚፈተሹ የአገልግሎት ቁልፎች፣ የተሰየሙ ፈቃዶች ያሏቸው ሚናዎች፣ የመግቢያና የOTP ገደቦች፣ የተዘጋጁ ጥያቄዎች ብቻ፣ እንዲሁም ያልተከፋፈሉ የቀሪ ሂሳብ ፍተሻዎች ከኤስክሮና አንድ ጊዜ ብቻ ከሚሆኑ ተመላሾች ጋር። SRS፣ SDD፣ TDD፣ የደህንነት ሰነዶችንና የኢንሳ ፓኬጅ እናጋራለን፤ የእናንተንም የጥቃት ሙከራ እንቀበላለን።'),
(13,2,'Reliability and deployment','አስተማማኝነትና አሰማራት',
 'Today we run on web hosting with a backup of every deployed file, a deploy audit log, stable and canary release channels, and admin health and error logging. That is right for our launch, not for bank-grade volume. Before go-live we will move payment services to dedicated, scalable hosting and run load and security tests with you.',
 'ዛሬ በድር ማስተናገጃ ላይ እንሰራለን፤ ለእያንዳንዱ የተሰማራ ፋይል ምትኬ፣ የማሰማራት የኦዲት መዝገብ፣ የተረጋጋና የሙከራ (canary) የመልቀቂያ መስመሮች እንዲሁም የአስተዳዳሪ የጤናና የስህተት መዝገብ አለን። ይህ ለጅማሬያችን ትክክል ነው፤ ለባንክ ደረጃ መጠን አይደለም። ወደ ሥራ ከመግባታችን በፊት የክፍያ አገልግሎቶችን ወደ ራሱን የቻለ ሊስፋፋ የሚችል ማስተናገጃ እናዛውራለን፤ ከእናንተ ጋር የመጫን አቅምና የደህንነት ሙከራ እናደርጋለን።'),
(14,6,'Live demo (technical lead)','የቀጥታ ማሳያ (የቴክኒክ መሪ)',
 'Show in this order: 1) sign in with EtelID; 2) book a ride or place an order and reach the payment step, then the receipt; 3) the admin console: orders, payouts, roles, health and audit logs; 4) EtelPay: wallet, QR, payment link. Then open the documents list. If the internet fails, use the screenshots. Do not demo anything you have not tested today.',
 'በዚህ ቅደም ተከተል ያሳዩ፦ 1) በኢትኤል አይዲ መግባት፤ 2) ጉዞ መያዝ ወይም ማዘዝ፣ እስከ ክፍያ ደረጃና ደረሰኝ፤ 3) የአስተዳዳሪ ኮንሶል፦ ትዕዛዞች፣ ክፍያዎች፣ ሚናዎች፣ የስርዓት ጤናና የኦዲት መዝገቦች፤ 4) ኢትኤል ፔይ፦ ዋሌት፣ QR፣ የክፍያ ሊንክ። ከዚያ የሰነዶቹን ዝርዝር ይክፈቱ። ኢንተርኔት ቢቋረጥ ስክሪንሾቶቹን ይጠቀሙ። ዛሬ ያልሞከሩትን ነገር አያሳዩ።'),
(15,2,'Close and questions','መዝጊያና ጥያቄዎች',
 'To summarise: we bring {B} new daily payments, new customers, and a local technology partner, and we bring the community and the government a safer, recorded, digital way to move and pay. Our ask is simple: API documents and a sandbox, a technical contact, and a merchant account. What would you like to ask? Thank you.',
 'ለማጠቃለል፦ ለ{B} አዲስ ዕለታዊ ክፍያዎችን፣ አዳዲስ ደንበኞችንና የአገር ውስጥ ቴክኖሎጂ አጋርን እናመጣለን፤ ለማኅበረሰቡና ለመንግሥት ደግሞ ይበልጥ አስተማማኝ፣ የተመዘገበና ዲጂታል የመንቀሳቀሻና የመክፈያ መንገድ እናመጣለን። ጥያቄያችን ቀላል ነው፦ የኤፒአይ ሰነዶችና የሙከራ አካባቢ፣ የቴክኒክ ተወካይና የነጋዴ ሂሳብ። ምን መጠየቅ ይፈልጋሉ? እናመሰግናለን።'),
]
def setfont(run,name,size=None,bold=None,color=None):
    run.font.name=name
    rpr=run._element.get_or_add_rPr(); rf=rpr.find(qn('w:rFonts'))
    if rf is None: rf=OxmlElement('w:rFonts'); rpr.append(rf)
    for a in ('w:ascii','w:hAnsi','w:eastAsia','w:cs'): rf.set(qn(a),name)
    if size: run.font.size=Pt(size)
    if bold is not None: run.bold=bold
    if color is not None: run.font.color.rgb=color
def border_left(p,color='D99A06',sz=24):
    pPr=p._p.get_or_add_pPr(); b=OxmlElement('w:pBdr'); l=OxmlElement('w:left')
    for k,v in (('val','single'),('sz',str(sz)),('space','8'),('color',color)): l.set(qn('w:'+k),v)
    b.append(l); pPr.append(b)
def build(key,lang):
    B=BANKS[key]; am=lang=='am'; FN='Nyala' if am else 'Calibri'; SZ=10.2 if am else 10.5
    bf=B['am'] if am else B['en']
    d=Document(); sec=d.sections[0]
    sec.page_width=Inches(8.27); sec.page_height=Inches(11.69)
    sec.left_margin=sec.right_margin=Inches(0.9); sec.top_margin=Inches(1.45); sec.bottom_margin=Inches(0.8)
    sec.header_distance=Inches(0); sec.footer_distance=Inches(0)
    hp=sec.header.paragraphs[0]; hp.paragraph_format.left_indent=Inches(-0.9); hp.paragraph_format.space_after=Pt(0)
    hp.add_run().add_picture('lh_header.jpg',width=Inches(8.27))
    fp=sec.footer.paragraphs[0]; fp.paragraph_format.left_indent=Inches(-0.9); fp.paragraph_format.space_after=Pt(0)
    fp.add_run().add_picture('lh_footer.jpg',width=Inches(8.27))
    def P(text,bold=False,color=GREY,size=SZ,after=6,before=0,keep=False):
        p=d.add_paragraph(); p.paragraph_format.space_after=Pt(after); p.paragraph_format.space_before=Pt(before)
        p.paragraph_format.keep_with_next=keep
        if am: p.paragraph_format.line_spacing=Pt(14)
        r=p.add_run(text); setfont(r,FN,size,bold,color); return p
    P(('የስብሰባ የንግግር ጽሑፍ፦ ' if am else 'Meeting talking script: ')+bf,True,NAVY,17,after=2)
    P('ኢትኤል ቤተሰብ ቴክኖሎጂ እና ቢዝነስ ግሩፕ  |  ለውስጥ አገልግሎት  |  ጠቅላላ ጊዜ ከጥያቄዎች በፊት፦ ' if am else 'Etel Family Technology and Business Group  |  Internal use  |  Total time before questions: ',False,GOLD,SZ-0.5,after=0)
    tot=sum(s[1] for s in S)
    d.paragraphs[-1].runs[0].text+=f'{"" if am else "~"}{tot} '+('ደቂቃ' if am else 'minutes')
    P('የስላይድ ቁጥሮች ከስብሰባው ገለጻ (15 ስላይዶች) ጋር ይዛመዳሉ። በ[ካሬ ቅንፍ] ውስጥ ያሉትን ይሙሉ።' if am else 'Slide numbers match the meeting deck (15 slides). Fill in everything in [square brackets].',after=6)
    P('ዋና ደንቦች' if am else 'Ground rules',True,NAVY,SZ+1.5,after=3,before=4,keep=True)
    for r in (RULES_AM if am else RULES_EN):
        p=P('+  '+r,after=2)
    P('ክፍል ሀ: ቢዝነስ (ስላይዶች 1 እስከ 9)' if am else 'Part A: Business (slides 1 to 9)',True,NAVY,SZ+2,after=3,before=10,keep=True)
    shown_b=False
    for n,mins,te,ta,se,sa in S:
        if n==10:
            P('ክፍል ለ: ቴክኖሎጂ (ስላይዶች 10 እስከ 15)' if am else 'Part B: Technology (slides 10 to 15)',True,NAVY,SZ+2,after=3,before=10,keep=True)
        head=f'{"ስላይድ" if am else "Slide"} {n}  |  '+((ta if am else te).replace('{B}',bf))+f'  |  {"" if am else "~"}{mins} '+('ደቂቃ' if am else 'min')
        p=P(head,True,NAVY,SZ+0.5,after=1,before=4,keep=True); border_left(p)
        P(('"'+(sa if am else se)).replace('{B}',bf)+'"' if n!=14 else (sa if am else se),after=5)
    d.save(f'Etel_{key}_Meeting_Script_{lang.upper()}.docx')
for k in BANKS:
    for lang in ('en','am'): build(k,lang)
