from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
NAVY=RGBColor(0x0A,0x1D,0x4D); GOLD=RGBColor(0xB7,0x82,0x00); BLUE=RGBColor(0x13,0x68,0xE8); GREY=RGBColor(0x33,0x3F,0x5C)
BANKS={
 'CBE':dict(en='Commercial Bank of Ethiopia',am='ኢትዮጵያ ንግድ ባንክ',short_en='CBE',
   ch_en='CBE mobile banking and CBE Birr for the customer to approve the payment; QR payment if CBE offers it. [Confirm the channels CBE offers.]',
   ch_am='ደንበኛው ክፍያውን የሚያጸድቅበት የሲቢኢ ሞባይል ባንኪንግና ሲቢኢ ብር፤ ባንኩ የሚሰጥ ከሆነ የQR ክፍያ። [ባንኩ የሚሰጣቸውን ቻናሎች ያረጋግጡ።]'),
 'Abyssinia':dict(en='Bank of Abyssinia',am='አቢሲንያ ባንክ',short_en='the bank',
   ch_en="the bank's mobile banking and mobile money for the customer to approve the payment; QR payment if the bank offers it. [Confirm the channels the bank offers.]",
   ch_am='ደንበኛው ክፍያውን የሚያጸድቅበት የባንኩ ሞባይል ባንኪንግና ሞባይል ገንዘብ፤ ባንኩ የሚሰጥ ከሆነ የQR ክፍያ። [ባንኩ የሚሰጣቸውን ቻናሎች ያረጋግጡ።]'),
 'Dashen':dict(en='Dashen Bank',am='ዳሸን ባንክ',short_en='the bank',
   ch_en="the bank's mobile banking and mobile money for the customer to approve the payment; QR payment if the bank offers it. [Confirm the channels the bank offers.]",
   ch_am='ደንበኛው ክፍያውን የሚያጸድቅበት የባንኩ ሞባይል ባንኪንግና ሞባይል ገንዘብ፤ ባንኩ የሚሰጥ ከሆነ የQR ክፍያ። [ባንኩ የሚሰጣቸውን ቻናሎች ያረጋግጡ።]'),
}
def setfont(run,name,size=None,bold=None,color=None):
    run.font.name=name
    rpr=run._element.get_or_add_rPr(); rf=rpr.find(qn('w:rFonts'))
    if rf is None: rf=OxmlElement('w:rFonts'); rpr.append(rf)
    for a in ('w:ascii','w:hAnsi','w:eastAsia','w:cs'): rf.set(qn(a),name)
    if size: run.font.size=Pt(size)
    if bold is not None: run.bold=bold
    if color is not None: run.font.color.rgb=color
def border_left(p,color='D99A06',sz=36):
    pPr=p._p.get_or_add_pPr(); b=OxmlElement('w:pBdr'); l=OxmlElement('w:left')
    for k,v in (('val','single'),('sz',str(sz)),('space','8'),('color',color)): l.set(qn('w:'+k),v)
    b.append(l); pPr.append(b)
