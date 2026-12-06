import JSZip from "jszip";

export type PptxSlide = {
  slideNumber: number;
  title: string;
  text: string;
};

function decodeXmlEntities(value: string) {
  const named: Record<string, string> = {
    amp: "&",
    apos: "'",
    gt: ">",
    lt: "<",
    quot: '"',
  };
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity.toLowerCase().startsWith("#x")) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    if (entity.startsWith("#")) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return named[entity.toLowerCase()] ?? match;
  });
}

function clean(value: string) {
  return decodeXmlEntities(value).replace(/\s+/g, " ").trim();
}

function textInXml(xml: string) {
  return [...xml.matchAll(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/gi)]
    .map((match) => clean(match[1]))
    .filter(Boolean);
}

function titleInXml(xml: string) {
  const titleShape = [...xml.matchAll(/<p:sp\b[\s\S]*?<\/p:sp>/gi)]
    .find((match) => /<p:ph\b[^>]*\btype=["'](?:title|ctrTitle)["']/i.test(match[0]));
  return titleShape ? textInXml(titleShape[0]).join(" ") : "";
}

export function isPptxFilename(name: string) {
  return /\.pptx$/i.test(name);
}

export function isLegacyPptFilename(name: string) {
  return /\.ppt$/i.test(name);
}

export async function extractPptxSlides(input: Blob | ArrayBuffer | Uint8Array): Promise<PptxSlide[]> {
  let bytes: ArrayBuffer | Uint8Array;
  if (input instanceof Blob) bytes = await input.arrayBuffer();
  else bytes = input;

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(bytes);
  } catch {
    throw new Error("This PowerPoint file could not be opened. Save it as a current .pptx file and upload it again.");
  }

  const slideEntries = Object.keys(zip.files)
    .filter((path) => /^ppt\/slides\/slide\d+\.xml$/i.test(path) && !zip.files[path].dir)
    .map((path) => ({ path, slideNumber: Number(path.match(/slide(\d+)/i)?.[1] ?? 0) }))
    .filter((entry) => entry.slideNumber > 0)
    .sort((left, right) => left.slideNumber - right.slideNumber);

  if (!slideEntries.length) {
    throw new Error("No readable slides were found in this PowerPoint file. Upload a valid .pptx presentation.");
  }

  const slides: PptxSlide[] = [];
  for (const entry of slideEntries) {
    const xml = await zip.files[entry.path].async("text");
    const words = textInXml(xml);
    if (!words.length) continue;
    const title = clean(titleInXml(xml) || words[0]);
    const text = words.join(" ");
    slides.push({ slideNumber: entry.slideNumber, title, text });
  }

  if (!slides.length) {
    throw new Error("This PowerPoint contains no readable text. Image-only slides need OCR before they can be read here.");
  }
  return slides;
}

export function pptxSlidesToText(slides: PptxSlide[]) {
  return slides.map((slide) => `Slide ${slide.slideNumber}${slide.title ? ` — ${slide.title}` : ""}\n${slide.text}`).join("\n\n");
}
