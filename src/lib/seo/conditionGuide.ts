import type { HiGuide } from "./hindi";

// The English condition page's own short text and questions, shown under the doctor list when the CMS has no page text
// for it. Plain facts about the page only: no claims about doctors, no "best" or "top" (NMC), and the emergency line.
// The questions are visible on the page and the FAQPage data says the same thing (Google uses FAQ data only when it is).

export const EMERGENCY = "In an emergency, do not wait for an appointment: go to the nearest hospital or call 108 for an ambulance.";

export function conditionGuide(condition: string, where: string, count: number, hinglish: string[] = []): HiGuide {
  const c = condition.toLowerCase();
  return {
    intro: [
      count === 0
        ? `Looking for a doctor for ${c} in ${where}? Doctor Dekho has no doctor listed for it here yet; choose a nearby town in the search above.`
        : `Looking for a doctor for ${c} in ${where}? These are the doctors in ${where} who list ${c} among the conditions they treat: ${count === 1 ? "1 doctor" : `${count} doctors`} on Doctor Dekho.`,
      ...(hinglish.length ? [`People also search for it as ${hinglish.join(", ")}.`] : []),
      "Compare experience, qualifications and the clinic's location, then book online. Start medicines or treatment only on a doctor's advice.",
      EMERGENCY,
    ],
    faqs: [
      { q: `Who treats ${c} in ${where}?`, a: `This page lists the doctors in ${where} who name ${c} among the conditions they treat. Open a doctor to see their experience, clinic and timings.` },
      { q: `How soon can I see a doctor for ${c}?`, a: "Each doctor's page shows their OPD days and times. Book a time that suits you, or ask for one." },
      { q: "How do I book?", a: "Choose a doctor, pick a time and give your name and mobile number. No app or login is needed." },
    ],
  };
}
