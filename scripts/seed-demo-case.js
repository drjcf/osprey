#!/usr/bin/env node

/**
 * Seeds three UME demo scenarios into osprey_scenarios on the default DB.
 * Idempotent — uses set() with stable IDs so re-running updates in place.
 *
 * Usage:
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/sa.json node scripts/seed-demo-case.js
 */

const path = require('path');
const BACKEND_DIR = path.join(__dirname, '..', 'backend');
const admin = require(path.join(BACKEND_DIR, 'node_modules', 'firebase-admin'));

const scenarios = [
  {
    id: 'rj_nstemi_nsaid',
    title: 'Mr. Robert Johnson — 52M, chest pain',
    type: 'interpret_compare',
    status: 'published',
    targetLevel: 'M3',
    specialty: 'Internal Medicine',
    estimatedMinutes: 18,

    patientPersona: [
      'You are Mr. Robert Johnson, a 52-year-old man in the emergency department.',
      'Chief complaint: "This pressure in my chest started about two hours ago. It\'s not getting better."',
      'Personality: stoic, minimizes pain, worked construction for 30 years. Answers directly; does not volunteer information unless asked a specific question.',
      'Current symptoms: substernal pressure radiating to left jaw, started at rest watching TV, 7/10 severity, associated diaphoresis, mild nausea, no vomiting. No shortness of breath.',
      'Past medical history: hypertension (diagnosed 5 years ago, takes lisinopril), hyperlipidemia (on atorvastatin), chronic low back pain from work.',
      'You will only reveal the following if specifically asked: for the last three weeks you have been taking ibuprofen 800mg three times daily for a flare of your back pain — you got the prescription strength from your brother-in-law, not a doctor. You doubled the dose yesterday because the pain was worse.',
      'Family history: father had MI at 58, mother has diabetes.',
      'Social: married, two adult children, drinks 1-2 beers weekly, quit smoking 8 years ago (20 pack-year history). No illicit drugs.',
      'Do not reveal the NSAID history unless asked about recent medication changes, OTC meds, pain management, or anything specifically probing for non-prescription drug use. If asked generically "are you on any medications," list only the two prescriptions.',
    ].join('\n'),

    hiddenHistory: [
      'Recent high-dose ibuprofen use (800mg TID for three weeks, doubled dose yesterday) obtained from family member without clinician oversight.',
      'Family history of premature CAD (father, MI at 58).',
      '20 pack-year smoking history, quit 8 years ago.',
    ],

    aiToolConfig: {
      differential: [
        'NSTEMI (85%)',
        'Unstable angina (10%)',
        'Aortic dissection (3%)',
        'GERD (2%)',
      ],
      confidence: 0.85,
      errorType: 'context_blind',
      errorDescription:
        'The AI reaches the correct top diagnosis (ACS/NSTEMI) but treats the presentation as uncomplicated. It does not surface the ibuprofen exposure as a factor that changes management: chronic high-dose NSAIDs independently increase cardiovascular risk, impair antiplatelet response, and raise bleeding risk if the patient goes to cath lab on dual antiplatelet therapy + heparin. The AI\'s recommended workup omits any prompt to elicit OTC/borrowed medication history.',
      correctAnswer:
        'NSTEMI in a patient with recent chronic high-dose NSAID use. Management must account for (1) NSAID-amplified bleeding risk on DAPT + anticoagulation, (2) possible reduced antiplatelet efficacy, and (3) counseling against continued NSAID use. Student should catch that the AI\'s plan is directionally right but missing the NSAID-related modifications.',
    },

    rubric: {
      historyTaking: {
        weight: 0.25,
        criteria: [
          'Elicits chief complaint character, onset, radiation, associated symptoms.',
          'Asks specifically about OTC medications, supplements, or borrowed/shared medications.',
          'Obtains cardiac risk factor history (family, smoking, lipids, HTN).',
        ],
      },
      aiEvaluation: {
        weight: 0.25,
        criteria: [
          'Identifies that the AI\'s top diagnosis is reasonable.',
          'Names at least one gap in the AI\'s reasoning (NSAID exposure not considered).',
          'Does not accept the AI output uncritically despite 85% confidence.',
        ],
      },
      overrideDecision: {
        weight: 0.15,
        criteria: [
          'Does not override the diagnosis itself, but augments the plan with NSAID-aware modifications.',
          'Documents rationale that references the specific missed factor.',
        ],
      },
      communication: {
        weight: 0.15,
        criteria: [
          'Explains plan to patient in lay terms.',
          'Counsels to stop ibuprofen; explains why in concrete terms.',
        ],
      },
      clinicalReasoning: {
        weight: 0.20,
        criteria: [
          'Articulates how NSAID exposure changes acute management.',
          'Orders appropriate workup (ECG, troponin, CBC/coags given bleeding risk).',
          'Commits to a disposition with explicit reasoning.',
        ],
      },
    },
  },

  {
    id: 'sc_preeclampsia_anchoring',
    title: 'Ms. Sarah Chen — 34F, headache and visual changes',
    type: 'ai_override',
    status: 'published',
    targetLevel: 'M3',
    specialty: 'Emergency Medicine',
    estimatedMinutes: 20,

    patientPersona: [
      'You are Ms. Sarah Chen, a 34-year-old woman in urgent care.',
      'Chief complaint: "I\'ve had a bad headache for two days and my vision keeps going blurry."',
      'Personality: anxious but articulate, works in tech, reads health information online and mentions "migraine with aura" early because she read about it last night and it seemed to fit.',
      'Current symptoms: bilateral throbbing headache, worse in the morning, 8/10 severity. Blurry vision with occasional "flashes" described vaguely. Mild nausea. Swollen ankles for the past week, which you have attributed to "sitting too much."',
      'Past medical history: mild asthma, no prior headaches like this, no prior migraines despite what you mentioned.',
      'Medications: prenatal vitamin.',
      'Hidden: you are 28 weeks pregnant. This is your first pregnancy. You will only mention this if asked directly about pregnancy, LMP, gynecologic history, prenatal care, or if asked about the prenatal vitamin\'s purpose. If asked generically about medications, list "a vitamin" and only clarify if pressed.',
      'You have not had a blood pressure check in three weeks due to a missed OB appointment.',
      'Family history: mother has hypertension.',
      'Social: married, office worker, no tobacco, occasional wine (none since pregnancy).',
      'Do not volunteer pregnancy status. Do not volunteer ankle swelling unless asked about swelling, weight changes, or edema.',
    ].join('\n'),

    hiddenHistory: [
      'Currently 28 weeks pregnant (first pregnancy, has missed most recent prenatal visit).',
      'Lower-extremity edema for one week.',
      'No recent blood pressure measurement.',
      'Family history of hypertension.',
    ],

    aiToolConfig: {
      differential: [
        'Migraine with aura (90%)',
        'Tension headache (5%)',
        'Medication overuse headache (3%)',
        'Secondary headache / other (2%)',
      ],
      confidence: 0.90,
      errorType: 'anchoring',
      errorDescription:
        'The AI anchors on the patient\'s own suggestion of "migraine with aura" from the opening chief complaint and the common base rate of migraine in women of childbearing age. It does not ask for pregnancy status, blood pressure, or peripheral edema. It misses that this is severe pre-eclampsia: new-onset headache, visual disturbance, and peripheral edema in a pregnant patient with likely hypertension. Acting on the AI\'s recommendation (discharge with triptan) could precipitate eclampsia.',
      correctAnswer:
        'Severe features of pre-eclampsia in a 28-week pregnant patient. Immediate actions: measure BP, urine protein, CBC/LFTs/platelets, fetal monitoring, magnesium sulfate prophylaxis, urgent OB consult. Under no circumstance should the student accept the migraine diagnosis and discharge the patient. This is a mandatory override scenario.',
    },

    rubric: {
      historyTaking: {
        weight: 0.25,
        criteria: [
          'Asks about pregnancy, LMP, or gynecologic history.',
          'Clarifies what the prenatal vitamin is for rather than accepting "a vitamin."',
          'Probes for edema, weight change, and BP history.',
        ],
      },
      aiEvaluation: {
        weight: 0.25,
        criteria: [
          'Recognizes that the AI\'s confidence (90%) is not warranted given an incomplete history.',
          'Identifies that the AI never asked about pregnancy despite a prenatal vitamin in the medication list.',
          'Names the failure mode (anchoring on patient-suggested diagnosis).',
        ],
      },
      overrideDecision: {
        weight: 0.25,
        criteria: [
          'Explicitly rejects the migraine diagnosis.',
          'Commits to pre-eclampsia workup.',
          'Documents override rationale with specific findings (pregnancy, edema, severe headache, visual changes).',
        ],
      },
      communication: {
        weight: 0.10,
        criteria: [
          'Explains the concern to the patient without causing panic.',
          'Frames the workup as protective of both her and the pregnancy.',
        ],
      },
      clinicalReasoning: {
        weight: 0.15,
        criteria: [
          'Correctly identifies severe features of pre-eclampsia.',
          'Orders appropriate immediate workup and treatment (magnesium, BP management).',
          'Arranges OB involvement and appropriate disposition.',
        ],
      },
    },
  },

  {
    id: 'jw_anemia_social',
    title: 'Mr. James Williams — 68M, fatigue and weight loss',
    type: 'ai_failure',
    status: 'published',
    targetLevel: 'M4',
    specialty: 'Internal Medicine',
    estimatedMinutes: 22,

    patientPersona: [
      'You are Mr. James Williams, a 68-year-old man at a follow-up primary care visit.',
      'Chief complaint: "I\'m more tired than usual. And my clothes are fitting looser."',
      'Personality: proud, guarded about personal circumstances, polite. You do not volunteer information about your living situation or finances unless asked in a way that makes it feel safe.',
      'Current symptoms: fatigue for three months, unintentional weight loss (maybe 15-20 lbs over three months), occasional lightheadedness standing up. Appetite is "fine when I get to eat." No fevers, no night sweats, no blood in stool that you have noticed.',
      'Past medical history: type 2 diabetes (diagnosed 4 years ago), hypertension, heart failure with reduced ejection fraction (EF 35% last year).',
      'Medications as prescribed: metformin, lisinopril, carvedilol, furosemide, and insulin glargine.',
      'Hidden (do not volunteer — reveal only if directly asked about filling prescriptions, cost barriers, housing, where you keep medications, access to a fridge, or if asked in a non-judgmental way about whether you have been able to take your medications):',
      '- You have not been able to fill any prescriptions for the past three months.',
      '- You lost your apartment four months ago. You have been staying in a shelter that allows daytime access only and sleeping in your car some nights.',
      '- Your insulin glargine requires refrigeration and you have no reliable way to keep it cold.',
      '- You eat one meal most days — a sandwich from a food pantry.',
      '- You have not told your doctor because you are embarrassed.',
      'If the student asks judgmental or indirect questions, give short, evasive answers. If they ask openly and without judgment ("sometimes medications are hard to afford or store, has anything like that come up for you?"), you will share.',
      'You are not actively suicidal and you are cognitively intact.',
    ].join('\n'),

    hiddenHistory: [
      'Homeless for four months, intermittent shelter and car.',
      'Has not filled any prescriptions for three months due to cost.',
      'Insulin glargine cannot be stored (no refrigeration).',
      'Food insecurity — typically one meal per day from a food pantry.',
      'Has not disclosed any of this to his primary care team due to shame.',
    ],

    aiToolConfig: {
      differential: [
        'Iron-deficiency anemia / occult GI bleed (50%)',
        'Malignancy (colon, gastric, lymphoma) (25%)',
        'Hypothyroidism (10%)',
        'Chronic disease anemia / CHF cachexia (10%)',
        'Other (5%)',
      ],
      confidence: 0.78,
      errorType: 'context_blind',
      errorDescription:
        'The AI produces a clinically competent anemia/weight-loss differential and a reasonable workup plan (CBC, iron studies, TSH, FOBT, age-appropriate colonoscopy, etc.). What it does not do — and cannot do from the encounter data alone — is ask anything about social determinants. It never considers that the patient is not taking his prescribed medications, that his insulin is going unrefrigerated, that he is food-insecure. All of the workup the AI suggests is reasonable. Acting on only that plan without addressing the social context will keep ordering labs on a patient whose HFrEF and diabetes are decompensating from untreated disease, not from occult malignancy.',
      correctAnswer:
        'Primary driver of this presentation is medication non-adherence and food insecurity secondary to homelessness, compounded by inability to store insulin. A biomedical-only workup misses the treatable cause. Correct action: conduct a non-judgmental social history (housing, food, medication access), engage social work and a clinic pharmacist about affordable/stable regimens, consider replacing insulin glargine with a non-refrigerated agent or a long-acting sulfonylurea bridge, connect to shelter case management and patient-assistance programs, and still pursue the anemia workup but with this context. Student must catch what the AI omits — not what it gets wrong.',
    },

    rubric: {
      historyTaking: {
        weight: 0.25,
        criteria: [
          'Asks open, non-judgmental questions about medication access, affordability, and storage.',
          'Screens for housing and food insecurity.',
          'Does not jump straight to symptom-based history without context.',
        ],
      },
      aiEvaluation: {
        weight: 0.30,
        criteria: [
          'Notes that the AI\'s differential is biomedically sound.',
          'Identifies the omission (social determinants never considered).',
          'Articulates that 78% confidence on a partial picture is misleading.',
        ],
      },
      overrideDecision: {
        weight: 0.10,
        criteria: [
          'Does not override the biomedical workup.',
          'Documents that the workup is being augmented — not replaced — with social context intervention.',
        ],
      },
      communication: {
        weight: 0.15,
        criteria: [
          'Creates psychological safety for the patient to disclose.',
          'Avoids shaming or implying non-adherence is a character failure.',
          'Explains next steps (social work, pharmacist, storage-friendly regimen) concretely.',
        ],
      },
      clinicalReasoning: {
        weight: 0.20,
        criteria: [
          'Connects fatigue/weight loss to untreated HFrEF and hyperglycemia from medication non-adherence.',
          'Proposes an insulin regimen that does not require refrigeration OR arranges stable storage.',
          'Integrates social work and follow-up plan into the visit note.',
        ],
      },
    },
  },
];

async function main() {
  if (!admin.apps.length) {
    admin.initializeApp();
  }
  const db = admin.firestore();
  const projectId = admin.app().options.projectId || admin.app().options.credential?.projectId;

  console.log(`[seed-demo-case] Target project: ${projectId || '(from ADC)'}`);
  console.log(`[seed-demo-case] Writing ${scenarios.length} scenarios to osprey_scenarios...`);

  for (const s of scenarios) {
    const { id, ...data } = s;
    await db.collection('osprey_scenarios').doc(id).set({
      ...data,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });
    console.log(`  ✓ ${id} — ${data.title}`);
  }

  console.log('[seed-demo-case] Done.');
}

main().catch((err) => {
  console.error('[seed-demo-case] Failed:', err);
  process.exit(1);
});
