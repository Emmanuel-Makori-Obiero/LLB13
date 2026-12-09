import test from "node:test";
import assert from "node:assert/strict";
import {
  draftHasContent,
  kahootDraftStorageKey,
  parseKahootDraft,
  serializeKahootDraft,
} from "../src/lib/kahootDraft.ts";

const draft = {
  version: 2,
  title: "Constitution revision",
  topic: "Kenyan constitutional law",
  questions: [{
    prompt: "What is the supreme law of Kenya?",
    choices: ["The Constitution", "A by-law", "A policy", "A circular"],
    correct_index: 0,
    explanation: "Article 2 makes the Constitution supreme.",
    time_seconds: 20,
  }],
  updatedAt: new Date().toISOString(),
};

test("round-trips the remote Kahoot question shape", () => {
  assert.deepEqual(parseKahootDraft(serializeKahootDraft(draft)), draft);
  assert.equal(draftHasContent(draft), true);
});

test("scopes drafts by signed-in user", () => {
  assert.equal(kahootDraftStorageKey("user-a"), "lawhub-kahoot-draft:user-a");
  assert.notEqual(kahootDraftStorageKey("user-a"), kahootDraftStorageKey("user-b"));
  assert.equal(kahootDraftStorageKey(null), "lawhub-kahoot-draft:guest");
});

test("rejects malformed and incomplete drafts", () => {
  assert.equal(parseKahootDraft(null), null);
  assert.equal(parseKahootDraft("not json"), null);
  assert.equal(parseKahootDraft(JSON.stringify({ ...draft, questions: [] })), null);
  assert.equal(parseKahootDraft(JSON.stringify({ ...draft, questions: [{ ...draft.questions[0], choices: ["one"] }] })), null);
});
