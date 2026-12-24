import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_JOURNAL_STANDARDS,
  parseStandards,
  standardsFromText,
  standardsToText,
} from "../src/lib/cms-content";

test("default editorial standards parse without explicit links", () => {
  const standards = parseStandards(JSON.stringify(DEFAULT_JOURNAL_STANDARDS));
  assert.equal(standards.length, 4);
  assert.equal(standards[0].title, "Peer-reviewed");
  assert.equal(standards[0].href, undefined);
});

test("editorial standards support optional link targets round-trip", () => {
  const text = [
    "Peer-reviewed | Reviewed by editors. | policies#peer-review",
    "Author-focused | Clear guidance. | authors",
    "Discoverable | Open archives. | current-issue",
    "Integrity-led | Ethics policies. | policies#ethics",
  ].join("\n");

  const standards = standardsFromText(text);
  assert.equal(standards.length, 4);
  assert.equal(standards[0].href, "policies#peer-review");
  assert.equal(standards[3].href, "policies#ethics");
  assert.equal(standardsToText(standards), text);

  const parsed = parseStandards(JSON.stringify(standards));
  assert.equal(parsed[2].href, "current-issue");
});
