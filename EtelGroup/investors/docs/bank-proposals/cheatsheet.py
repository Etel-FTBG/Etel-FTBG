# Builds Etel_Meeting_Cheat_Sheet_<EN|AM>.docx (needs python-docx; letterhead images from lh.py).
# Sources: docs/SDD_*.docx, docs/INSA_FINDINGS*.md and the meeting Q&A sheets. Items in [square brackets] need Dagi.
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
('Seven things to be ready on','ዝግጁ መሆን ያለብዎት ሰባት ነገሮች',[
 ('System: one-minute story. Customers order or book rides; drivers, riders, couriers and shops serve them; EtelPay holds the money; EtelID is the single sign-in. Know your real numbers (users, orders, payments). [Fill: users, orders, volume.]','ሲስተም፦ የአንድ ደቂቃ ታሪክ። ደንበኞች ያዛሉ ወይም ጉዞ ይይዛሉ፤ አሽከርካሪዎች፣ ተሳፋሪዎች፣ ተላላኪዎችና ሱቆች ያገለግላሉ፤ ኢትኤል ፔይ ገንዘቡን ይይዛል፤ ኢትኤል መታወቂያ አንድ የመግቢያ በር ነው። እውነተኛ ቁጥሮችዎን ይወቁ (ተጠቃሚዎች፣ ትዕዛዞች፣ ክፍያዎች)። [ይሙሉ፦ ተጠቃሚዎች፣ ትዕዛዞች፣ መጠን።]'),
 ('Code: no need to read it. Know the shape: PHP and MySQL, web apps that install like phone apps (PWA), one API entry point, code kept on GitHub with backups. Know who maintains it. If they ask to see code, ask which part, then show only that.','ኮድ፦ ማንበብ አያስፈልግም። ቅርጹን ይወቁ፦ PHP እና MySQL፣ እንደ ስልክ መተግበሪያ የሚጫኑ ዌብ መተግበሪያዎች (PWA)፣ አንድ የኤፒአይ መግቢያ፣ በGitHub የተቀመጠና ምትኬ ያለው ኮድ። ማን እንደሚያስተዳድረው ይወቁ። ኮድ ለማየት ከጠየቁ የትኛውን ክፍል እንደሆነ ጠይቀው ያንን ብቻ ያሳዩ።'),
 ('Architecture (slide 10): client apps, then API gateway, then controllers, then database; beside them EtelID and EtelPay with their own backend and database, talking only through signed service calls. Draw it from memory in 30 seconds.','አወቃቀር (ስላይድ 10)፦ የደንበኛ መተግበሪያዎች፣ ከዚያ የኤፒአይ መግቢያ፣ ከዚያ ተቆጣጣሪዎች፣ ከዚያ ዳታቤዝ፤ በጎናቸው ኢትኤል መታወቂያና ኢትኤል ፔይ የራሳቸው ባክኤንድና ዳታቤዝ ያላቸው፣ በተፈረሙ የአገልግሎት ጥሪዎች ብቻ የሚነጋገሩ። በ30 ሰከንድ ከማስታወስ ይሳሉት።'),
 ('Integration (slide 11): we create a payment request with a unique reference; the bank returns a payment instruction; the customer approves; the bank sends a signed result; we reconcile daily. Say: "This is our proposed design. Your API rules decide the final protocol."','ትስስር (ስላይድ 11)፦ ልዩ ማጣቀሻ ያለው የክፍያ ጥያቄ እንፈጥራለን፤ ባንኩ የክፍያ መመሪያ ይመልሳል፤ ደንበኛው ያጸድቃል፤ ባንኩ የተፈረመ ውጤት ይልካል፤ በየቀኑ እናስታርቃለን። ይበሉ፦ «ይህ የእኛ የታቀደ ንድፍ ነው። የመጨረሻውን ፕሮቶኮል የእናንተ ኤፒአይ ደንቦች ይወስናሉ።»'),
 ('The deal (slide 9): decide before the meeting what fees you accept, what you will not give away, who signs, and whether you ask for a pilot first. Never agree on the spot: say "We will review and answer in writing." [Fill: fee limits, signatory.]','ስምምነቱ (ስላይድ 9)፦ ከስብሰባው በፊት የትኞቹን ክፍያዎች እንደሚቀበሉ፣ ምን እንደማይሰጡ፣ ማን እንደሚፈርም፣ መጀመሪያ የሙከራ ትግበራ እንደሚጠይቁ ይወስኑ። በቦታው አይስማሙ፦ «ገምግመን በጽሑፍ እንመልሳለን» ይበሉ። [ይሙሉ፦ የክፍያ ገደብ፣ ፈራሚ።]'),
 ('Live demo (slide 14): test on the same day, on the same laptop and internet. Keep screenshots or a short recording as backup. Order: customer order, then driver or shop receives it, then payment, then admin view. Keep one tested account per role ready.','ቀጥታ ማሳያ (ስላይድ 14)፦ በዚያው ቀን፣ በዚያው ላፕቶፕና ኢንተርኔት ይሞክሩ። ምትኬ የስክሪን ፎቶዎች ወይም አጭር ቅጂ ያዘጋጁ። ቅደም ተከተል፦ የደንበኛ ትዕዛዝ፣ ከዚያ አሽከርካሪው ወይም ሱቁ ይቀበላል፣ ከዚያ ክፍያ፣ ከዚያ የአስተዳዳሪ እይታ። ለእያንዳንዱ ሚና አንድ የተሞከረ መለያ ዝግጁ ያድርጉ።'),
 ('Workflow (slide 6): practise one real story from start to end: a customer orders from a Hawassa shop, the shop accepts, a rider delivers, the customer pays, the bank settles.','የሥራ ሂደት (ስላይድ 6)፦ አንድ እውነተኛ ታሪክ ከመጀመሪያ እስከ መጨረሻ ይለማመዱ፦ ደንበኛ ከሀዋሳ ሱቅ ያዛል፣ ሱቁ ይቀበላል፣ ተላላኪ ያደርሳል፣ ደንበኛው ይከፍላል፣ ባንኩ ያወራርዳል።'),
]),
('Ten likely technical questions: short answers','አሥር ሊጠየቁ የሚችሉ ቴክኒካዊ ጥያቄዎች፦ አጫጭር መልሶች',[
 ('Hosting? Web hosting today with a backup of every deployed file. Enough for launch, not bank-grade volume. Before go-live we move payment services to dedicated, scalable hosting and run load and security tests with the bank.','ማስተናገጃ? ዛሬ በድር ማስተናገጃ፣ ለእያንዳንዱ የተሰማራ ፋይል ምትኬ አለ። ለጅማሬ በቂ፣ ለባንክ ደረጃ መጠን አይበቃም። ወደ ሥራ ከመግባታችን በፊት የክፍያ አገልግሎቶችን ሊስፋፋ ወደሚችል ራሱን የቻለ ማስተናገጃ እናዛውራለን፤ ከባንኩ ጋር የመጫንና የደህንነት ሙከራ እናደርጋለን።'),
 ('Uptime, backups, recovery? No formal uptime guarantee yet. We have deploy backups, an audit log, health and error logging, alerts. We agree an uptime target, a database backup schedule and a recovery plan with the bank before go-live. [Fill: current database backup schedule.]','ቀጣይነት፣ ምትኬ፣ ማገገም? መደበኛ ዋስትና ገና የለም። የማሰማራት ምትኬ፣ የኦዲት መዝገብ፣ የጤና እና የስህተት መዝገብና ማንቂያዎች አሉን። ከሥራ በፊት ከባንኩ ጋር የቀጣይነት ዒላማ፣ የዳታቤዝ ምትኬ ሰሌዳና የማገገሚያ ዕቅድ እንስማማለን። [ይሙሉ፦ ያለው የዳታቤዝ ምትኬ ሰሌዳ።]'),
 ('Security audited? Yes, the INSA security audit. The certificate is valid for 6 months and only for etelride.com; we will ask to cover EtelPay too.','ደህንነት ተመርምሯል? አዎ፣ የኢንሳ የደህንነት ኦዲት። ሰርተፊኬቱ ለ6 ወር ብቻና ለetelride.com ብቻ ነው የሚያገለግለው፤ ኢትኤል ፔይንም እንዲሸፍን እንጠይቃለን።'),
 ('Sign-in and money actions protected? Signed tokens that can be revoked, rate limits on sign-in and codes, role-based access, an audit log.','መግቢያና የገንዘብ ተግባራት እንዴት ይጠበቃሉ? ሊሰረዙ የሚችሉ የተፈረሙ ቶከኖች፣ በመግቢያና በኮድ ላይ የተመን ገደብ፣ በሚና ላይ የተመሰረተ ተደራሽነት፣ የኦዲት መዝገብ።'),
 ('Failed, timed-out or double payment? Every payment has one unique reference stored by both sides; reversals cannot run twice; daily reconciliation against the bank report.','ክፍያ ቢከሽፍ፣ ጊዜ ቢያልፍ ወይም ሁለት ጊዜ ቢከፈል? እያንዳንዱ ክፍያ ሁለቱም ወገኖች የሚያስቀምጡት አንድ ልዩ ማጣቀሻ አለው፤ ማስመለስ ሁለት ጊዜ አይሰራም፤ ከባንኩ ሪፖርት ጋር በየቀኑ ማስታረቅ።'),
 ('Fraud, KYC, AML? Identity check through EtelID, KYC levels, limits that rise only after verification. [Confirm AML procedure.]','ማጭበርበር፣ KYC፣ AML? በኢትኤል መታወቂያ የማንነት ማረጋገጫ፣ የKYC ደረጃዎች፣ ከማረጋገጫ በኋላ ብቻ የሚጨምሩ ገደቦች። [የAML አሰራርን ያረጋግጡ።]'),
 ('Our authentication, signing, IP allow-list? Yes, we build to the bank\'s rules once the API documents are shared. Our side supports service keys, signed callbacks and fixed server addresses.','የእኛ ማረጋገጫ፣ ፊርማ፣ የIP ፈቃድ ዝርዝር? አዎ፣ የኤፒአይ ሰነዶች ከተጋሩ በኋላ በባንኩ ደንቦች እንገነባለን። በእኛ በኩል የአገልግሎት ቁልፎች፣ የተፈረሙ መልሶች ጥሪዎችና ቋሚ የሰርቨር አድራሻዎች ይደገፋሉ።'),
 ('Known limits today? Shared hosting, backup and recovery plan still to agree, volume proven only at pilot level. Say it first; it builds trust.','ዛሬ የሚታወቁ ገደቦች? የጋራ ማስተናገጃ፣ የምትኬና ማገገሚያ ዕቅድ ገና የሚስማማበት፣ መጠን በሙከራ ደረጃ ብቻ የተረጋገጠ። መጀመሪያ እርስዎ ይናገሩ፤ እምነት ይገነባል።'),
 ('NBE licence? We are checking exactly which activities need a licence. We start with a merchant account for our own rides and orders, and we know the NBE Regulatory Sandbox. [Confirm with NBE or a lawyer.]','የብሔራዊ ባንክ ፈቃድ? የትኞቹ ሥራዎች ፈቃድ እንደሚያስፈልጋቸው እያረጋገጥን ነው። ለራሳችን ጉዞዎችና ትዕዛዞች በነጋዴ ሒሳብ እንጀምራለን፤ የብሔራዊ ባንክን ሳንድቦክስ እናውቃለን። [ከብሔራዊ ባንክ ወይም ከጠበቃ ጋር ያረጋግጡ።]'),
 ('Timeline and what you need from us? Technical review, then sandbox and test, then Hawassa pilot, then go-live. We ask for API documents, a test environment, a technical contact, a merchant account, and fees and timeline.','የጊዜ ሰሌዳና ከእኛ የሚፈልጉት? የቴክኒክ ግምገማ፣ ከዚያ ሳንድቦክስና ሙከራ፣ ከዚያ የሀዋሳ ሙከራ ትግበራ፣ ከዚያ ወደ ሥራ መግባት። የኤፒአይ ሰነዶች፣ የሙከራ አካባቢ፣ የቴክኒክ ግንኙነት ሰው፣ የነጋዴ ሒሳብ፣ እንዲሁም ክፍያዎችና የጊዜ ሰሌዳ እንጠይቃለን።'),
]),
('Three golden rules','ሦስት ወርቃማ ህጎች',[
 ('1. If you do not know, say: "I will check and reply in writing." That is safe.','፩. ካላወቁ፦ «አጣርቼ በጽሑፍ እመልሳለሁ» ይበሉ። ይህ ደህንነቱ የተጠበቀ ነው።'),
 ('2. Say the limits honestly (shared hosting today, plan to move). Say planned things as planned.','፪. ገደቦችን በሐቀኝነት ይናገሩ (ዛሬ የጋራ ማስተናገጃ፣ የማዛወር ዕቅድ)። የታቀዱትን እንደ ታቀዱ ይናገሩ።'),
 ('3. Show only what you tested the same day. Never agree to fees or terms on the spot.','፫. በዚያው ቀን የሞከሩትን ብቻ ያሳዩ። በቦታው በክፍያ ወይም በውል አይስማሙ።'),
]),
]
def build(lang):
    am=lang=='am'; FN='Nyala' if am else 'Calibri'; SZ=9.8 if am else 9.6
    d=Document(); sec=d.sections[0]
    sec.page_width=Inches(8.27); sec.page_height=Inches(11.69)
    sec.left_margin=sec.right_margin=Inches(0.8); sec.top_margin=Inches(1.4); sec.bottom_margin=Inches(0.8)
    sec.header_distance=Inches(0); sec.footer_distance=Inches(0)
    hp=sec.header.paragraphs[0]; hp.paragraph_format.left_indent=Inches(-0.8); hp.paragraph_format.space_after=Pt(0)
    hp.add_run().add_picture('lh_header.jpg',width=Inches(8.27))
    fp=sec.footer.paragraphs[0]; fp.paragraph_format.left_indent=Inches(-0.8); fp.paragraph_format.space_after=Pt(0)
    fp.add_run().add_picture('lh_footer.jpg',width=Inches(8.27))
    def P(text,bold=False,color=GREY,size=SZ,after=4,before=0,keep=False,ind=0):
        p=d.add_paragraph(); p.paragraph_format.space_after=Pt(after); p.paragraph_format.space_before=Pt(before)
        p.paragraph_format.keep_with_next=keep
        if ind: p.paragraph_format.left_indent=Inches(ind)
        if am: p.paragraph_format.line_spacing=Pt(13.5)
        r=p.add_run(text); setfont(r,FN,size,bold,color); return p
    P('የስብሰባ ማጠቃለያ ወረቀት (ለዳጊ)' if am else 'Meeting cheat sheet (for Dagi)',True,NAVY,16,after=2)
    P('ኢትኤል ቤተሰብ ቴክኖሎጂ እና ቢዝነስ ግሩፕ  |  ለውስጥ አገልግሎት፤ ለባንክ አይሰጥም' if am else 'Etel Family Technology and Business Group  |  Internal use. Do not give to the bank.',False,GOLD,SZ-0.5,after=6)
    for t,ta,items in S:
        P(ta if am else t,True,NAVY,SZ+2,after=3,before=6,keep=True)
        for e,a in items:
            p=P('\u2022  '+(a if am else e),after=3,ind=0.25)
    d.save(f'Etel_Meeting_Cheat_Sheet_{lang.upper()}.docx')
for l in ('en','am'): build(l)
