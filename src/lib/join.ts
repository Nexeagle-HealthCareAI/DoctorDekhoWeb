// A doctor asking for their own page (/join). 1HMS has no public way to take such a request yet, so what the doctor fills in goes to
// the team in one WhatsApp message, sent by the doctor from their own number. Nothing is stored by this site.

export interface JoinForm {
  name: string;
  registration: string;
  council: string;
  kind: string;
  degrees: string;
  years: string;
  place: string;
  town: string;
  speaks: string;
  fee: string;
  hours: string;
  line: string;
}

export const EMPTY_JOIN: JoinForm = { name: "", registration: "", council: "", kind: "", degrees: "", years: "", place: "", town: "", speaks: "Hindi, English", fee: "", hours: "", line: "" };

/** "neha verma" and "Dr neha verma" both become "Dr. neha verma": the page always says Dr. once. */
export const doctorName = (name: string) => `Dr. ${name.trim().replace(/^dr\.?\s+/i, "").replace(/\s+/g, " ")}`;

/** What is missing or wrong on a step, by field. Empty when the doctor can go on. */
export function joinProblems(step: number, f: JoinForm): Partial<Record<keyof JoinForm, string>> {
  const out: Partial<Record<keyof JoinForm, string>> = {};
  const need = (k: keyof JoinForm, say: string) => { if (!f[k].trim()) out[k] = say; };
  if (step === 1) {
    need("name", "Write your name.");
    if (!/\d{4}/.test(f.registration)) out.registration = "Write your registration number, as on your certificate.";
    need("council", "Write the council, such as Bihar.");
    need("kind", "Write what kind of doctor you are.");
    need("degrees", "Write your degrees.");
    if (f.years.trim() && !/^\d{1,2}$/.test(f.years.trim())) out.years = "Write the years as a number.";
  }
  if (step === 2) {
    need("place", "Write the hospital or clinic.");
    need("town", "Write the area and town.");
    need("hours", "Write the days and hours you sit.");
    if (f.fee.trim() && !/^\d{1,5}$/.test(f.fee.trim())) out.fee = "Write the fee as a number.";
  }
  return out;
}

/** The message the doctor sends. Lines they left empty are left out. */
export function joinMessage(f: JoinForm, hasPhoto: boolean): string {
  const line = (label: string, value: string) => (value.trim() ? `${label}: ${value.trim()}` : null);
  return [
    "Hi, I am a doctor. I want my own page on Doctor Dekho.",
    "",
    `Name: ${doctorName(f.name)}`,
    line("Registration", [f.registration, f.council].map((x) => x.trim()).filter(Boolean).join(", ")),
    line("Kind of doctor", f.kind),
    line("Degrees", f.degrees),
    line("Years in practice", f.years),
    line("I sit at", [f.place, f.town].map((x) => x.trim()).filter(Boolean).join(", ")),
    line("Days and hours", f.hours),
    line("Fee", f.fee.trim() ? `\u20b9${f.fee.trim()}` : ""),
    line("I speak", f.speaks),
    line("To my patients", f.line),
    "",
    hasPhoto ? "I am sending my photo in this chat." : "I will send my photo later.",
  ].filter((x): x is string => x !== null).join("\n");
}
