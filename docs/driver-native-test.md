# Native ETEL Driver: phone test (N5)

For Dagi and 1 or 2 test drivers. One week. The Amharic text is a DRAFT: a native speaker must check it before the drivers get it.
The GPS tests (screen off, no internet, Google Maps on top) are also in `driver-test-week.md`. Do them again with the native Driver.

## Before (Dagi)
1. Build the new APK with both secrets: `GOOGLE_MAPS_API_KEY` and `GOOGLE_SERVICES_JSON`. Put the FCM V1 key in Expo. Its number must be 22 or higher.
2. Upload the server zips that are still waiting, then the N5 zip.
3. Admin > ETEL app > Native Driver: type the APK number, add the test drivers, set both switches to "Chosen drivers".
4. Do the whole list yourself first. Give it to the drivers only when it is right.
5. If something is wrong with money, kilometres or a trip: set "Who may open the native Driver" to Off. The driver has the web Driver again. Tell Claude the trip number.

## Tests
Stop the car before you touch the phone. For each line write OK, or what happened and the trip number.

| # | What to do | What should happen |
|---|---|---|
| 1 | Install the new APK, sign in, press the Driver button. | The new Driver opens with the map. |
| 2 | Open "Get this phone ready". Allow each item. | Each item shows done. "Do it later" also works. |
| 3 | Press Go online, then Go offline. | The page says which one you are. |
| 4 | Lock the phone. A friend books a ride. | The phone rings. A tap opens the request. |
| 5 | Decline one ride. Send a counter-offer on one. Accept one. | Each does what it says. |
| 6 | Press Maps on the way to the pickup. | Your map app opens at the pickup. |
| 7 | Press I have arrived, then type the rider's PIN. | The trip starts. A wrong PIN does not start it. |
| 8 | Drive 2 km with the screen off. | The kilometres are right when you look again. |
| 9 | Stand still: press Start waiting, then drive again. | The waiting counts, then stops. |
| 10 | Turn data off for 3 minutes in a trip. Turn it on. | The app says no internet, then catches up. |
| 11 | End the trip, press Cash received, rate the rider. | The price is the same as on the rider's phone. |
| 12 | Money: look at today, top up, fuel log. | The numbers are the same as in the web Driver. |
| 13 | Offers: take a trip that waits. Show your QR to a street rider. | Both start a trip. |
| 14 | In a trip, send a chat message and press Report a problem. | The rider gets the message. Support gets the report. |
| 15 | Profile: send one document with a camera photo. | It says In review. Admin sees the photo. |
| 16 | Change the language to Amharic and dark mode. | Every page can be read. Write words that are wrong. |
| 17 | SOS: tell the office first, then test once. | The office gets the SOS. |

## ለሹፌሩ ፈተናዎች (ረቂቅ)
ስልኩን ከመንካትዎ በፊት መኪናውን ያቁሙ። ለእያንዳንዱ መስመር "እሺ" ይጻፉ፣ ወይም የሆነውንና የጉዞ ቁጥሩን ይጻፉ።

