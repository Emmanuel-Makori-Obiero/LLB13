export type LocalLibraryDetails = {
  title: string;
  author?: string;
  type?: "Lecture notes" | "Case brief" | "Statute" | "Textbook" | "Past paper" | "Guide";
  topic?: string;
  unit?: string;
};

const MATERIAL_TYPES: LocalLibraryDetails["type"][] = [
  "Lecture notes",
  "Case brief",
  "Statute",
  "Textbook",
  "Past paper",
  "Guide",
];

function readableTitle(value: string): string {
  return value
    .replace(/\.[^.]+$/, "")
    .replace(/^share-\d+-/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toLocaleUpperCase())
    .trim();
}

function usefulCoverLine(text: string): string | undefined {
  const ignored = /^(page\s*\d+|university of\b|school of\b|faculty of\b|department of\b|course outline|table of contents|copyright|all rights reserved)/i;
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/[|*_#]+/g, " ").replace(/\s+/g, " ").trim())
    .filter((line) => line.length >= 5 && line.length <= 120 && !ignored.test(line))
    .slice(0, 12)
    .find((line) => /[\p{L}]{3}/u.test(line) && !/^\d+[.)\s-]/.test(line));
}

export function inferLocalLibraryDetails(
  fileName: string,
  openingText: string,
  unitNames: string[],
): LocalLibraryDetails {
  const sample = openingText.slice(0, 12_000);
  const titleFromName = readableTitle(fileName);
  const coverLine = usefulCoverLine(sample);
  const genericFileName = /^(scan|document|upload|file|untitled)(\s+\d+)?$/i.test(titleFromName);
  const title = genericFileName ? coverLine || titleFromName : titleFromName.length >= 5 ? titleFromName : coverLine || titleFromName || "Uploaded material";
  const searchText = `${fileName}\n${sample}`.toLocaleLowerCase();
  const type = MATERIAL_TYPES.find((candidate) => {
    const pattern: Record<NonNullable<LocalLibraryDetails["type"]>, RegExp> = {
      "Lecture notes": /\b(notes?|lecture notes|consolidated notes)\b/i,
      "Case brief": /\b(case brief|case note|case analysis)\b/i,
      Statute: /\b(act of parliament|statute|bill|regulations|constitution of kenya)\b/i,
      Textbook: /\b(textbook|text book|course book)\b/i,
      "Past paper": /\b(past papers?|examination paper|exam paper)\b/i,
      Guide: /\b(guide|handbook|manual)\b/i,
    };
    return pattern[candidate!].test(searchText);
  });
  const authorMatch = sample.match(/\b(?:author|prepared\s+by|compiled\s+by|written\s+by|by)\s*[:\-]\s*([^\n\r]{3,100})/i);
  const author = authorMatch?.[1]?.trim().replace(/[.;,]+$/, "");
  const unit = unitNames
    .filter((name) => name && name.toLocaleLowerCase() !== "all units")
    .sort((a, b) => b.length - a.length)
    .find((name) => searchText.includes(name.toLocaleLowerCase()));
  const topic = genericFileName ? coverLine : titleFromName || coverLine;

  return {
    title: coverLine && (titleFromName.length < 5 || genericFileName) ? coverLine : title,
    ...(author ? { author } : {}),
    ...(type ? { type } : {}),
    ...(topic ? { topic } : {}),
    ...(unit ? { unit } : {}),
  };
}
