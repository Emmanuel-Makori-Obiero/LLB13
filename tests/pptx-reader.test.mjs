import test from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { readFileSync } from "node:fs";
import { extractPptxSlides, pptxSlidesToText, isPptxFilename, isLegacyPptFilename } from "../src/lib/pptx.ts";
import { hasBookReaderPassage, isBookReaderFeature } from "../supabase/functions/ai/bookReaderPrompts.ts";

const picker = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const reader = readFileSync(new URL("../src/BookReader.tsx", import.meta.url), "utf8");
const visualReader = readFileSync(new URL("../src/PptxVisualReader.tsx", import.meta.url), "utf8");
const client = readFileSync(new URL("../src/lib/ai.ts", import.meta.url), "utf8");
const server = readFileSync(new URL("../supabase/functions/ai/index.ts", import.meta.url), "utf8");

function slideXml(title, body = title) {
  return `<p:sld><p:sp><p:nvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>${title}</a:t></a:r></p></p:txBody></p:sp><p:sp><p:txBody><a:p><a:r><a:t>${body}</a:t></a:r></p></p:txBody></p:sp></p:sld>`;
}

async function pptxFixture(entries) {
  const zip = new JSZip();
  for (const [name, content] of entries) zip.file(`ppt/slides/${name}`, content);
  return zip.generateAsync({ type: "uint8array" });
}

test("extracts slides in numeric order, decodes XML entities, and preserves original slide numbers across empty slides", async () => {
  const bytes = await pptxFixture([
    ["slide10.xml", slideXml("Ten &amp; final", "Ten &lt;detail&gt; &#8212; done")],
    ["slide2.xml", slideXml("Two", "Second slide")],
    ["slide1.xml", slideXml("One", "First slide")],
    ["slide3.xml", "<p:sld><p:cSld/></p:sld>"],
  ]);
  const slides = await extractPptxSlides(bytes);
  assert.deepEqual(slides.map((slide) => slide.slideNumber), [1, 2, 10]);
  assert.equal(slides[0].title, "One");
  assert.match(slides[2].text, /Ten & final/);
  assert.match(slides[2].text, /Ten <detail>/);
  assert.match(pptxSlidesToText(slides), /Slide 10 — Ten & final/);
});

test("reports safe errors for malformed and image-only presentations", async () => {
  await assert.rejects(() => extractPptxSlides(new Uint8Array([1, 2, 3])), /could not be opened.*\.pptx/i);
  const imageOnly = await pptxFixture([["slide1.xml", "<p:sld><p:cSld><p:spTree/></p:cSld></p:sld>"]]);
  await assert.rejects(() => extractPptxSlides(imageOnly), /no readable text.*OCR/i);
  const noSlides = await new JSZip().file("ppt/presentation.xml", "empty").generateAsync({ type: "uint8array" });
  await assert.rejects(() => extractPptxSlides(noSlides), /no readable slides/i);
});

test("recognizes PPTX and rejects legacy PPT with an explicit conversion path", () => {
  assert.equal(isPptxFilename("lecture.PPTX"), true);
  assert.equal(isLegacyPptFilename("lecture.ppt"), true);
  assert.match(client, /Legacy \.ppt files are not supported.*Save it as \.pptx/i);
  assert.match(reader, /Legacy \.ppt files are not supported.*Save the presentation as \.pptx/i);
});

test("Library picker accepts PPTX uploads and the reader mounts the original visual slide renderer", () => {
  assert.match(picker, /\.pptx/);
  assert.match(picker, /PowerPoint|presentation/i);
  assert.match(reader, /feature: "pptx_analysis"/);
  assert.match(reader, /Presentation slides:/);
  assert.match(reader, /PptxVisualReader/);
  assert.match(visualReader, /PptxViewer/);
  assert.match(visualReader, /fitMode: "contain"/);
  assert.match(visualReader, /viewer\?\.destroy\(\)/);
  assert.match(readFileSync(new URL("../src/book-reader.css", import.meta.url), "utf8"), /@media \(max-width: 720px\)[\s\S]*?pptx-visual-canvas/);
});

test("PPTX analysis is registered, requires its marker, and bypasses unrelated retrieval", () => {
  assert.equal(isBookReaderFeature("pptx_analysis"), true);
  assert.equal(hasBookReaderPassage("pptx_analysis", "Presentation slides:\nSlide 1 — Intro\nText here"), true);
  assert.equal(hasBookReaderPassage("pptx_analysis", "Presentation:\nNo marker"), false);
  assert.match(client, /\| "pptx_analysis"/);
  assert.match(server, /pptx_analysis:\s*\{[\s\S]*?Analyse the supplied presentation/);
  assert.match(server, /const docIds = isBookReaderFeature\(feature\) \? undefined/);
  assert.match(server, /feature === "pptx_analysis" \? "Open a readable PPTX presentation/);
});
