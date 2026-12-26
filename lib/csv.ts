/**
 * Parse RFC-4180 CSV text into rows of string values, handling commas,
 * newlines, and escaped double quotes ("") inside quoted fields.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  // Strip UTF-8 BOM if present
  const input = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;

  for (let i = 0; i < input.length; i++) {
    const char = input[i];

    if (inQuotes) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      currentRow.push(currentField);
      currentField = "";
    } else if (char === "\r") {
      if (input[i + 1] === "\n") {
        i++;
      }
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = "";
    } else if (char === "\n") {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = "";
    } else {
      currentField += char;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows.filter((row) => row.some((cell) => cell.trim() !== ""));
}

export const EXPECTED_CSV_HEADERS = [
  "paper",
  "subject",
  "topic",
  "questionType",
  "difficulty",
  "stem",
  "optionA",
  "optionB",
  "optionC",
  "optionD",
  "correctIndex",
  "explanationA",
  "explanationB",
  "explanationC",
  "explanationD",
  "pyqYear",
  "source",
] as const;

export function parseQuestionsCsv(text: string): {
  headerError?: string;
  items: Array<{ rowNumber: number; payload: Record<string, unknown> }>;
} {
  const rows = parseCsv(text);
  if (rows.length === 0) {
    return { headerError: "CSV file is empty.", items: [] };
  }

  const headers = rows[0].map((h) => h.trim());
  const headerIndex = new Map<string, number>();
  headers.forEach((h, idx) => {
    if (h) headerIndex.set(h, idx);
  });

  const requiredCols = [
    "paper",
    "subject",
    "topic",
    "stem",
    "optionA",
    "optionB",
    "optionC",
    "optionD",
    "correctIndex",
    "explanationA",
    "explanationB",
    "explanationC",
    "explanationD",
  ];
  const missing = requiredCols.filter((col) => !headerIndex.has(col));
  if (missing.length > 0) {
    return {
      headerError: `Missing required CSV columns: ${missing.join(", ")}`,
      items: [],
    };
  }

  const getCell = (row: string[], col: string): string => {
    const idx = headerIndex.get(col);
    return idx !== undefined ? (row[idx] ?? "").trim() : "";
  };

  const items = rows.slice(1).map((row, idx) => ({
    rowNumber: idx + 2, // 1-indexed including header row
    payload: {
      paper: getCell(row, "paper"),
      subject: getCell(row, "subject"),
      topic: getCell(row, "topic"),
      questionType: getCell(row, "questionType") || "STANDARD",
      difficulty: getCell(row, "difficulty") || "MEDIUM",
      stem: getCell(row, "stem"),
      options: [
        getCell(row, "optionA"),
        getCell(row, "optionB"),
        getCell(row, "optionC"),
        getCell(row, "optionD"),
      ],
      correctIndex: getCell(row, "correctIndex"),
      explanations: [
        getCell(row, "explanationA"),
        getCell(row, "explanationB"),
        getCell(row, "explanationC"),
        getCell(row, "explanationD"),
      ],
      pyqYear: getCell(row, "pyqYear") || null,
      source: getCell(row, "source") || null,
    },
  }));

  return { items };
}
