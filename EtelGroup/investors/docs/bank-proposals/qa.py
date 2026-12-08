# Builds the meeting Q&A sheets: Etel_<Bank>_Meeting_QA_<EN|AM>.docx (needs python-docx; letterhead images from lh.py).
# Answers come from docs/SDD_*.docx and docs/INSA_FINDINGS*.md. Items in [square brackets] must be filled or confirmed by Dagi.
from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
NAVY=RGBColor(0x0A,0x1D,0x4D); GOLD=RGBColor(0xB7,0x82,0x00); GREY=RGBColor(0x33,0x3F,0x5C)
BANKS={'CBE':dict(en='Commercial Bank of Ethiopia',am='ኢትዮጵያ ንግድ ባንክ',s_en='CBE',s_am='ኢትዮጵያ ንግድ ባንክ'),'Abyssinia':dict(en='Bank of Abyssinia',am='አቢሲንያ ባንክ'),'Dashen':dict(en='Dashen Bank',am='ዳሸን ባንክ')}
QAM={'Who is Etel, and is it a legal company?': 'ኢትኤል ማን ነው፤ ሕጋዊ ኩባንያስ ነው?', 'What exactly does Etel run?': 'ኢትኤል በትክክል ምን ያስተዳድራል?', 'How many users and how much payment volume do you have?': 'ምን ያህል ተጠቃሚዎችና የክፍያ መጠን አላችሁ?', 'What does the bank gain?': 'ባንኩ ምን ያገኛል?', 'Why do you need a bank if you already take Telebirr?': 'ቴሌብር አስቀድሞ ካለ ባንክ ለምን ያስፈልጋችኋል?', 'How does the money flow?': 'ገንዘቡ እንዴት ይንቀሳቀሳል?', 'What if a payment fails, times out, or is charged twice?': 'ክፍያ ቢከሽፍ፣ ጊዜ ቢያበቃ ወይም ሁለት ጊዜ ቢከፈልስ?', 'How do we reconcile?': 'እንዴት እናስታርቃለን?', 'What are the fees and the commercial terms?': 'ክፍያዎቹና የንግድ ውሎቹ ምንድን ናቸው?', 'Do you need a National Bank of Ethiopia licence for the wallet?': 'ለዋሌቱ የኢትዮጵያ ብሔራዊ ባንክ ፈቃድ ያስፈልጋችኋል?', 'Describe the architecture in one minute.': 'አወቃቀሩን በአንድ ደቂቃ ግለጹ።', 'What technology stack do you use?': 'ምን የቴክኖሎጂ ቁልል ትጠቀማላችሁ?', 'What will the bank integration look like?': 'የባንኩ ትስስር ምን ይመስላል?', 'Can you handle our authentication, signing and IP allow-listing?': 'የእኛን የማረጋገጫ፣ የፊርማና የIP ፈቃድ ዝርዝር አሰራር ማስተናገድ ትችላላችሁ?', 'Where is the system hosted, and can it carry bank-level volume?': 'ስርዓቱ የት ነው የሚስተናገደው፤ የባንክ ደረጃ መጠንስ መሸከም ይችላል?', 'What about uptime, backups and disaster recovery?': 'ስለ ቀጣይነት፣ ምትኬና ከአደጋ ማገገምስ?', 'What are the known limits of the system today?': 'የስርዓቱ ዛሬ የሚታወቁ ገደቦች ምንድን ናቸው?', 'Has the system been audited?': 'ስርዓቱ ኦዲት ተደርጓል?', 'How are sign-in and money-moving actions protected?': 'መግቢያና የገንዘብ እንቅስቃሴ ተግባራት እንዴት ይጠበቃሉ?', 'How do you handle fraud, KYC and AML?': 'ማጭበርበርን፣ KYC እና AML እንዴት ትይዛላችሁ?', 'How do you protect customer data and privacy?': 'የደንበኛ መረጃንና ግላዊነትን እንዴት ትጠብቃላችሁ?', 'How does this help the community and the government?': 'ይህ ማኅበረሰቡንና መንግሥትን እንዴት ይረዳል?', 'What is the timeline, and what do you need from us?': 'የጊዜ ሰሌዳው ምንድን ነው፤ ከእኛ ምን ትፈልጋላችሁ?', 'Who supports the integration, and how fast do you respond?': 'ትስስሩን ማን ይደግፋል፤ ምላሻችሁ ምን ያህል ፈጣን ነው?'}
SECTIONS=[
('A. The company and the business','ሀ. ኩባንያውና ቢዝነሱ',[
 ('Who is Etel, and is it a legal company?',
  'Etel Family Technology and Business Group is a registered Ethiopian company in Hawassa. We hold a TIN (0073428763), a registered trade name, a software development licence and a land transport and related services licence. Our systems passed the INSA security audit. All documents are in our request file.',
  'ኢትኤል ቤተሰብ ቴክኖሎጂ እና ቢዝነስ ግሩፕ በሀዋሳ የተመዘገበ የኢትዮጵያ ኩባንያ ነው። የቲን ቁጥር (0073428763)፣ የተመዘገበ የንግድ ስም፣ የሶፍትዌር ልማት ፈቃድና የየብስ ትራንስፖርትና ተዛማጅ አገልግሎቶች ፈቃድ አለን። ስርዓቶቻችን የኢንሳ የደህንነት ኦዲት አልፈዋል። ሁሉም ሰነዶች በጥያቄ ፋይላችን ውስጥ አሉ።'),
 ('What exactly does Etel run?',
  'ETEL Ride and Delivery (ride-hailing, courier and parcel delivery, with six apps), EtelPay (a digital wallet with QR and payment links), EtelID (one sign-in for everything), and EtelGebeya and EtelTaxi (marketplace and taxi). Our own team builds and runs all of them.',
  'ኢትኤል ራይድ እና ዴሊቨሪ (የጉዞ፣ የተላላኪና የእቃ ማድረስ አገልግሎት፣ ስድስት መተግበሪያዎች)፣ ኢትኤል ፔይ (ዲጂታል ዋሌት ከQR እና የክፍያ ሊንክ ጋር)፣ ኢትኤል አይዲ (ለሁሉም አንድ መግቢያ)፣ እንዲሁም ኢትኤል ገበያና ኢትኤል ታክሲ። ሁሉንም የራሳችን ቡድን ይገነባል፣ ያስተዳድራልም።'),
 ('How many users and how much payment volume do you have?',
  'We are preparing our public launch in Hawassa. We will not quote numbers we cannot prove. [Insert current verified figures: registered users, drivers, shops, monthly trips and orders.] We can share pilot targets and the launch plan.',
  'በሀዋሳ ይፋዊ ጅማሬያችንን እያዘጋጀን ነው። ማረጋገጥ የማንችለውን ቁጥር አንናገርም። [አሁን ያሉ የተረጋገጡ አሃዞችን ያስገቡ፦ ተጠቃሚዎች፣ አሽከርካሪዎች፣ ሱቆች፣ ወርሃዊ ጉዞዎችና ትዕዛዞች።] የሙከራ ግቦችንና የጅማሬ እቅዱን ማጋራት እንችላለን።'),
 ('What does the bank gain?',
  'New daily digital payments through its channels (every ride, order and top-up), new account holders among drivers, couriers and shops, new fee income, and one reference per payment that makes reconciliation clean. The risk is low: we start with a small pilot.',
  'በቻናሎቹ የሚያልፉ አዲስ ዕለታዊ ዲጂታል ክፍያዎች (እያንዳንዱ ጉዞ፣ ትዕዛዝና ዋሌት መሙላት)፣ በአሽከርካሪዎች፣ ተላላኪዎችና ሱቆች መካከል አዳዲስ የሂሳብ ባለቤቶች፣ አዲስ የአገልግሎት ክፍያ ገቢ፣ እንዲሁም ማስታረቅን ንጹህ የሚያደርግ ለእያንዳንዱ ክፍያ አንድ ማጣቀሻ። ስጋቱ ዝቅተኛ ነው፤ በትንሽ የሙከራ ትግበራ እንጀምራለን።'),
 ('Why do you need a bank if you already take Telebirr?',
  'Customers choose how to pay. Telebirr is already one top-up gateway in our system. Adding the bank gives customers their own account and mobile banking as a choice, and gives drivers and shops a regulated place to receive and keep money.',
  'ደንበኞች በሚፈልጉት መንገድ ይከፍላሉ። ቴሌብር በስርዓታችን ውስጥ አንዱ የዋሌት መሙያ መንገድ ነው። ባንኩን መጨመር ደንበኞች የራሳቸውን ሂሳብና ሞባይል ባንኪንግ እንደ ምርጫ እንዲኖራቸው፣ አሽከርካሪዎችና ሱቆችም ገንዘብ የሚቀበሉበትና የሚያስቀምጡበት ቁጥጥር የሚደረግበት ቦታ እንዲኖራቸው ያደርጋል።'),
]),
('B. Money flow and operations','ለ. የገንዘብ ፍሰትና ሥራዎች',[
 ('How does the money flow?',
  'Proposed: the customer approves payment in the bank channel. The bank confirms to Etel with a unique reference. Etel marks the order paid, and later pays drivers, couriers and shops from the wallet or by bank transfer. Where funds are held and how settlement runs is for us to agree with the bank.',
  'የታቀደው፦ ደንበኛው በባንኩ ቻናል ክፍያውን ያጸድቃል። ባንኩ በልዩ ማጣቀሻ ለኢትኤል ያረጋግጣል። ኢትኤል ትዕዛዙን እንደተከፈለ ይመዘግባል፤ ከዚያ አሽከርካሪዎችን፣ ተላላኪዎችንና ሱቆችን ከዋሌት ወይም በባንክ ዝውውር ይከፍላል። ገንዘቡ የት እንደሚቀመጥና ማወራረዱ እንዴት እንደሚሄድ ከባንኩ ጋር የምንስማማበት ጉዳይ ነው።'),
 ('What if a payment fails, times out, or is charged twice?',
  'Every order has one payment reference, and a repeat call cannot pay twice. On a timeout we query the payment status; we never guess. Failed or cancelled payments are reversed or refunded, each reversal can happen only once, and every step is logged. There is also a dispute flow with admin review.',
  'እያንዳንዱ ትዕዛዝ አንድ የክፍያ ማጣቀሻ አለው፤ የተደገመ ጥሪ ሁለት ጊዜ አይከፍልም። የጊዜ ማብቂያ ሲከሰት የክፍያውን ሁኔታ እንጠይቃለን እንጂ አንገምትም። ያልተሳኩ ወይም የተሰረዙ ክፍያዎች ይመለሳሉ ወይም ይካሳሉ፤ እያንዳንዱ ተመላሽ አንድ ጊዜ ብቻ ሊደረግ ይችላል፤ ሁሉም ደረጃ ይመዘገባል። የአስተዳዳሪ ግምገማ ያለው የክርክር ሂደትም አለ።'),
 ('How do we reconcile?',
  'Each payment carries one reference that both systems store. We match our ledger against the bank statement or report, daily. We propose an automatic daily report and will build to the format the bank prefers.',
  'እያንዳንዱ ክፍያ ሁለቱም ስርዓቶች የሚያስቀምጡት አንድ ማጣቀሻ አለው። መዝገባችንን ከባንኩ የሒሳብ መግለጫ ወይም ሪፖርት ጋር በየቀኑ እናመሳስላለን። ዕለታዊ በራስ-ሰር የሚመጣ ሪፖርት እናቀርባለን፤ ባንኩ በሚመርጠው ቅርጸት እንገነባለን።'),
 ('What are the fees and the commercial terms?',
  'Not fixed yet. We would like to agree transaction and settlement fees that fit a growing, repeat, daily volume. We ask the bank to share its fee schedule and any minimum requirements first. [Add Etel\'s preferred terms if decided.]',
  'ገና አልተወሰነም። በሚያድግ፣ በሚደጋገምና ዕለታዊ መጠን የሚስማማ የግብይትና የማወራረድ ክፍያ መስማማት እንፈልጋለን። ባንኩ የክፍያ ሰንጠረዡንና ማንኛውንም ዝቅተኛ መስፈርት መጀመሪያ እንዲያጋራን እንጠይቃለን። [ከተወሰነ የኢትኤልን ተመራጭ ውል ያስገቡ።]'),
 ('Do you need a National Bank of Ethiopia licence for the wallet?',
  'Honest answer: we are checking exactly which activities need a licence. Our licences today are software development and land transport. We will start with a bank merchant account that collects payments for our own rides and orders. Holding wallet balances may need a Payment Instrument Issuer licence from the National Bank of Ethiopia, and we will not do it without the right approval. We know about the NBE Regulatory Sandbox (Directive FS/01/2026) and plan to apply. NBE\'s own draft payments strategy names low merchant acceptance as a problem, which is what we help solve. We ask the bank to tell us what it needs from us. [Confirm with NBE or a lawyer before the meeting.]',
  'ሐቀኛው መልስ፦ የትኞቹ ሥራዎች ፈቃድ እንደሚያስፈልጋቸው በትክክል እያረጋገጥን ነው። ዛሬ ያሉን ፈቃዶች የሶፍትዌር ልማትና የየብስ ትራንስፖርት ናቸው። ለራሳችን ጉዞዎችና ትዕዛዞች ክፍያ በሚሰበስብ የባንክ የነጋዴ ሒሳብ እንጀምራለን። የዋሌት ቀሪ ሂሳብ መያዝ ከኢትዮጵያ ብሔራዊ ባንክ የክፍያ መሣሪያ ሰጪ ፈቃድ ሊያስፈልግ ይችላል፤ ተገቢው ፈቃድ ሳይኖረን አናደርገውም። የብሔራዊ ባንክን የቁጥጥር የሙከራ ማዕቀፍ (መመሪያ FS/01/2026) እናውቃለን፤ ለማመልከትም አቅደናል። የብሔራዊ ባንክ ረቂቅ የክፍያ ስትራቴጂ የነጋዴዎች ዝቅተኛ ተቀባይነትን እንደ ችግር ይጠቅሳል፤ እኛ የምንረዳው ይህንኑ ነው። ባንኩ ከእኛ ምን እንደሚፈልግ እንዲነግረን እንጠይቃለን። [ከስብሰባው በፊት ከብሔራዊ ባንክ ወይም ከጠበቃ ጋር ያረጋግጡ።]'),
]),
('C. Architecture and technology','ሐ. አወቃቀርና ቴክኖሎጂ',[
 ('Describe the architecture in one minute.',
  'Six installable web apps (customer, rider, driver, courier, shop, admin) call one secure API. The API checks the caller, then sends each action to one of 17 controllers on a MySQL database. EtelID handles sign-in. EtelPay is a separate service with its own API and database. Live trip updates use Server-Sent Events.',
  'ስድስት ሊጫኑ የሚችሉ የድር መተግበሪያዎች (ደንበኛ፣ ተሳፋሪ፣ አሽከርካሪ፣ ተላላኪ፣ ሱቅ፣ አስተዳዳሪ) አንድ አስተማማኝ ኤፒአይ ይጠራሉ። ኤፒአይው ጠሪውን ያረጋግጣል፤ ከዚያ እያንዳንዱን ተግባር በMySQL ዳታቤዝ ላይ ወደሚሰሩ 17 ተቆጣጣሪዎች አንዱ ይመራል። መግቢያውን ኢትኤል አይዲ ያስተናግዳል። ኢትኤል ፔይ የራሱ ኤፒአይና ዳታቤዝ ያለው የተለየ አገልግሎት ነው። የቀጥታ የጉዞ ዝመናዎች በSSE ይሰራሉ።'),
 ('What technology stack do you use?',
  'PHP and MySQL on the server, using prepared statements with no ORM. The apps are JavaScript web apps (PWA) with a service worker for offline use. Sign-in tokens are HMAC-SHA256 signed. Live updates use Server-Sent Events.',
  'በሰርቨር ላይ PHP እና MySQL፤ የተዘጋጁ ጥያቄዎችን እንጠቀማለን፣ ORM የለም። መተግበሪያዎቹ ያለ ኢንተርኔት ለመስራት የሰርቪስ ወርከር ያላቸው የJavaScript ድር መተግበሪያዎች (PWA) ናቸው። የመግቢያ ቶከኖች በHMAC-SHA256 የተፈረሙ ናቸው። የቀጥታ ዝመናዎች Server-Sent Events ይጠቀማሉ።'),
 ('What will the bank integration look like?',
  'Server to server over HTTPS: we create a payment request with a unique reference, the bank returns the payment instruction, the customer approves, and the bank sends a signed result to our callback address. We verify the callback and also query the status. The exact protocol follows the bank\'s API.',
  'ሰርቨር-ከሰርቨር በHTTPS፦ ልዩ ማጣቀሻ ያለው የክፍያ ጥያቄ እንፈጥራለን፣ ባንኩ የክፍያ መመሪያ ይመልሳል፣ ደንበኛው ያጸድቃል፣ ባንኩም የተፈረመ ውጤት ወደ ምላሽ አድራሻችን ይልካል። ምላሹን እናረጋግጣለን፣ ሁኔታውንም ደግመን እንጠይቃለን። ትክክለኛው ፕሮቶኮል የባንኩን ኤፒአይ ይከተላል።'),
 ('Can you handle our authentication, signing and IP allow-listing?',
  'Yes, we can add them. Our service calls already use shared keys compared in constant time, and signed tokens. We will adopt the bank\'s scheme: signed requests, signed callbacks, and IP allow-listing.',
  'አዎ፣ መጨመር እንችላለን። የአገልግሎት ጥሪዎቻችን አስቀድሞ በቋሚ ጊዜ የሚነጻጸሩ የጋራ ቁልፎችንና የተፈረሙ ቶከኖችን ይጠቀማሉ። የባንኩን አሰራር እንከተላለን፦ የተፈረሙ ጥያቄዎች፣ የተፈረሙ ምላሾችና የIP ፈቃድ ዝርዝር።'),
 ('Where is the system hosted, and can it carry bank-level volume?',
  'Today it runs on web hosting, with a backup of every deployed file. That is enough for our launch, not for bank-grade volume. Before go-live we will move the payment services to dedicated, scalable hosting, and run a load and security test with the bank. [Confirm the server location and name the planned host.]',
  'ዛሬ በድር ማስተናገጃ ላይ ይሰራል፤ ለእያንዳንዱ የተሰማራ ፋይል ምትኬ አለ። ይህ ለጅማሬያችን በቂ ነው፤ ለባንክ ደረጃ መጠን አይበቃም። ወደ ሥራ ከመግባታችን በፊት የክፍያ አገልግሎቶችን ወደ ራሱን የቻለ ሊስፋፋ የሚችል ማስተናገጃ እናዛውራለን፤ ከባንኩ ጋር የመጫን አቅምና የደህንነት ሙከራ እናደርጋለን። [የሰርቨሩን ቦታ ያረጋግጡና የታቀደውን ማስተናገጃ ይሰይሙ።]'),
 ('What about uptime, backups and disaster recovery?',
  'We do not claim a formal uptime guarantee yet. Today we keep a backup of every file replaced at deploy time, an audit log of deploys, system health and error logging for admins, and alerts. We will agree an uptime target, a database backup schedule and a recovery plan with the bank before go-live. [Confirm the current database backup schedule.]',
  'መደበኛ የአገልግሎት ቀጣይነት ዋስትና ገና አንሰጥም። ዛሬ በሚሰማራበት ጊዜ ለሚተካ እያንዳንዱ ፋይል ምትኬ፣ የማሰማራት የኦዲት መዝገብ፣ ለአስተዳዳሪዎች የስርዓት ጤናና የስህተት መዝገብ እንዲሁም ማስጠንቀቂያ እናስቀምጣለን። ወደ ሥራ ከመግባታችን በፊት የቀጣይነት ግብ፣ የዳታቤዝ ምትኬ ሰሌዳና የማገገሚያ እቅድ ከባንኩ ጋር እንስማማለን። [አሁን ያለውን የዳታቤዝ ምትኬ ሰሌዳ ያረጋግጡ።]'),
 ('What are the known limits of the system today?',
  'We prefer to say it before you find it. We run on shared web hosting and deploy through our own updater tool. EtelPay creates and updates some tables at run time instead of migration files. We use Server-Sent Events, not WebSockets. We have a plan for each point and will agree it with the bank.',
  'እናንተ ከማግኘታችሁ በፊት መናገር እንመርጣለን። በጋራ የድር ማስተናገጃ ላይ እንሰራለን፤ በራሳችን የማሰማሪያ መሳሪያ እናሰማራለን። ኢትኤል ፔይ አንዳንድ ሰንጠረዦችን በማይግሬሽን ፋይሎች ምትክ በሥራ ላይ እያለ ይፈጥራል ወይም ያሻሽላል። WebSockets ሳይሆን Server-Sent Events እንጠቀማለን። ለእያንዳንዱ ነጥብ እቅድ አለን፤ ከባንኩ ጋር እንስማማለን።'),
]),
('D. Security and data protection','መ. ደህንነትና የመረጃ ጥበቃ',[
 ('Has the system been audited?',
  'Yes. We passed the INSA security audit. Our own pre-submission review read every action in the code, fixed what it found, and recorded the findings in our security documents. We will share the SRS, SDD, TDD, security documentation and the INSA audit package, and welcome the bank\'s own penetration test.',
  'አዎ። የኢንሳ የደህንነት ኦዲት አልፈናል። ከማቅረባችን በፊት የራሳችን ግምገማ በኮዱ ያለውን እያንዳንዱን ተግባር አንብቦ ያገኘውን አስተካክሏል፤ ግኝቶቹም በደህንነት ሰነዶቻችን ተመዝግበዋል። SRS፣ SDD፣ TDD፣ የደህንነት ሰነድና የኢንሳ የኦዲት ፓኬጅ እናጋራለን፤ የባንኩን የራሱ የጥቃት ሙከራም እንቀበላለን።'),
 ('How are sign-in and money-moving actions protected?',
  'Sign-in tokens are signed and can be revoked at once on logout or a password change. Login and OTP attempts are rate limited, with lockout after repeated failures, and sessions end after 8 idle hours in EtelPay. PINs are stored hashed. Admin actions check a named capability. Money moves use atomic balance checks, escrow holds and one-time reversals.',
  'የመግቢያ ቶከኖች የተፈረሙ ሲሆኑ በመውጣት ወይም በይለፍ ቃል ለውጥ ወዲያው ሊሻሩ ይችላሉ። የመግቢያና የOTP ሙከራዎች ገደብ አላቸው፤ ከተደጋጋሚ ውድቀት በኋላ መቆለፍ አለ፤ በኢትኤል ፔይ ክፍለ ጊዜ ከ8 ሰዓት ስራ ፈት በኋላ ይዘጋል። ፒኖች ተሰርዘው (hash ተደርገው) ይቀመጣሉ። የአስተዳዳሪ ተግባራት የተሰየመ ፈቃድ ይፈትሻሉ። የገንዘብ እንቅስቃሴዎች ያልተከፋፈሉ የቀሪ ሂሳብ ፍተሻዎች፣ የኤስክሮ መያዣና አንድ ጊዜ ብቻ የሚሆኑ ተመላሾች ይጠቀማሉ።'),
 ('How do you handle fraud, KYC and AML?',
  'Users sign in with EtelID, and EtelPay has KYC submission with admin review, plus a cross-check with EtelID. Drivers upload compliance documents that admins approve. Every transaction is logged and can be reversed or disputed. We will follow the bank\'s KYC and AML rules and share the data it needs.',
  'ተጠቃሚዎች በኢትኤል አይዲ ይገባሉ፤ ኢትኤል ፔይ የአስተዳዳሪ ግምገማ ያለው የKYC ማቅረቢያና ከኢትኤል አይዲ ጋር ማረጋገጫ አለው። አሽከርካሪዎች አስተዳዳሪዎች የሚያጸድቋቸውን የተገዢነት ሰነዶች ይጭናሉ። እያንዳንዱ ግብይት ይመዘገባል፤ ሊመለስ ወይም ሊከራከርበት ይችላል። የባንኩን የKYC እና AML ደንቦች እንከተላለን፤ የሚፈልገውንም መረጃ እናጋራለን።'),
 ('How do you protect customer data and privacy?',
  'We collect only what each service needs, protect access with roles, and keep audit logs. Uploaded files are checked by content. We will sign the bank\'s confidentiality and data-protection agreements and follow Ethiopian law. [Confirm the data retention period.]',
  'እያንዳንዱ አገልግሎት የሚፈልገውን ብቻ እንሰበስባለን፣ መዳረሻን በሚናዎች እንጠብቃለን፣ የኦዲት መዝገቦችን እንይዛለን። የተጫኑ ፋይሎች በይዘታቸው ይፈተሻሉ። የባንኩን የምስጢራዊነትና የመረጃ ጥበቃ ስምምነቶች እንፈርማለን፤ የኢትዮጵያን ሕግ እንከተላለን። [የመረጃ ማቆያ ጊዜውን ያረጋግጡ።]'),
]),
('E. Community, government and next steps','ሠ. ማኅበረሰብ፣ መንግሥትና ቀጣይ ርምጃዎች',[
 ('How does this help the community and the government?',
  'Customers pay safely without cash and get receipts, a trip PIN and an SOS button. Drivers, couriers and shops earn and save digitally. For the government, transport and trade move from informal to recorded: verified drivers and vehicles, and traceable payments that support tax and compliance. We share data with authorities only as the law requires.',
  'ደንበኞች ያለ ጥሬ ገንዘብ በአስተማማኝ ይከፍላሉ፤ ደረሰኝ፣ የጉዞ ፒንና የSOS ቁልፍ ያገኛሉ። አሽከርካሪዎች፣ ተላላኪዎችና ሱቆች በዲጂታል ያገኛሉ፣ ይቆጥባሉ። ለመንግሥት ትራንስፖርትና ንግድ ከመደበኛ ካልሆነ ወደ ተመዘገበ ይሸጋገራሉ፦ የተረጋገጡ አሽከርካሪዎችና ተሽከርካሪዎች፣ ግብርንና ተገዢነትን የሚደግፉ ሊከታተሉ የሚችሉ ክፍያዎች። መረጃን ለባለሥልጣናት የምናጋራው ሕግ በሚጠይቀው መጠን ብቻ ነው።'),
 ('What is the timeline, and what do you need from us?',
  'Four phases: technical review, sandbox and testing, a pilot in Hawassa, then go-live. We will fix dates once we have the API documents. We need API documentation and a sandbox, a named technical contact, a merchant account, the list of channels the bank offers, and the timeline and fees.',
  'አራት ደረጃዎች፦ የቴክኒክ ግምገማ፣ የሙከራ አካባቢና ሙከራ፣ በሀዋሳ የሙከራ ትግበራ፣ ከዚያ ወደ ሥራ መግባት። የኤፒአይ ሰነዶችን ካገኘን በኋላ ቀኖችን እንወስናለን። የኤፒአይ ሰነድና የሙከራ አካባቢ፣ የተሰየመ የቴክኒክ ተወካይ፣ የነጋዴ ሂሳብ፣ ባንኩ የሚያቀርባቸው ቻናሎች ዝርዝር እንዲሁም የጊዜ ሰሌዳና ክፍያዎች ከእናንተ እንፈልጋለን።'),
 ('Who supports the integration, and how fast do you respond?',
  'Our own Hawassa team builds and runs every system, so the people in the meeting are the people who fix problems. We will name a technical lead and a support contact. [Add names, phone numbers and response times.]',
  'እያንዳንዱን ስርዓት የራሳችን የሀዋሳ ቡድን ይገነባል፣ ያስተዳድራል፤ ስለዚህ በስብሰባው ያሉት ሰዎች ችግሮችን የሚፈቱት ሰዎች ናቸው። የቴክኒክ መሪና የድጋፍ ተወካይ እንሰይማለን። [ስሞችን፣ ስልክ ቁጥሮችንና የምላሽ ጊዜዎችን ያስገቡ።]'),
]),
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
    B=BANKS[key]; am=lang=='am'; FN='Nyala' if am else 'Calibri'; SZ=10.8 if am else 10.5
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
        if am: p.paragraph_format.line_spacing=Pt(15)
        r=p.add_run(text); setfont(r,FN,size,bold,color); return p
    bn=B['am'] if am else B['en']
    P(('የስብሰባ ጥያቄና መልስ ወረቀት፦ ' if am else 'Meeting Q&A sheet: ')+bn,True,NAVY,17,after=2)
    P('ኢትኤል ቤተሰብ ቴክኖሎጂ እና ቢዝነስ ግሩፕ  |  ለውስጥ አገልግሎት (ለስብሰባ ዝግጅት)' if am else 'Etel Family Technology and Business Group  |  Internal use: preparation for the meeting',False,GOLD,SZ-0.5,after=8)
    P('እነዚህ ከባንኩ ቢዝነስና ቴክኒክ ቡድን ሊመጡ የሚችሉ ጥያቄዎችና አጭር እውነተኛ መልሶች ናቸው። መልሶቹ ከስርዓታችን ሰነዶችና ከኢንሳ ግኝቶች የተወሰዱ ናቸው። በ[ካሬ ቅንፍ] ውስጥ ያሉትን ከስብሰባው በፊት ይሙሉ ወይም ያረጋግጡ። በዚህ ወረቀት ያልተረጋገጠ ነገር አይናገሩ።' if am else 'These are the questions the bank\'s business and technical teams are likely to ask, with short, honest answers. The answers come from our system documents and the INSA findings. Fill in or confirm everything in [square brackets] before the meeting. Do not promise anything this sheet does not support.',after=8)
    n=0
    for st,sta,qs in SECTIONS:
        P(sta if am else st,True,NAVY,SZ+2,after=4,before=8,keep=True)
        for q,a,aa in qs:
            qa=QAM[q]
            n+=1
            p=P(f'{n}.  '+(qa if am else q),True,NAVY,SZ+0.5,after=1,before=3,keep=True); border_left(p)
            P(aa if am else a,after=6)
    d.save(f'Etel_{key}_Meeting_QA_{lang.upper()}.docx')
for k in BANKS:
    for lang in ('en','am'): build(k,lang)
