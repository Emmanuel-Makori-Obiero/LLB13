import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { isAccountLinkStatusQuestion, isCasualGreeting, isExplicitLibrarySearch, isHowToQuestion } from "../supabase/functions/telegram/intents.ts";

const root = new URL("../", import.meta.url);

test("recognizes the Telegram-to-LawHub account-link question", () => {
  assert.equal(isAccountLinkStatusQuestion("Are you linked to my account?"), true);
  assert.equal(isAccountLinkStatusQuestion("Is my LawHub account connected?"), true);
  assert.equal(isAccountLinkStatusQuestion("Is this Telegram connected?"), true);
  assert.equal(isAccountLinkStatusQuestion("Explain consideration in contract law"), false);
});

test("recognizes conversational greetings with follow-up small talk", () => {
  assert.equal(isCasualGreeting("hello how are you"), true);
  assert.equal(isCasualGreeting("Hello, how are you today?"), true);
  assert.equal(isCasualGreeting("good evening!"), true);
  assert.equal(isCasualGreeting("How do I study contract law?"), false);
});

test("routes explicit Library searches separately from ordinary conversation", () => {
  assert.equal(isExplicitLibrarySearch("Search the Library for consideration notes"), true);
  assert.equal(isExplicitLibrarySearch("Find materials on constitutional law"), true);
  assert.equal(isExplicitLibrarySearch("search on past papers on torts"), true);
  assert.equal(isExplicitLibrarySearch("find past papers on torts"), true);
  assert.equal(isExplicitLibrarySearch("find me past papers on torts"), true);
  assert.equal(isExplicitLibrarySearch("how do I find past papers on torts"), true);
  assert.equal(isExplicitLibrarySearch("what about contract law past papers"), true);
  assert.equal(isExplicitLibrarySearch("how about constitutional law lecture notes"), true);
  assert.equal(isExplicitLibrarySearch("find cases on negligence"), false);
  assert.equal(isExplicitLibrarySearch("Are you linked to my account?"), false);
});

test("distinguishes a request for instructions from a request to perform an action", () => {
  assert.equal(isHowToQuestion("Help me know how to use Daily Quiz"), true);
  assert.equal(isHowToQuestion("How do I add a to-do?"), true);
  assert.equal(isHowToQuestion("add a to-do: Read the Constitution"), false);
});

test("the website offers unlink and relink with authenticated RPCs", async () => {
  const page = await readFile(new URL("src/TelegramLinkPage.tsx", root), "utf8");
  const migration = await readFile(new URL("supabase/migrations/20261209130000_telegram_unlink_account.sql", root), "utf8");
  assert.match(page, /unlink_telegram_account/);
  assert.match(page, /create_telegram_link_code/);
  assert.match(page, /window\.confirm/);
  assert.match(migration, /auth\.uid\(\)/);
  assert.match(migration, /grant execute on function public\.unlink_telegram_account\(\) to authenticated/i);
  assert.match(migration, /telegram_conversations/);
});
