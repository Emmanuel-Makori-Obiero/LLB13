import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const component = readFileSync(new URL("../src/cartoon-illustrations.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/cartoon-illustrations.css", import.meta.url), "utf8");
const kahoot = readFileSync(new URL("../src/KahootPage.tsx", import.meta.url), "utf8");

test("Casebook Kahoot ships a selectable catalog of at least 30 named animal avatars", () => {
  const catalog = component.match(/\[\"[a-z-]+\", \"[^\"]+\", \"#[0-9a-f]+\"\]/g) ?? [];
  assert.ok(catalog.length >= 30);
  assert.match(component, /AvatarPicker/);
  assert.match(kahoot, /lawhub-kahoot-avatar/);
  assert.match(kahoot, /stableAvatarId\(player\.user_id\)/);
});

test("animal avatars and illustrations support reactions and reduced motion", () => {
  assert.match(component, /mood = \"idle\"/);
  assert.match(kahoot, /mood=\{myAnswer\?\.is_correct \? \"happy\"/);
  assert.match(kahoot, /mood=\{index === 0 \? \"leader\"/);
  assert.match(styles, /prefers-reduced-motion:reduce/);
  assert.match(styles, /cartoon-breathe/);
});
