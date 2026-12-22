// Safety content. Every line needs a source that was actually opened and read.
// Set `review` when a source disagrees with, or doesn't fully support, where a line sits.
const NEWBORN = 'https://www.healthychildren.org/English/tips-tools/symptom-checker/Pages/symptomviewer.aspx?symptom=Newborn+Illness+-+How+to+Recognize'
const FEVER = 'https://www.healthychildren.org/English/health-issues/conditions/fever/Pages/Fever-and-Your-Baby.aspx'
const JAUNDICE = 'https://www.healthychildren.org/English/ages-stages/baby/Pages/Jaundice.aspx'
const FEEDING = 'https://www.healthychildren.org/English/tips-tools/symptom-checker/Pages/symptomviewer.aspx?symptom=Breast-Feeding+Questions'
const CDC_MOM = 'https://www.cdc.gov/hearher/maternal-warning-signs/index.html'
const CDC_CRISIS = 'https://www.cdc.gov/reproductive-health/depression/index.html'
// Not AAP, CDC or ACOG, but the only source found that splits 911 from "call your provider" for mom.
const AWHONN = 'https://awhonn.org/wp-content/uploads/2020/02/pbwssylhandoutenglish.pdf'

export const CHECKED = '2026-12-22'

export type Sign = { sign: string; detail?: string; sources: string[]; review?: string }
export type Person = { who: 'Baby' | 'Mom'; doctor: string; call911: Sign[]; callDoctor: Sign[] }

export const PEOPLE: Person[] = [
  {
    who: 'Baby',
    doctor: 'the pediatrician',
    call911: [
      { sign: 'Trouble breathing', detail: 'Including grunting or moaning with each breath', sources: [NEWBORN] },
      { sign: 'Blue or gray lips, tongue or face', sources: [NEWBORN] },
      { sign: "Can't be woken up", sources: [NEWBORN] },
    ],
    callDoctor: [
      {
        sign: 'Rectal temperature of 100.4°F (38°C) or higher',
        detail: "Under 3 months old, even if baby seems well. Don't give fever medicine before baby is seen.",
        sources: [FEVER, NEWBORN],
      },
      { sign: 'Pale, blue or gray arms or legs', sources: [NEWBORN] },
      { sign: 'Hard to wake, or has to be woken for feeds', sources: [NEWBORN, JAUNDICE] },
      {
        sign: "Feeding poorly, or can't finish feeds",
        detail: "If baby's suck is weak or stops quickly, go to the emergency room.",
        sources: [NEWBORN],
        review: 'AAP lists a weak suck as "go to the ER now", a level this page does not have, so it is in the detail line.',
      },
      {
        sign: 'Far fewer wet diapers',
        detail: 'Call now if there is no wet diaper for more than 8 hours. After day 5, call within 24 hours if there are fewer than 6 a day.',
        sources: [FEEDING],
        review: 'AAP uses two levels here: possible dehydration is "call now", under 6 a day is "within 24 hours". On days 2 to 4, 8 hours without urine is also listed as "within 24 hours".',
      },
      { sign: 'Skin turning more yellow', detail: 'Or yellow on the belly, arms or legs', sources: [JAUNDICE] },
    ],
  },
  {
    who: 'Mom',
    doctor: 'her doctor',
    call911: [
      { sign: 'Chest pain', sources: [AWHONN, CDC_MOM] },
      { sign: 'Trouble breathing', sources: [AWHONN, CDC_MOM] },
      { sign: 'Seizure', sources: [AWHONN] },
      {
        sign: 'Thoughts of harming herself or the baby',
        detail: 'She can also call or text 988, the Suicide and Crisis Lifeline, any time. Stay with her.',
        sources: [AWHONN, CDC_CRISIS],
      },
    ],
    callDoctor: [
      { sign: 'Heavy bleeding', detail: 'Soaking a pad in an hour, or passing a clot the size of an egg or bigger', sources: [AWHONN, CDC_MOM] },
      { sign: 'Severe headache', detail: "The worst she's had, or one that medicine doesn't help", sources: [AWHONN, CDC_MOM] },
      {
        sign: 'Vision changes',
        detail: "Blurry or double vision, or she can't focus",
        sources: [CDC_MOM, AWHONN],
        review: 'AWHONN lists vision changes together with a bad headache. CDC lists them on their own as "seek care immediately".',
      },
      { sign: 'Fever of 100.4°F (38°C) or higher', sources: [AWHONN, CDC_MOM] },
    ],
  },
]