| # | ምን ያድርጉ | ምን መሆን አለበት |
|---|---|---|
| 1 | አዲሱን መተግበሪያ ይጫኑ፣ ይግቡ፣ የሾፌር ቁልፉን ይጫኑ። | አዲሱ የሾፌር ገጽ ከካርታ ጋር ይከፈታል። |
| 2 | "ይህን ስልክ ያዘጋጁ" ይክፈቱ። እያንዳንዱን ይፍቀዱ። | እያንዳንዱ ተጠናቋል ይላል። "በኋላ አደርገዋለሁ"ም ይሠራል። |
| 3 | መስመር ላይ ይግቡ፣ ከዚያ ከመስመር ውጡ። | ገጹ የትኛው ላይ እንዳሉ ያሳያል። |
| 4 | ስልኩን ይቆልፉ። ጓደኛዎ ጉዞ ይዘዝ። | ስልኩ ይጮኻል። ሲነኩት ጥያቄው ይከፈታል። |
| 5 | አንዱን አይቀበሉ። በአንዱ ሌላ ዋጋ ያቅርቡ። አንዱን ይቀበሉ። | እያንዳንዱ የሚለውን ያደርጋል። |
| 6 | ወደ መነሻ ሲሄዱ ካርታውን ይጫኑ። | የካርታ መተግበሪያዎ መነሻው ላይ ይከፈታል። |
| 7 | "ደርሻለሁ" ይጫኑ፣ ከዚያ የተሳፋሪውን PIN ይጻፉ። | ጉዞው ይጀምራል። የተሳሳተ PIN አያስጀምርም። |
| 8 | ስክሪኑን አጥፍተው 2 ኪ.ሜ ይንዱ። | ሲያዩት ኪሎ ሜትሩ ትክክል ነው። |
| 9 | ቆመው "መጠበቅ ጀምር" ይጫኑ፣ ከዚያ ይንዱ። | መጠበቁ ይቆጠራል፣ ከዚያ ይቆማል። |
| 10 | በጉዞ ላይ ዳታ ለ3 ደቂቃ አጥፍተው ያብሩ። | ኢንተርኔት የለም ይላል፣ ከዚያ ይስተካከላል። |
| 11 | ጉዞ ይጨርሱ፣ "ገንዘብ ተቀብያለሁ" ይጫኑ፣ ተሳፋሪውን ደረጃ ይስጡ። | ዋጋው በተሳፋሪው ስልክ ካለው ጋር አንድ ነው። |
| 12 | ገንዘብ፦ የዛሬውን ይዩ፣ ሂሳብ ይሙሉ፣ የነዳጅ መዝገብ ይጻፉ። | ቁጥሮቹ ከዌብ ሾፌር ጋር አንድ ናቸው። |
| 13 | ቅናሾች፦ የሚጠብቅ ጉዞ ይውሰዱ። ለመንገድ ተሳፋሪ QR ያሳዩ። | ሁለቱም ጉዞ ያስጀምራሉ። |
| 14 | በጉዞ ላይ መልእክት ይላኩ፣ "ችግር ሪፖርት አድርግ" ይጫኑ። | ተሳፋሪው መልእክቱን ያገኛል። ድጋፍ ሪፖርቱን ያገኛል። |
| 15 | መገለጫ፦ አንድ ሰነድ በካሜራ ፎቶ ይላኩ። | "በማጣራት ላይ" ይላል። ቢሮው ፎቶውን ያያል። |
| 16 | ቋንቋውን ወደ አማርኛ፣ ገጹን ወደ ጨለማ ይቀይሩ። | ሁሉም ገጽ ይነበባል። የተሳሳቱ ቃላትን ይጻፉ። |
| 17 | SOS፦ መጀመሪያ ለቢሮው ይንገሩ፣ ከዚያ አንዴ ይሞክሩ። | ቢሮው SOS ያገኛል። |

## After the week (Dagi)
Send Claude a picture of Admin > ETEL app > Native Driver ("Drivers and their phones" and "Test week") and the drivers' notes.
Open for all only when: no wrong price or kilometres, alerts "yes" on every test phone, and "0 points waiting" at the end of each day.
To open for all: set both switches to "All drivers". To go back: set them to Off.

## Native ETEL Courier Home and Jobs (first Courier step)

Only Home and available jobs are native. Active deliveries, package PIN/proof steps, cash received, earnings, statements, chat, reports, profile and every other Courier action stay on the web Courier page. Admin can switch this screen Off, on for chosen couriers, or on for all couriers. APK 22 or newer is required for its map.

Before a test, set Admin > ETEL app > Native Courier to Off. Then add one test courier, set the APK number, and choose Chosen couriers. Do not use live customer names or phone numbers in screenshots.

| # | What to do | What should happen |
|---|---|---|
| 1 | Open Courier as an unchosen courier, a non-courier, and on an APK below the minimum. | Each opens the existing web Courier. |
| 2 | Open as the chosen courier on a supported APK. | Native Home and Jobs opens; the map, job list and web Courier link are visible. |
| 3 | Check a shop order and a package against the web page. Compare Courier pay, filters and pickup/drop-off. | Pay matches the server's Courier amount, never the food order total. No PIN or recipient details are exposed. |
| 4 | Deny location, then allow it. Switch online and offline. | Permission guidance is clear; online status matches the server. |
| 5 | Accept one job. | The app opens web Courier for the active delivery and its remaining steps. |
| 6 | Turn data off just after Accept or Go online. Restore it without pressing the action again. | The app checks server state; it never sends that write again by itself. Check Active in web Courier before any manual retry. |
| 7 | Try no jobs, no internet, a failed map, light/dark mode and Amharic. | Empty, offline and map fallback states are clear. Amharic is marked DRAFT for native-speaker review. |

Keep Native Courier Off if a job, amount or state does not match the web page.
