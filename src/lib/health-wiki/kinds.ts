// The kinds of sector update a writer can choose, and what a writer can say they are. Both are fixed lists that the API also checks.

export interface ArticleKindInfo {
  value: string;
  label: string;
  /** Shown to the writer under the choice. */
  hint: string;
  /** In the address of the Insights filter: /insights?kind=... */
  param: string;
}

export const ARTICLE_KINDS: ArticleKindInfo[] = [
  { value: "ANALYSIS", label: "Analysis", param: "analysis", hint: "What is happening in the health sector and why it matters." },
  { value: "RESEARCH", label: "Research explained", param: "research", hint: "A study or paper explained for people outside the field. Needs at least one reference." },
  { value: "CASE_STUDY", label: "Case study", param: "case-study", hint: "What a hospital, clinic or team did, and what came of it." },
  { value: "ENGINEERING", label: "Engineering", param: "engineering", hint: "How something in health technology was built and what was learnt." },
  { value: "OPINION", label: "Opinion", param: "opinion", hint: "Your own view, argued. It is marked as opinion for readers." },
];

const KIND_BY_VALUE = new Map(ARTICLE_KINDS.map((k) => [k.value, k]));
export const kindInfo = (value: unknown): ArticleKindInfo | null => (typeof value === "string" ? KIND_BY_VALUE.get(value.toUpperCase()) ?? null : null);
export const kindByParam = (param: unknown): ArticleKindInfo | null => ARTICLE_KINDS.find((k) => k.param === param) ?? null;

export const PROFESSIONS: { value: string; label: string }[] = [
  { value: "RESEARCHER", label: "Researcher or academic" },
  { value: "ENGINEER", label: "Engineer or technologist" },
  { value: "FOUNDER_EXECUTIVE", label: "Founder or executive" },
  { value: "POLICY", label: "Policy or public health professional" },
  { value: "JOURNALIST", label: "Writer or journalist" },
  { value: "STUDENT", label: "Student" },
  { value: "OTHER", label: "Something else" },
];

/** The short word shown beside a writer's name. Nothing for "something else" or an unknown value. */
const PROFESSION_SHORT: Record<string, string> = {
  RESEARCHER: "Researcher", ENGINEER: "Engineer", FOUNDER_EXECUTIVE: "Founder or executive", POLICY: "Policy professional", JOURNALIST: "Writer", STUDENT: "Student",
};
export const professionLabel = (value: unknown): string | null => (typeof value === "string" ? PROFESSION_SHORT[value.toUpperCase()] ?? null : null);
export const knownProfession = (value: unknown): string | null =>
  typeof value === "string" && PROFESSIONS.some((p) => p.value === value.toUpperCase()) ? value.toUpperCase() : null;
