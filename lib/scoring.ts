import type { PaperType } from "./upsc-taxonomy";

export interface MarkingScheme {
  marksPerQuestion: number;
  negativeFraction: number;
}

export interface AnswerForScoring {
  selectedIndex: number | null;
  correctIndex: number;
}

export interface MixedAnswerForScoring extends AnswerForScoring {
  paper: PaperType;
}

export interface AttemptScoreSummary {
  correctCount: number;
  wrongCount: number;
  unattemptedCount: number;
  rawScore: number;
  maxScore: number;
  accuracyPercent: number;
}

export function getMarkingScheme(paper: PaperType): MarkingScheme {
  if (paper === "CSAT") {
    return { marksPerQuestion: 2.5, negativeFraction: 1 / 3 };
  }
  return { marksPerQuestion: 2, negativeFraction: 1 / 3 };
}

function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Pure scoring function for a single-paper UPSC attempt.
 */
export function calculateAttemptScore(
  paper: PaperType,
  answers: AnswerForScoring[]
): AttemptScoreSummary {
  return calculateMixedAttemptScore(
    answers.map((a) => ({ ...a, paper }))
  );
}

/**
 * Score an attempt where questions may come from GS1 (2 marks) and/or CSAT (2.5 marks).
 */
export function calculateMixedAttemptScore(
  answers: MixedAnswerForScoring[]
): AttemptScoreSummary {
  let correctCount = 0;
  let wrongCount = 0;
  let unattemptedCount = 0;
  let rawScore = 0;
  let maxScore = 0;

  for (const item of answers) {
    const scheme = getMarkingScheme(item.paper);
    maxScore += scheme.marksPerQuestion;

    if (item.selectedIndex === null || item.selectedIndex === undefined) {
      unattemptedCount++;
    } else if (item.selectedIndex === item.correctIndex) {
      correctCount++;
      rawScore += scheme.marksPerQuestion;
    } else {
      wrongCount++;
      rawScore -= scheme.marksPerQuestion * scheme.negativeFraction;
    }
  }

  const attemptedCount = correctCount + wrongCount;
  const accuracyPercent =
    attemptedCount > 0 ? roundTwo((correctCount / attemptedCount) * 100) : 0;

  return {
    correctCount,
    wrongCount,
    unattemptedCount,
    rawScore: roundTwo(rawScore),
    maxScore: roundTwo(maxScore),
    accuracyPercent,
  };
}
