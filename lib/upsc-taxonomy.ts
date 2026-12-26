export const PAPERS = ["GS1", "CSAT"] as const;
export type PaperType = (typeof PAPERS)[number];

export const DIFFICULTIES = ["EASY", "MEDIUM", "HARD"] as const;
export type DifficultyType = (typeof DIFFICULTIES)[number];

export const QUESTION_TYPES = [
  "STANDARD",
  "ASSERTION_REASON",
  "STATEMENT_BASED",
  "MATCH_THE_FOLLOWING",
] as const;
export type QuestionTypeValue = (typeof QUESTION_TYPES)[number];

export const QUESTION_TYPE_LABELS: Record<QuestionTypeValue, string> = {
  STANDARD: "Standard",
  ASSERTION_REASON: "Assertion & Reason",
  STATEMENT_BASED: "Statement Based",
  MATCH_THE_FOLLOWING: "Match the Following",
};

export const UPSC_TAXONOMY: Record<PaperType, Record<string, string[]>> = {
  GS1: {
    History: [
      "Ancient India",
      "Medieval India",
      "Modern India & Freedom Struggle",
      "Art & Culture",
    ],
    Geography: [
      "Physical Geography",
      "Indian Geography",
      "Climatology & Oceanography",
      "Resources & Agriculture",
    ],
    "Polity & Governance": [
      "Constitutional Framework",
      "Fundamental Rights & DPSP",
      "Parliament & State Legislatures",
      "Judiciary",
      "Federalism & Local Bodies",
    ],
    Economy: [
      "Monetary Policy & Banking",
      "Fiscal Policy & Budget",
      "External Sector & Trade",
      "Inclusive Growth & Social Sector",
    ],
    "Environment & Ecology": [
      "Biodiversity & Conservation",
      "Climate Change & Conventions",
      "Pollution & EIA",
      "Protected Areas & Species",
    ],
    "Science & Technology": [
      "Space & Defence",
      "Biotechnology & Health",
      "IT, AI & Emerging Tech",
      "Energy & Nuclear Tech",
    ],
    "Current Events": [
      "National Affairs",
      "International Relations",
      "Government Schemes",
      "Reports & Indices",
    ],
  },
  CSAT: {
    Comprehension: [
      "Inference & Assumption",
      "Main Idea & Tone",
      "Logical Corollary",
    ],
    "Logical Reasoning": [
      "Syllogisms",
      "Statement & Assumptions",
      "Arrangements & Puzzles",
      "Coding-Decoding & Series",
    ],
    "Decision Making": [
      "Administrative Scenarios",
      "Ethical Dilemmas",
      "Problem Solving",
    ],
    "General Mental Ability": [
      "Direction Sense",
      "Blood Relations",
      "Clocks & Calendars",
      "Venn Diagrams",
    ],
    "Basic Numeracy": [
      "Number System",
      "Percentages & Ratios",
      "Time, Speed & Distance",
      "Permutation & Probability",
    ],
    "Data Interpretation": [
      "Tables & Charts",
      "Graphs & Pie Charts",
      "Data Sufficiency",
    ],
  },
};

export const GS1_SUBJECTS = Object.keys(UPSC_TAXONOMY.GS1);
export const CSAT_SUBJECTS = Object.keys(UPSC_TAXONOMY.CSAT);
export const ALL_SUBJECTS = [...GS1_SUBJECTS, ...CSAT_SUBJECTS];

export function getSubjectsForPaper(paper: PaperType): string[] {
  return Object.keys(UPSC_TAXONOMY[paper] ?? {});
}

export function getTopicsForSubject(paper: PaperType, subject: string): string[] {
  return UPSC_TAXONOMY[paper]?.[subject] ?? [];
}
