import type { KenyaLawCaseResult } from "./kenyaLaw";

export type CuratedUkCase = KenyaLawCaseResult & {
  subjectTags: string[];
  year: string;
  court: string;
};

// Metadata and outbound links only: do not copy or cache judgment text.
export const CURATED_UK_CASES: CuratedUkCase[] = [
  {
    title: "Donoghue v Stevenson (M'Alister v Stevenson)",
    url: "https://www.bailii.org/uk/cases/UKHL/1932/100.html",
    citation: "[1932] AC 562; [1932] UKHL 100",
    source: "BAILII · external judgment link",
    jurisdiction: "UK",
    year: "1932",
    court: "House of Lords",
    subjectTags: ["tort", "negligence", "duty of care", "product liability", "consumer protection"],
  },
  {
    title: "Caparo Industries plc v Dickman",
    url: "https://www.bailii.org/uk/cases/UKHL/1990/2.html",
    citation: "[1990] 2 AC 605; [1990] UKHL 2",
    source: "BAILII · external judgment link",
    jurisdiction: "UK",
    year: "1990",
    court: "House of Lords",
    subjectTags: ["tort", "negligence", "duty of care", "auditors", "negligent misstatement"],
  },
  {
    title: "Carlill v Carbolic Smoke Ball Co",
    url: "https://www.bailii.org/ew/cases/EWCA/Civ/1892/1.html",
    citation: "[1893] 1 QB 256; [1892] EWCA Civ 1",
    source: "BAILII · external judgment link",
    jurisdiction: "UK",
    year: "1892 (decision; reported 1893)",
    court: "Court of Appeal (England and Wales)",
    subjectTags: ["contract", "contract law", "offer and acceptance", "unilateral contract", "consideration", "advertisements", "rewards"],
  },
  {
    title: "Hadley v Baxendale",
    url: "https://www.bailii.org/ew/cases/EWHC/Exch/1854/J70.html",
    citation: "(1854) 9 Exch 341; 156 ER 145",
    source: "BAILII · external judgment link",
    jurisdiction: "UK",
    year: "1854",
    court: "Court of Exchequer",
    subjectTags: ["contract", "contract law", "damages", "remoteness of damage", "consequential loss", "foreseeability"],
  },
  {
    title: "Salomon v A Salomon & Co Ltd",
    url: "https://www.bailii.org/uk/cases/UKHL/1896/1.html",
    citation: "[1897] AC 22; [1896] UKHL 1",
    source: "BAILII · external judgment link",
    jurisdiction: "UK",
    year: "1896 (judgment; reported 1897)",
    court: "House of Lords",
    subjectTags: ["company law", "separate legal personality", "corporate personality", "limited liability", "incorporation"],
  },
  {
    title: "Rylands v Fletcher",
    url: "https://www.bailii.org/uk/cases/UKHL/1868/1.html",
    citation: "(1868) LR 3 HL 330; [1868] UKHL 1",
    source: "BAILII · external judgment link",
    jurisdiction: "UK",
    year: "1868",
    court: "House of Lords",
    subjectTags: ["tort", "tort law", "strict liability", "nuisance", "land law", "escape of dangerous things"],
  },
  {
    title: "Entick v Carrington",
    url: "https://www.bailii.org/ew/cases/EWHC/KB/1765/J98.html",
    citation: "[1765] EWHC KB J98; (1765) 19 St Tr 1029; 95 ER 807",
    source: "BAILII · external judgment link",
    jurisdiction: "UK",
    year: "1765",
    court: "Court of King's Bench (England)",
    subjectTags: ["constitutional law", "rule of law", "executive power", "privacy", "search and seizure", "trespass"],
  },
  {
    title: "R v Dudley and Stephens",
    url: "https://www.bailii.org/ew/cases/EWHC/QB/1884/2.pdf",
    citation: "(1884) 14 QBD 273 (DC)",
    source: "BAILII · external judgment link",
    jurisdiction: "UK",
    year: "1884",
    court: "Queen's Bench Division (Divisional Court)",
    subjectTags: ["criminal law", "murder", "necessity defence", "homicide", "self-defence"],
  },
  {
    title: "Woolmington v Director of Public Prosecutions (Woolmington v DPP)",
    url: "https://www.iclr.co.uk/wp-content/uploads/media/vote/1915-1945/Woolmington_ac1935-1-462.pdf",
    citation: "[1935] AC 462",
    source: "ICLR · external law report",
    jurisdiction: "UK",
    year: "1935",
    court: "House of Lords",
    subjectTags: ["criminal law", "burden of proof", "presumption of innocence", "murder"],
  },
  {
    title: "R v R",
    url: "https://www.iclr.co.uk/wp-content/uploads/media/vote/1971-1995/RvR_ac1992-1-599.pdf",
    citation: "[1991] UKHL 12; [1992] 1 AC 599",
    source: "ICLR · external law report",
    jurisdiction: "UK",
    year: "1991 (judgment; reported 1992)",
    court: "House of Lords",
    subjectTags: ["criminal law", "rape", "consent", "marital rape exemption", "sexual offences"],
  },
  {
    title: "Council of Civil Service Unions v Minister for the Civil Service (GCHQ case)",
    url: "https://www.bailii.org/uk/cases/UKHL/1984/9.html",
    citation: "[1985] AC 374; [1984] UKHL 9",
    source: "BAILII · external judgment link",
    jurisdiction: "UK",
    year: "1984 (judgment; reported 1985)",
    court: "House of Lords",
    subjectTags: ["administrative law", "judicial review", "prerogative powers", "legitimate expectation", "national security"],
  },
  {
    title: "A v Secretary of State for the Home Department (Belmarsh case)",
    url: "https://publications.parliament.uk/pa/ld200405/ldjudgmt/jd041216/a&oth-1.htm",
    citation: "[2004] UKHL 56",
    source: "UK Parliament · House of Lords judgment",
    jurisdiction: "UK",
    year: "2004",
    court: "House of Lords",
    subjectTags: ["human rights", "indefinite detention", "terrorism", "derogation", "proportionality"],
  },
  {
    title: "R (Miller) v Secretary of State for Exiting the European Union",
    url: "https://caselaw.nationalarchives.gov.uk/uksc/2017/5",
    citation: "[2017] UKSC 5",
    source: "The National Archives · Find Case Law",
    jurisdiction: "UK",
    year: "2017",
    court: "Supreme Court of the United Kingdom",
    subjectTags: ["constitutional law", "article 50", "parliamentary sovereignty", "royal prerogative", "Brexit"],
  },
  {
    title: "R v Brown",
    url: "https://www.bailii.org/uk/cases/UKHL/1993/19.html",
    citation: "[1993] UKHL 19; [1994] 1 AC 212",
    source: "BAILII · external judgment link",
    jurisdiction: "UK",
    year: "1993 (judgment; reported 1994)",
    court: "House of Lords",
    subjectTags: ["criminal law", "consent", "assault", "actual bodily harm", "sadomasochism"],
  },
  {
    title: "R v Jogee",
    url: "https://supremecourt.uk/uploads/uksc_2015_0015_judgment_e9dab4a097.pdf",
    citation: "[2016] UKSC 8",
    source: "Supreme Court of the United Kingdom · official judgment PDF",
    jurisdiction: "UK",
    year: "2016",
    court: "Supreme Court of the United Kingdom",
    subjectTags: ["joint enterprise", "secondary liability", "criminal law", "murder"],
  },
];

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function searchCuratedUkCases(query: string): CuratedUkCase[] {
  const normalizedQuery = normalize(query);
  if (!normalizedQuery) return [];
  const queryWords = normalizedQuery.split(/\s+/).filter((word) => word.length > 2);
  return CURATED_UK_CASES.filter((caseRecord) => {
    const text = normalize([
      caseRecord.title,
      caseRecord.citation ?? "",
      caseRecord.year,
      caseRecord.court,
      ...caseRecord.subjectTags,
    ].join(" "));
    if (text.includes(normalizedQuery)) return true;
    return queryWords.length > 0 && queryWords.every((word) => text.includes(word));
  });
}