def build(key,lang,fn):
    B=BANKS[key]; am=lang=='am'; FN='Nyala' if am else 'Calibri'; SZ=10.8 if am else 11
    d=Document(); sec=d.sections[0]
    sec.page_width=Inches(8.27); sec.page_height=Inches(11.69)
    sec.left_margin=sec.right_margin=Inches(1.0); sec.top_margin=Inches(1.45); sec.bottom_margin=Inches(0.75)
    sec.header_distance=Inches(0); sec.footer_distance=Inches(0)
    hp=sec.header.paragraphs[0]; hp.paragraph_format.left_indent=Inches(-1.0); hp.paragraph_format.space_after=Pt(0)
    hp.add_run().add_picture('lh_header.jpg',width=Inches(8.27))
    fp=sec.footer.paragraphs[0]; fp.paragraph_format.left_indent=Inches(-1.0); fp.paragraph_format.space_after=Pt(0)
    fp.add_run().add_picture('lh_footer.jpg',width=Inches(8.27))
    def P(text='',bold=False,color=GREY,size=SZ,after=6,before=0,keep=False):
        p=d.add_paragraph(); p.paragraph_format.space_after=Pt(after); p.paragraph_format.space_before=Pt(before)
        if am: p.paragraph_format.line_spacing=Pt(15)
        r=p.add_run(text); setfont(r,FN,size,bold,color); return p
    def L(text,style):
        p=d.add_paragraph(style=style); p.paragraph_format.space_after=Pt(2)
        if am: p.paragraph_format.line_spacing=Pt(14.5)
        r=p.add_run(text); setfont(r,FN,SZ-0.5,False,GREY); return p
    if am:
        P('ቀን፡ [__/__/____]          ቁጥር፡ [______]',after=10)
        P('ለ '+B['am'],True,NAVY,SZ+1,after=0)
        P('[ክፍል፡ ዲጂታል ባንኪንግ / የክፍያ አገልግሎቶች]',after=0)
        P('[ከተማ]፣ ኢትዮጵያ',after=10)
        p=P('ጉዳዩ፦ የክፍያ ሥርዓት ትስስር (ኢንተግሬሽን) እንዲፈቀድልን ስለመጠየቅ፣',True,NAVY,SZ+1,after=10,before=2); border_left(p)
        P('ክቡር ሆይ፣',after=6)
        P('እኛ ኢትኤል ቤተሰብ ቴክኖሎጂ እና ቢዝነስ ግሩፕ፣ በኢትዮጵያ የተመዘገበና መቀመጫውን ሀዋሳ ያደረገ ኩባንያ፣ የዲጂታል መድረኮቻችንን (ኢትኤል ራይድ፣ ኢትኤል ዴሊቨሪ፣ ኢትኤል ፔይ እና ኢትኤል አይዲ) ከ'+B['am']+' የክፍያ አገልግሎቶች ጋር ለማቀናጀት በአክብሮት እንጠይቃለን።',after=8)
        P('የመረጥነው የትስስር ዓይነትና ቻናል፦',True,NAVY,after=3)
        for t in ['የትስስር ዓይነት፦ ኤፒአይ (API) ትስስር ከሰርቨር ወደ ሰርቨር፤ የክፍያ ጥያቄ፣ የክፍያ ማረጋገጫና የመልስ ጥሪ (callback) አገልግሎቶች።','ቻናል፦ '+B['ch_am'],'የአገልግሎት ፍሰት፦ (1) ለጉዞ፣ ለእቃ ማድረስ፣ ለትዕዛዝና ለዋሌት ቶፕአፕ የደንበኛ ክፍያ መሰብሰብ፤ (2) ለአሽከርካሪዎች፣ ለተላላኪዎችና ለአገልግሎት ሰጪዎች ክፍያ መፈጸም፤ (3) ዕለታዊ የሂሳብ ማስታረቅ ያለው የሰፈራ ሂሳብ።','ገንዘብ፦ የኢትዮጵያ ብር (ETB)።']: L(t,'List Bullet')
        P('የተያያዙ ሰነዶች፦',True,NAVY,after=3,before=6)
        docs=['የኢንሳ (INSA) የደህንነት ፍተሻ ውጤት ደብዳቤ','የግብር ከፋይ መለያ ቁጥር (TIN) ምስክር ወረቀት፦ 0073428763','የሶፍትዌር ልማት የንግድ ፈቃድ','የመሬት ትራንስፖርትና ተዛማጅ አገልግሎቶች የንግድ ፈቃድ','የንግድ ምዝገባ (የተመዘገበ የንግድ ስም) ምስክር ወረቀት','የፈራሚው የታደሰ መታወቂያ','የመመሥረቻ ጽሑፍና መተዳደሪያ ደንብ','የቢዝነስ ፕሮፖዛል፦ የኩባንያ መገለጫ፣ የድርጅት መዋቅር፣ ራዕይ፣ ተልዕኮ፣ የትስስሩ ዓላማ፣ እንዲሁም ለድርጅታችን፣ ለባንኩና ለሌሎች ባለድርሻዎች የሚኖረው ጥቅም']
        for t in docs: L(t,'List Number')
        P('ሌላ የሚያስፈልግ ሰነድ ካለ እንዲያሳውቁን፣ እንዲሁም የኤፒአይ ሰነዶችን፣ የአገልግሎት ክፍያዎችን እና የሙከራ (ሳንድቦክስ) መዳረሻን ጨምሮ ቀጣይ እርምጃዎችን እንዲያሳውቁን እንጠይቃለን። ቡድንዎን ለማግኘት ወይም ሥርዓቶቻችንን ለማሳየት ዝግጁ ነን።',after=8,before=6)
        P('ከሰላምታ ጋር',True,NAVY,after=24)
        P('[ስም]፣ [ማዕረግ]\nኢትኤል ቤተሰብ ቴክኖሎጂ እና ቢዝነስ ግሩፕ\n[ፊርማና ማኅተም]\nስልክ፡ [___]    ኢሜል፡ [___]',after=0)
    else:
        P('Date: [DD/MM/YYYY]          Ref. No.: [______]',after=10)
        P('To: '+B['en'],True,NAVY,SZ+1,after=0)
        P('[Department: Digital Banking / Payment Services]',after=0)
        P('[City], Ethiopia',after=10)
        p=P('Subject: Request for payment system integration',True,NAVY,SZ+1,after=10,before=2); border_left(p)
        P('Dear Sir / Madam,',after=6)
        P('Etel Family Technology and Business Group, a company registered in Ethiopia and based in Hawassa, respectfully requests to integrate its digital platforms (ETEL Ride, ETEL Delivery, EtelPay and EtelID) with '+B['en']+' payment services.',after=8)
        P('Integration type and channel we choose:',True,NAVY,after=3)
        for t in ['Integration type: API integration (server to server), with payment request, payment verification and callback services.','Channels: '+B['ch_en'],'Flows: (1) collection of customer payments for rides, deliveries, orders and wallet top-ups; (2) payout to drivers, couriers and service providers; (3) a settlement account with daily reconciliation.','Currency: Ethiopian Birr (ETB).']: L(t,'List Bullet')
        P('Documents attached:',True,NAVY,after=3,before=6)
        for t in ['INSA certificate (security audit letter)','TIN number certificate (TIN 0073428763)','Business licence: software development','Business licence: land transport and related services','Business registration (registered trade name)','Renewed ID of the signatory','Memorandum and Articles of Association','Business proposal: company profile, organizational structure, vision, mission, objective of the integration, and value for our company, the bank and other stakeholders']: L(t,'List Number')
        P('Please tell us if the bank needs any other document, and advise the next steps, including the API documents, fees and test access. We are ready to meet your team or demonstrate our systems.',after=8,before=6)
        P('Yours faithfully,',True,NAVY,after=24)
        P('[Name], [Title]\nEtel Family Technology and Business Group\n[Signature and stamp]\nPhone: [___]    Email: [___]',after=0)
    d.save(fn)
for k in BANKS:
    for lang in ('am','en'):
        build(k,lang,f'Etel_{k}_Request_Letter_{lang.upper()}_Premium.docx')
print('done')
