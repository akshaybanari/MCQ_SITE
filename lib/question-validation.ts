import {
  DIFFICULTIES,
  PAPERS,
  QUESTION_TYPES,
  type DifficultyType,
  type PaperType,
  type QuestionTypeValue,
} from "./upsc-taxonomy";

export interface ValidatedQuestionData {
  paper: PaperType;
  subject: string;
  topic: string;
  questionType: QuestionTypeValue;
  difficulty: DifficultyType;
  stem: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanations: [string, string, string, string];
  pyqYear: number | null;
  source: string | null;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  data?: ValidatedQuestionData;
}

export function validateQuestionPayload(input: unknown): ValidationResult {
  const errors: string[] = [];
  if (!input || typeof input !== "object") {
    return { valid: false, errors: ["Payload must be an object."] };
  }

  const raw = input as Record<string, unknown>;

  const paper = typeof raw.paper === "string" ? raw.paper.trim().toUpperCase() : "";
  if (!PAPERS.includes(paper as PaperType)) {
    errors.push("paper must be GS1 or CSAT.");
  }

  const subject = typeof raw.subject === "string" ? raw.subject.trim() : "";
  if (!subject) {
    errors.push("subject is required.");
  }

  const topic = typeof raw.topic === "string" ? raw.topic.trim() : "";
  if (!topic) {
    errors.push("topic is required.");
  }

  const rawQuestionType =
    typeof raw.questionType === "string" && raw.questionType.trim()
      ? raw.questionType.trim().toUpperCase()
      : "STANDARD";
  if (!QUESTION_TYPES.includes(rawQuestionType as QuestionTypeValue)) {
    errors.push(
      `questionType must be one of: ${QUESTION_TYPES.join(", ")}.`
    );
  }

  const rawDifficulty =
    typeof raw.difficulty === "string" && raw.difficulty.trim()
      ? raw.difficulty.trim().toUpperCase()
      : "MEDIUM";
  if (!DIFFICULTIES.includes(rawDifficulty as DifficultyType)) {
    errors.push(`difficulty must be one of: ${DIFFICULTIES.join(", ")}.`);
  }

  const stem = typeof raw.stem === "string" ? raw.stem.trim() : "";
  if (!stem) {
    errors.push("stem is required.");
  }

  const optionsRaw = Array.isArray(raw.options) ? raw.options : [];
  const options = optionsRaw.map((opt) =>
    typeof opt === "string" ? opt.trim() : ""
  );
  if (options.length !== 4 || options.some((opt) => !opt)) {
    errors.push("options must be an array of 4 non-empty strings.");
  }

  const explanationsRaw = Array.isArray(raw.explanations) ? raw.explanations : [];
  const explanations = explanationsRaw.map((exp) =>
    typeof exp === "string" ? exp.trim() : ""
  );
  if (explanations.length !== 4 || explanations.some((exp) => !exp)) {
    errors.push("explanations must be an array of 4 non-empty strings.");
  }

  const correctIndexNum =
    typeof raw.correctIndex === "number"
      ? raw.correctIndex
      : typeof raw.correctIndex === "string" && raw.correctIndex.trim() !== ""
        ? Number(raw.correctIndex)
        : NaN;
  if (
    !Number.isInteger(correctIndexNum) ||
    correctIndexNum < 0 ||
    correctIndexNum > 3
  ) {
    errors.push("correctIndex must be an integer between 0 and 3.");
  }

  let pyqYear: number | null = null;
  if (
    raw.pyqYear !== undefined &&
    raw.pyqYear !== null &&
    String(raw.pyqYear).trim() !== ""
  ) {
    const parsedYear = Number(raw.pyqYear);
    if (!Number.isInteger(parsedYear) || parsedYear < 1950 || parsedYear > 2100) {
      errors.push("pyqYear must be a valid 4-digit year.");
    } else {
      pyqYear = parsedYear;
    }
  }

  const source =
    typeof raw.source === "string" && raw.source.trim()
      ? raw.source.trim()
      : null;

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    data: {
      paper: paper as PaperType,
      subject,
      topic,
      questionType: rawQuestionType as QuestionTypeValue,
      difficulty: rawDifficulty as DifficultyType,
      stem,
      options: options as [string, string, string, string],
      correctIndex: correctIndexNum,
      explanations: explanations as [string, string, string, string],
      pyqYear,
      source,
    },
  };
}
