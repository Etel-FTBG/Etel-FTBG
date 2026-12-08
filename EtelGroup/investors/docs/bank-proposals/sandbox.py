# Builds Etel_NBE_Sandbox_Application_Outline_<EN|AM>.docx (needs python-docx; letterhead images from lh.py).
# Source: NBE web pages (Directive FS/01/2026 summary, draft National Digital Payments Strategy 2026-2030). Items in [square brackets] need Dagi.
from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
NAVY=RGBColor(0x0A,0x1D,0x4D); GOLD=RGBColor(0xB7,0x82,0x00); GREY=RGBColor(0x33,0x3F,0x5C)
BANKS={'CBE':dict(en='Commercial Bank of Ethiopia',am='ኢትዮጵያ ንግድ ባንክ',s_en='CBE',s_am='ኢትዮጵያ ንግድ ባንክ'),'Abyssinia':dict(en='Bank of Abyssinia',am='አቢሲንያ ባንክ'),'Dashen':dict(en='Dashen Bank',am='ዳሸን ባንክ')}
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

S=[
('1. What the sandbox is and how it works','፩. ሳንድቦክስ ምንድን ነው፤ እንዴት ይሰራል',[
 ('NBE Regulatory Sandbox Directive No. FS/01/2026 (issued 16 November 2026) lets a company test a new financial service live, under NBE control, before it holds a full licence. It covers applicants for a Payment Instrument Issuer or Payment System Operator licence.','የብሔራዊ ባንክ የቁጥጥር ሳንድቦክስ መመሪያ ቁጥር FS/01/2026 (ኅዳር 2026 የወጣ) አንድ ኩባንያ ሙሉ ፈቃድ ሳይኖረው አዲስ የፋይናንስ አገልግሎት በብሔራዊ ባንክ ቁጥጥር ሥር በቀጥታ እንዲሞክር ያስችላል። የክፍያ መሣሪያ ሰጪ ወይም የክፍያ ሥርዓት ኦፕሬተር ፈቃድ አመልካቾችን ይመለከታል።'),
 ('Testing lasts up to 12 months, with a possible extension of up to 12 more. NBE opens applications at least twice a year and can open extra calls. [Find the date of the next call.]','ሙከራው እስከ 12 ወር ይቆያል፤ እስከ 12 ወር ተጨማሪ ማራዘሚያም ሊኖር ይችላል። ብሔራዊ ባንክ ቢያንስ በዓመት ሁለት ጊዜ ማመልከቻ ይከፍታል፤ ተጨማሪ ጥሪም ሊከፍት ይችላል። [የሚቀጥለውን ጥሪ ቀን ይፈልጉ።]'),
 ('NBE replies to the first stage within 10 working days. We stay fully liable for any customer loss. NBE can limit users and transaction sizes, and can suspend the test.','ብሔራዊ ባንክ ለመጀመሪያው ደረጃ በ10 የሥራ ቀናት ውስጥ ይመልሳል። በደንበኞች ላይ ለሚደርስ ማንኛውም ኪሳራ እኛ ሙሉ ኃላፊነት አለብን። ብሔራዊ ባንክ የተጠቃሚዎችንና የግብይት መጠንን ሊገድብ እንዲሁም ሙከራውን ሊያቆም ይችላል።'),
]),
('2. Stage 1 package (what NBE asks first)','፪. የመጀመሪያ ደረጃ ጥቅል (ብሔራዊ ባንክ መጀመሪያ የሚጠይቀው)',[
 ('Application letter and form. Use the same letterhead as our bank letters. [Get the official form from NBE.]','የማመልከቻ ደብዳቤና ቅጽ። እንደ ባንክ ደብዳቤዎቻችን ተመሳሳይ ደብዳቤ ራስጌ ይጠቀሙ። [ኦፊሴላዊውን ቅጽ ከብሔራዊ ባንክ ያግኙ።]'),
 ('Summary of the product and the problem. One page: EtelPay and Etel Delivery and Ride, who is not served today, and how we help. Reuse slides 4 and 5 of the meeting deck.','የምርቱና የችግሩ ማጠቃለያ። አንድ ገጽ፦ ኢትኤል ፔይ እና ኢትኤል ዴሊቨሪና ራይድ፣ ዛሬ አገልግሎት ያላገኘው ማን እንደሆነና እንዴት እንደምንረዳ። የስብሰባ ስላይድ 4 እና 5ን ይጠቀሙ።'),
 ('Evidence that the product works (the MVP). Working apps, the INSA security audit, the system design documents (SDD), a short recorded demo. Note: the INSA certificate is valid for 6 months and only for etelride.com. [Say which parts are live.]','ምርቱ እንደሚሰራ ማስረጃ (MVP)። የሚሰሩ መተግበሪያዎች፣ የኢንሳ የደህንነት ኦዲት፣ የሲስተም ዲዛይን ሰነዶች (SDD)፣ አጭር የተቀዳ ማሳያ። ማስታወሻ፦ የኢንሳ ሰርተፊኬት ለ6 ወር የሚያገለግልና ለetelride.com ብቻ ነው። [የትኞቹ ክፍሎች በቀጥታ እንደሚሰሩ ይግለጹ።]'),
 ('Target users and expected numbers for the test. [Fill: for example riders, drivers and shops in Hawassa, and a user cap we propose.]','የሙከራው ዒላማ ተጠቃሚዎችና የሚጠበቀው ቁጥር። [ይሙሉ፦ ለምሳሌ በሀዋሳ ተሳፋሪዎች፣ አሽከርካሪዎችና ሱቆች፣ እንዲሁም የምንጠቁመው የተጠቃሚ ጣሪያ።]'),
 ('Main risks and how we control them. See section 4.','ዋና ዋና ስጋቶችና እንዴት እንደምንቆጣጠራቸው። ክፍል 4ን ይመልከቱ።'),
 ('Governance: who owns Etel, who decides, who is responsible for compliance and customer complaints. [Add names and roles.]','አስተዳደር፦ ኢትኤልን ማን እንደሚያስተዳድር፣ ማን እንደሚወስን፣ ለሕግ ተገዢነትና ለደንበኛ ቅሬታ ማን ኃላፊነት እንዳለው። [ስሞችንና ሚናዎችን ይጨምሩ።]'),
]),
('3. Later-stage package (after NBE accepts the first stage)','፫. የኋላ ደረጃ ጥቅል (ብሔራዊ ባንክ የመጀመሪያውን ደረጃ ከተቀበለ በኋላ)',[
 ('Board resolution approving the application and the test.','ማመልከቻውንና ሙከራውን የሚያጸድቅ የቦርድ ውሳኔ።'),
 ('A named project manager and test team, each with ID, CV and police clearance. [Choose people and start collecting the papers early.]','ስሙ የተጠቀሰ የፕሮጀክት ሥራ አስኪያጅና የሙከራ ቡድን፤ እያንዳንዱ መታወቂያ፣ ሲቪና የፖሊስ ማረጋገጫ ያስፈልገዋል። [ሰዎቹን ይምረጡ፤ ሰነዶቹንም ቀድመው መሰብሰብ ይጀምሩ።]'),
 ('Business plan: market, revenue, costs, funding, and how losses to customers would be covered.','የንግድ ዕቅድ፦ ገበያ፣ ገቢ፣ ወጪ፣ የገንዘብ ምንጭና በደንበኞች ላይ የሚደርስ ኪሳራ እንዴት እንደሚካካስ።'),
 ('Commercialization plan: what we do after a successful test, and how we apply for the full licence.','የንግድ ሥራ ማስጀመሪያ ዕቅድ፦ ከተሳካ ሙከራ በኋላ ምን እንደምናደርግና ሙሉ ፈቃድ እንዴት እንደምናመለክት።'),
]),
('4. Proposed test scope, risks and safeguards','፬. የታቀደ የሙከራ ወሰን፣ ስጋቶችና መከላከያዎች',[
 ('Scope: a small Hawassa pilot. Wallet top-up, escrow for orders and rides, payment by QR or link, driver payouts. [Set the user cap, the limit per transaction and the daily limit per user.]','ወሰን፦ አነስተኛ የሀዋሳ ሙከራ። ዋሌት መሙላት፣ ለትዕዛዝና ለጉዞ ኤስክሮ፣ በQR ወይም ሊንክ ክፍያ፣ የአሽከርካሪ ክፍያዎች። [የተጠቃሚ ጣሪያ፣ የአንድ ግብይት ገደብና የተጠቃሚ ዕለታዊ ገደብ ያስቀምጡ።]'),
 ('Customer money: balances and escrow are tracked in our ledger, with atomic balance checks and reversals that cannot run twice. [Say where customer funds will be held, for example a bank trust account, and who can access it.]','የደንበኛ ገንዘብ፦ ቀሪ ሂሳብና ኤስክሮ በመዝገባችን ይከታተላል፤ ሂሳብ ፍተሻዎች የማይከፋፈሉ ናቸው፤ ማስመለስም ሁለት ጊዜ አይሰራም። [የደንበኛ ገንዘብ የት እንደሚያዝ (ለምሳሌ በባንክ የአደራ ሒሳብ) እና ማን እንደሚደርስበት ይግለጹ።]'),
 ('Fraud and security: signed tokens with revocation, rate limits on sign-in and codes, role-based access, audit log, INSA audit. See the security slide.','ማጭበርበርና ደህንነት፦ ሊሰረዙ የሚችሉ የተፈረሙ ቶከኖች፣ በመግቢያና በኮድ ላይ የተመን ገደብ፣ በሚና ላይ የተመሰረተ ተደራሽነት፣ የኦዲት መዝገብ፣ የኢንሳ ኦዲት። የደህንነት ስላይድን ይመልከቱ።'),
 ('KYC and AML: identity check through EtelID, KYC levels, and limits that rise only after verification. [Confirm the AML procedure with NBE rules.]','KYC እና AML፦ በኢትኤል መታወቂያ የማንነት ማረጋገጫ፣ የKYC ደረጃዎች፣ ከማረጋገጫ በኋላ ብቻ የሚጨምሩ ገደቦች። [የAML አሰራርን ከብሔራዊ ባንክ ደንቦች ጋር ያረጋግጡ።]'),
 ('Known limits to state honestly: shared web hosting today, backup and recovery plan still to be agreed, volume proven only at pilot level. [Add the hosting and backup plan.]','በሐቀኝነት መገለጽ ያለባቸው ገደቦች፦ ዛሬ የጋራ ዌብ ሆስቲንግ፣ የምትኬና የማገገም ዕቅድ ገና መስማማት ያለበት፣ መጠን በሙከራ ደረጃ ብቻ የተረጋገጠ። [የሆስቲንግና የምትኬ ዕቅድ ይጨምሩ።]'),
 ('Complaints and disputes: in-app dispute flow and a support contact. [Add the support phone and email, and the response time we promise.]','ቅሬታና ክርክር፦ በመተግበሪያ ውስጥ የክርክር አሰራርና የድጋፍ አድራሻ። [የድጋፍ ስልክና ኢሜል እንዲሁም የምንገባው የምላሽ ጊዜ ይጨምሩ።]'),
 ('Exit plan: if NBE suspends the test or we stop, we pay out all balances and refund open escrow within [number] days.','የመውጫ ዕቅድ፦ ብሔራዊ ባንክ ሙከራውን ቢያቆም ወይም እኛ ብናቆም፣ ሁሉንም ቀሪ ሂሳብ ከፍለን ክፍት ኤስክሮን በ[ቁጥር] ቀናት ውስጥ እንመልሳለን።'),
]),
('5. Where the banks fit','፭. ባንኮች የሚገቡበት',[
 ('A bank partner can hold customer funds in a trust or settlement account and settle with merchants. This makes a joint application stronger. [Ask CBE, Abyssinia and Dashen whether they would support the application and say so in a letter.]','የባንክ አጋር የደንበኛ ገንዘብን በአደራ ወይም በማወራረጃ ሒሳብ መያዝና ከነጋዴዎች ጋር ማወራረድ ይችላል። ይህ የጋራ ማመልከቻን ያጠናክራል። [CBE፣ አቢሲኒያና ዳሽን ማመልከቻውን ይደግፉ እንደሆነ ጠይቀው በደብዳቤ ያስመዝግቡ።]'),
 ('Use NBE\'s own draft payments strategy 2026-2030 as the problem statement: about 14,030 POS terminals for an estimated 2 million small businesses, and merchant payments only 0.16% of digital transaction value in 2023/24.','የብሔራዊ ባንክን የራሱን ረቂቅ የክፍያ ስትራቴጂ 2026-2030 እንደ ችግር መግለጫ ይጠቀሙ፦ ለግምታዊ 2 ሚሊዮን አነስተኛ ንግዶች 14,030 ገደማ POS ማሽኖች ብቻ፤ በ2023/24 የነጋዴ ክፍያዎች ከዲጂታል ግብይት ዋጋ 0.16% ብቻ።'),
]),
('6. Before we apply: Dagi\'s checklist','፮. ከማመልከታችን በፊት፦ የዳጊ ዝርዝር',[
 ('Read the full directive FS/01/2026 and the licensing directive ONPS/01/2020. I could not read them; this outline follows NBE web pages and a summary.','ሙሉውን መመሪያ FS/01/2026ንና የፈቃድ መመሪያ ONPS/01/2020ን ያንብቡ። እኔ ማንበብ አልቻልኩም፤ ይህ ረቂቅ የብሔራዊ ባንክ ድረ-ገጾችንና ማጠቃለያን ተከትሏል።'),
 ('Ask NBE or a lawyer which Etel activities need a licence, and which can run in the sandbox.','የትኞቹ የኢትኤል ሥራዎች ፈቃድ እንደሚያስፈልጋቸውና የትኞቹ በሳንድቦክስ ውስጥ ሊሰሩ እንደሚችሉ ብሔራዊ ባንክን ወይም ጠበቃን ይጠይቁ።'),
 ('Confirm the date of the next application call and the official form.','የሚቀጥለውን የማመልከቻ ጥሪ ቀንና ኦፊሴላዊውን ቅጽ ያረጋግጡ።'),
 ('Choose the project manager and test team and gather ID, CV and police clearance.','የፕሮጀክት ሥራ አስኪያጁንና የሙከራ ቡድኑን ይምረጡ፤ መታወቂያ፣ ሲቪና የፖሊስ ማረጋገጫ ይሰብስቡ።'),
 ('Renew the INSA audit before it expires, and ask for it to cover EtelPay\'s domain too.','የኢንሳ ኦዲቱ ሳያልቅ ያድሱት፤ የኢትኤል ፔይን ዶሜይንም እንዲሸፍን ይጠይቁ።'),
 ('Decide the test limits (users, per-transaction, daily) and where customer funds will be held.','የሙከራ ገደቦችን (ተጠቃሚዎች፣ በአንድ ግብይት፣ ዕለታዊ) እና የደንበኛ ገንዘብ የት እንደሚያዝ ይወስኑ።'),
 ('Native Amharic review of the final text.','የመጨረሻውን ጽሑፍ በአማርኛ ተናጋሪ ያስገምግሙ።'),
]),
]
def build(lang):
    am=lang=='am'; FN='Nyala' if am else 'Calibri'; SZ=10.8 if am else 10.5
    d=Document(); sec=d.sections[0]
    sec.page_width=Inches(8.27); sec.page_height=Inches(11.69)
    sec.left_margin=sec.right_margin=Inches(0.9); sec.top_margin=Inches(1.45); sec.bottom_margin=Inches(0.8)
    sec.header_distance=Inches(0); sec.footer_distance=Inches(0)
    hp=sec.header.paragraphs[0]; hp.paragraph_format.left_indent=Inches(-0.9); hp.paragraph_format.space_after=Pt(0)
    hp.add_run().add_picture('lh_header.jpg',width=Inches(8.27))
    fp=sec.footer.paragraphs[0]; fp.paragraph_format.left_indent=Inches(-0.9); fp.paragraph_format.space_after=Pt(0)
    fp.add_run().add_picture('lh_footer.jpg',width=Inches(8.27))
    def P(text,bold=False,color=GREY,size=SZ,after=6,before=0,keep=False,ind=0):
        p=d.add_paragraph(); p.paragraph_format.space_after=Pt(after); p.paragraph_format.space_before=Pt(before)
        p.paragraph_format.keep_with_next=keep
        if ind: p.paragraph_format.left_indent=Inches(ind); p.paragraph_format.first_line_indent=Inches(-0.18)
        if am: p.paragraph_format.line_spacing=Pt(15)
        r=p.add_run(text); setfont(r,FN,size,bold,color); return p
    P('የብሔራዊ ባንክ የቁጥጥር ሳንድቦክስ ማመልከቻ፦ ረቂቅ ዝርዝር' if am else 'NBE Regulatory Sandbox application: draft outline',True,NAVY,16,after=2)
    P('ኢትኤል ቤተሰብ ቴክኖሎጂ እና ቢዝነስ ግሩፕ  |  ለውስጥ አገልግሎት፤ ሕጋዊ ምክር አይደለም' if am else 'Etel Family Technology and Business Group  |  Internal draft. Not legal advice.',False,GOLD,SZ-0.5,after=8)
    for t,ta,items in S:
        P(ta if am else t,True,NAVY,SZ+2,after=4,before=8,keep=True)
        for e,a in items:
            p=P('\u2022  '+(a if am else e),after=5,ind=0.3); p.paragraph_format.left_indent=Inches(0.3)
    d.save(f'Etel_NBE_Sandbox_Application_Outline_{lang.upper()}.docx')
for l in ('en','am'): build(l)
