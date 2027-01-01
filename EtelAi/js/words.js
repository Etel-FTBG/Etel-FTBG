/* ETEL AI - the words on screen, English and Amharic.
   The Amharic lines are a DRAFT until a native speaker checks them. */
(function () {
  'use strict';
  var AM = {
    'Ready to help': 'ለመርዳት ዝግጁ', 'Thinking': 'እያሰብኩ ነው', 'No signal': 'ኔትወርክ የለም', 'Listening': 'እየሰማሁ ነው',
    'History': 'የቀድሞ ውይይቶች', 'Menu': 'ማውጫ', 'Close': 'ዝጋ', 'Back': 'ተመለስ', 'Send': 'ላክ', 'Cancel': 'ሰርዝ', 'Talk': 'ተናገር',
    'Selam': 'ሰላም', 'What do you need?': 'ምን ይፈልጋሉ?',
    'Book a ride': 'ጉዞ ይጠይቁ', 'See the price first': 'መጀመሪያ ዋጋውን ይመልከቱ',
    'Order food': 'ምግብ ይዘዙ', 'Shops near you': 'በአቅራቢያዎ ያሉ ሱቆች',
    'Fuel queue': 'የነዳጅ ወረፋ', 'Open Etel-Madeya': 'Etel-Madeya ይክፈቱ',
    'Shop': 'ገበያ', 'Open EtelGebeya': 'EtelGebeya ይክፈቱ',
    'My wallet': 'የኔ ዋሌት', 'Open ETEL Pay': 'ETEL Pay ይክፈቱ',
    'Get help': 'እገዛ ያግኙ', 'Talk to a person': 'ሰው ያነጋግሩ',
    'How much is a ride to ': 'የጉዞ ዋጋ ወደ ', 'Find food near me: ': 'በአቅራቢያዬ ምግብ ፈልግ፦ ',
    'Find a pharmacy item': 'የመድኃኒት ቤት ዕቃ ፈልግ', 'How much is a ride?': 'ጉዞ ስንት ነው?',
    'Ask or tell me what you need': 'ጥያቄዎን ይጻፉ',
    'ETEL AI can be wrong. Check before you act.': 'ETEL AI ሊሳሳት ይችላል። ከማድረግዎ በፊት ያረጋግጡ።',
    'One helper for all of Etel': 'ለሁሉም Etel አንድ ረዳት', 'Say it in English or Amharic.': 'በእንግሊዝኛ ወይም በአማርኛ ይናገሩ።',
    'Get a ride': 'ጉዞ ያግኙ', 'See the price in the chat': 'ዋጋውን በውይይቱ ውስጥ ይመልከቱ',
    'Order food and more': 'ምግብ እና ሌሎችም ይዘዙ', 'Find it and see the price': 'ፈልገው ዋጋውን ይመልከቱ',
    'Know your fuel turn': 'የነዳጅ ተራዎን ይወቁ', 'Find products': 'ዕቃዎችን ይፈልጉ',
    'You can delete your chats any time.': 'ውይይቶችዎን በማንኛውም ጊዜ መሰረዝ ይችላሉ።',
    'Continue with EtelID': 'በ EtelID ይቀጥሉ', 'Ask a question first': 'መጀመሪያ ጥያቄ ይጠይቁ',
    'New chat': 'አዲስ ውይይት', 'Today': 'ዛሬ', 'Before': 'ከዚህ በፊት', 'Earlier messages': 'የቆዩ መልዕክቶች',
    'No chats yet': 'እስካሁን ውይይት የለም', 'Loading': 'በመጫን ላይ', 'Delete this chat': 'ይህን ውይይት ሰርዝ',
    'Delete this chat? This cannot be undone.': 'ይህን ውይይት ይሰርዙ? መመለስ አይቻልም።', 'Delete': 'ሰርዝ',
    'Sign in to keep your chats.': 'ውይይቶችዎን ለማስቀመጥ ይግቡ።',
    'Light': 'ብሩህ', 'Dark': 'ጨለማ', 'Sign in': 'ግባ', 'Sign out': 'ውጣ', 'Sign out everywhere': 'ከሁሉም ቦታ ውጣ', 'Admin': 'አስተዳዳሪ',
    'Your account': 'መለያዎ', 'Open an app': 'መተግበሪያ ይክፈቱ',
    'Try again': 'እንደገና ይሞክሩ', 'There is no signal. Check your internet.': 'ኔትወርክ የለም። ኢንተርኔትዎን ያረጋግጡ።',
    'Something went wrong. Please try again.': 'ችግር ተፈጥሯል። እንደገና ይሞክሩ።',
    'Location is off. A ride price needs your location. Turn it on in your phone or browser settings.': 'የቦታ መረጃ ጠፍቷል። የጉዞ ዋጋ ቦታዎን ይፈልጋል። በስልክዎ ወይም በአሳሹ ቅንብር ያብሩት።',
    'Your phone\'s own service turns your voice into words. Check the words, then press Send.': 'የስልክዎ አገልግሎት ድምፅዎን ወደ ጽሑፍ ይቀይራል። ቃላቱን ያረጋግጡ፣ ከዚያ ላክን ይጫኑ።',
    'Say something': 'ይናገሩ', 'I could not hear you. Try again.': 'አልሰማሁዎትም። እንደገና ይሞክሩ።',
    'The microphone is blocked. Allow it in your browser settings.': 'ማይክሮፎኑ ተዘግቷል። በአሳሹ ቅንብር ይፍቀዱ።',
    'Your message is too long.': 'መልዕክትዎ በጣም ረጅም ነው።',
    'You are not signed in': 'አልገቡም',
    'AI service and keys': 'የAI አገልግሎት እና ቁልፎች', 'More Admin tools come later.': 'ተጨማሪ የአስተዳደር መሣሪያዎች በኋላ ይመጣሉ።',
    'This is for admins only.': 'ይህ ለአስተዳዳሪዎች ብቻ ነው።', 'On': 'በርቷል', 'Off': 'ጠፍቷል', 'Turn on': 'አብራ', 'Turn off': 'አጥፋ',
    'No key yet': 'እስካሁን ቁልፍ የለም', 'Test': 'ሞክር', 'Remove': 'አስወግድ', 'Remove this key?': 'ይህን ቁልፍ ያስወግዱ?',
    'Add a key': 'ቁልፍ ጨምር', 'Name for this key': 'የቁልፉ ስም', 'Key': 'ቁልፍ', 'Model': 'ሞዴል', 'Address (only if needed)': 'አድራሻ (ካስፈለገ ብቻ)',
    'Save': 'አስቀምጥ', 'Works': 'ይሠራል', 'Does not work': 'አይሠራም', 'Resting after an error': 'ከስህተት በኋላ እያረፈ', 'Back to ETEL AI': 'ወደ ETEL AI ተመለስ', 'Your questions for today are used.': 'የዛሬ ጥያቄዎችዎ አልቀዋል።'
  };
  var am = false;
  try { am = localStorage.getItem('etel_lang') === 'am'; } catch (e) { /* English */ }
  document.documentElement.lang = am ? 'am' : 'en';
  window.isAm = am;
  window.t = function (s) { return (am && AM[s]) || s; };
})();
