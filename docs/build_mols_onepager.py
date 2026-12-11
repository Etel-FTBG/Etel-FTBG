# Builds a one-page visit sheet for the Ministry of Labor and Skills (MoLS): short request letter, questions to ask, papers to bring.
# Run from this folder:  python3 build_mols_onepager.py OUT_DIR   (needs python-docx and Pillow)
import os, sys
import build_company_docs as C
import build_ride_v13 as R

VER = '1.0'

def build(out):
    b = C.B()
    b.h1('Request for Start-up Support: Ministry of Labor and Skills')
    for ln in ['Date: [date]', 'To: The Ministry of Labor and Skills [confirm directorate for start-up support]', 'From: [company legal name], Hawassa']:
        b.par(ln, after=2)
    b.par('', after=2)
    b.body('Dear Sir or Madam, we are an Ethiopian start-up that has built Etel Delivery and Ride, a platform for parcel delivery and ride-hailing with Amharic and English apps. We are applying to the Development Bank of Ethiopia for Innovative Start-up Financing. We do not yet hold an intellectual property certificate. We request the Ministry\'s training and capacity-building support (business model, pitching and entrepreneurial training) and a letter confirming this support for our application.')
    b.par('[Name], [title]  |  [Phone] | [Email]    Signature and stamp: ______________', after=6)
    b.h2('Ask at the office')
    for t in ['What letter or certificate can MoLS give to confirm start-up support, and what is it called?',
              'Which programme and which directorate handle start-ups, and who is the contact person?',
              'What are the steps, the cost, and how many days does it take?',
              'Does the letter state the training dates, and can it be addressed to the Development Bank of Ethiopia?',
              'Does MoLS also help with the Start-up Label Certificate or the IP registration, or who does?']:
        b.bullet(t, '•')
    b.h2('Bring')
    for t in ['Business licence and TIN [copies]', 'Founders\' ID copies', 'Two-page description of Etel Delivery and Ride (use the Business Plan summary)', 'A phone with the live app or screenshots to show', 'This letter, signed and stamped, in two copies']:
        b.bullet(t, '•')
    b.h2('Write down after the visit')
    b.table(['Item', 'Answer'], [['Name of the letter or certificate', ''], ['Office and contact person', ''], ['Cost and days', ''], ['Next step and date', '']], [2.6, 3.6])
    R.VERSION = VER
    R.letterhead(b.doc, 'MoLS_Visit_Sheet_Etel', 'MoLS Visit Sheet')
    b.doc.save(out)

if __name__ == '__main__':
    d = sys.argv[1] if len(sys.argv) > 1 else '/tmp/mols_out'
    os.makedirs(d, exist_ok=True)
    build(os.path.join(d, 'MoLS_Visit_Sheet_Etel_Delivery_Ride.docx'))
