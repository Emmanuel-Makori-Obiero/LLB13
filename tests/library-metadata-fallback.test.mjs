import test from "node:test";
import assert from "node:assert/strict";
import { inferLocalLibraryDetails } from "../src/lib/libraryMetadataFallback.ts";

test("infers a clean title, material type, and matching unit from a shared PDF filename", () => {
  const result = inferLocalLibraryDetails(
    "share-1797532361164-Legal-Systems-and-Methods-Consolidated-Notes-1-1.pdf",
    "LEGAL SYSTEMS AND METHODS\nConsolidated lecture notes\nPrepared by: Prof. Amina Otieno",
    ["Legal Systems and Methods", "Law of Contract"],
  );
  assert.equal(result.title, "Legal Systems And Methods Consolidated Notes 1 1");
  assert.equal(result.type, "Lecture notes");
  assert.equal(result.unit, "Legal Systems and Methods");
  assert.equal(result.author, "Prof. Amina Otieno");
  assert.match(result.topic, /Legal Systems/);
});

test("uses reliable opening text and does not invent author or unit details", () => {
  const result = inferLocalLibraryDetails(
    "scan.pdf",
    "Page 1\nCONSTITUTIONAL LAW\nA short student guide\n\nPage 2\nPublic participation and constitutional values",
    ["Criminal Law"],
  );
  assert.equal(result.title, "CONSTITUTIONAL LAW");
  assert.equal(result.type, "Guide");
  assert.equal(result.author, undefined);
  assert.equal(result.unit, undefined);
});
