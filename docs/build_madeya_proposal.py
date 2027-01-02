# Builds the Etel Madeya proposal for senior government officials (fuel queue management, Hawassa).
# Only features that exist in EtelMadeya/ are described. Anything Etel must supply (pilot numbers, costs, dates)
# is in [square brackets]; no figure is invented.
# Run from this folder:  python3 build_madeya_proposal.py OUT_DIR   (needs python-docx, Pillow)
import os, sys
import build_company_docs as C
import build_ride_v13 as R

VER = '1.0'
META = ['Version %s | %s | Etel Family Technology and Business Group' % (VER, C.DATE),
        'Status: a draft for discussion. Items in [square brackets] must be filled from real pilot data or agreed with the government; nothing here has been invented.']

def build(out):
    b = C.B()
    b.cover('Etel Madeya: Digital Fuel Queue Management', 'A proposal to the Hawassa City Administration and the Sidama Region', META)

    b.h1('1. Summary')
    b.body('Fuel is subsidised by the state, and the government already puts its own staff at fuel stations to protect fair distribution. The weak point is the queue: it is slow, hard to supervise and open to repeat refuelling and disputes. Etel Madeya is a digital queue system, built in Hawassa, that registers every vehicle by plate number, keeps the queue in order, flags repeat refuelling, and gives the government a clear daily report from every station.')
    b.bullet('Built and working: driver, station-controller and admin portals are live.', '•')
    b.bullet('Piloted at several fuel stations with the city\'s technical staff [confirm stations and dates].', '•')
    b.bullet('We ask for formal recognition, a supervised expansion to more stations, and a joint reporting arrangement.', '•')
    b.bullet('The government keeps control: it sets the rules, sees the data and decides where the system runs.', '•')

    b.h1('2. The Problem')
    b.table(['What happens today', 'Who it hurts'], [
        ['Queues are kept by habit, so they are long, tiring and disputed', 'Drivers, station staff, nearby traffic'],
        ['The same vehicle can refuel more than once; hard to notice by eye', 'The public, and the subsidy itself'],
        ['Station staff keep paper or no records; reports are slow to assemble', 'Government supervisors'],
        ['Supply is limited, so fairness matters more than ever', 'Everyone who needs fuel']], [3.6, 2.6])

    b.h1('3. The Solution')
    b.body('Etel Madeya runs on any phone or computer and installs like an app. It has three parts that fit the way stations already work.')
    b.table(['Portal', 'Who uses it', 'What it does'], [
        ['Driver', 'Vehicle owners', 'Check position in the queue by plate number; see station and fuel status; sign in with EtelID; see fuel history'],
        ['Station controller', 'Station staff', 'Register vehicles one by one or by bulk import; serve, move or remove them; record fuel delivered and fuel available; close the day'],
        ['Admin (government view)', 'Supervisors', 'See all stations and queues; daily and trend reports; plate registry with a change log and undo; open or close stations; fuel delivery and litres reports; fuel alerts']], [1.3, 1.3, 3.6])
    b.h2('How it works')
    for n, t in enumerate(['A vehicle arrives; staff enter the plate number and the system gives a queue number.',
              'The driver follows their position on their phone and comes when their turn is near.',
              'Staff serve the vehicle and mark it done; the system records it and flags a vehicle that returns too soon.',
              'At the end of the day the station closes the day and the numbers go straight into the report.'], 1):
        b.bullet(t, '%d.' % n)

    b.h1('4. What the Government Gets')
    for t in ['One view of all participating stations: queues, vehicles served, fuel delivered and fuel available.',
              'Fairness by rule: odd and even plate rules and vehicle-type queues can be set and changed by the administrator.',
              'Evidence for oversight: every action is logged; plate registry changes can be reviewed and undone.',
              'Less staff time on paperwork and less crowding and disputes at stations.',
              'Reports for policy planning: daily and trend reports by station and by vehicle type.',
              'Early warning: fuel alerts when stock is low.']:
        b.bullet(t, '•')

    b.h1('5. Pilot Results')
    b.note('This is the most persuasive page. Fill it only from the real pilot data and from signed confirmation by station staff. Do not estimate.')
    b.table(['Measure', 'Result'], [
        ['Stations in the pilot and dates', '[number, names, from ... to ...]'],
        ['Vehicles registered and served', '[number]'],
        ['Repeat refuelling attempts detected', '[number]'],
        ['Average wait time before and after', '[minutes before / after, how measured]'],
        ['Disputes or complaints recorded', '[number before / after]'],
        ['Time to prepare the daily report', '[before / after]'],
        ['Comments from station staff and drivers', '[short quotes with permission]']], [3.0, 3.2])

    b.h1('6. Safeguards: Security, Privacy and Control')
    for t in ['Roles and permissions: drivers, station controllers and administrators each see only what they need; a station controller sees only their own station.',
              'Security review: the code was reviewed before submission and the issues found were fixed (for example, controllers can no longer act on another station\'s queue, and the public position check no longer leaks other vehicles\' details). [Add INSA certificate status and date.]',
              'Privacy: plate numbers are personal data. We collect only what is needed, use it only for the queue and the report, and follow the government\'s rules on who may see it [agree data rules].',
              'Data ownership: the government decides who sees the data; Etel operates the system and does not sell the data.',
              'Resilience: the system is a standard web app on managed hosting; backup, fallback paper procedure and support contact will be agreed for each station [confirm].']:
        b.bullet(t, '•')

    b.h1('7. Roadmap')
    b.table(['Phase', 'What happens', 'Success looks like'], [
        ['1. Confirm the pilot', 'Review results with the office; agree rules, data access and roles [month 1]', 'Written recognition; agreed rules'],
        ['2. Supervised expansion', 'Add more stations under the office\'s guidance; train station staff [months 2 to 3]', 'Agreed target number of stations running smoothly'],
        ['3. City-wide', 'All fuel stations in Hawassa that the office selects; public awareness through the office [months 4 to 6]', 'Regular joint reports; fewer disputes'],
        ['4. Other cities', 'Offer to other cities of the region if the government wishes [later]', 'A model the government can reuse']], [1.4, 3.1, 1.7])

    b.h1('8. What We Ask of the Government')
    for t in ['Formal recognition of Etel Madeya by the office, in writing.',
              'Permission and a letter to extend to more fuel stations under supervision.',
              'A focal person and a regular joint review meeting.',
              'Agreement on the rules to apply (queue rules, odd and even days, vehicle types) and on who may see which data.',
              'A support letter describing the pilot results, which we also need for funding applications.']:
        b.bullet(t, '•')

    b.h1('9. Cost and Model')
    b.body('We propose a free supervised pilot, then one of the options below. The government chooses.')
    b.table(['Option', 'How it works', 'Price'], [
        ['A. Government licence', 'The government pays a licence for the stations it selects', '[to be agreed]'],
        ['B. Station subscription', 'Each station pays a small monthly fee', '[to be agreed]'],
        ['C. Support only', 'Free to stations and the government; Etel earns from support and training', '[to be agreed]']], [1.6, 3.2, 1.4])
    b.note('No price is stated, because it has not been agreed. Decide your preferred option before the meeting.')

    b.h1('10. Risks and How We Handle Them')
    b.table(['Risk', 'Response'], [
        ['Station staff do not adopt it', 'Short training; start with willing stations; a focal person from the office'],
        ['Power or internet outage at a station', 'Paper fallback procedure; sync when back online [confirm]'],
        ['Drivers without smartphones', 'Station staff register and call out numbers; driver check is optional'],
        ['Data misuse', 'Roles, logs, agreed data rules, no data sale'],
        ['Rules change', 'Queue rules are settings the administrator can change, not code']], [2.4, 3.8])

    b.h1('11. Next Steps')
    for n, t in enumerate(['Present the pilot results and a live demo to the office.',
              'Agree the rules, data access and the number of stations for the next phase.',
              'Receive the written recognition and support letter.',
              'Start the supervised expansion.'], 1):
        b.bullet(t, '%d.' % n)
    b.par('', after=4)
    b.par('Contact: Dagmawi Dikasso Aydiko | 0924445206 / 0966734664 | Dagmawidikasso16@gmail.com', 10)
    R.VERSION = VER
    R.letterhead(b.doc, 'Madeya_Proposal', 'Etel Madeya Proposal')
    b.doc.save(out)

if __name__ == '__main__':
    d = sys.argv[1] if len(sys.argv) > 1 else '/tmp/madeya_proposal'
    os.makedirs(d, exist_ok=True)
    build(os.path.join(d, 'Etel_Madeya_Government_Proposal.docx'))
