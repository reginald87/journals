import assert from "node:assert/strict";
import test from "node:test";
import { normalizeStorageKey } from "../src/lib/storage";

test("normalizes storage keys and removes traversal segments", () => {
  assert.equal(normalizeStorageKey("submissions/abc/manuscript.pdf"), "submissions/abc/manuscript.pdf");
  assert.equal(normalizeStorageKey("..\\submissions\\..\\..\\secret.pdf"), "submissions/secret.pdf");
  assert.equal(normalizeStorageKey("/submissions//abc/./file.pdf"), "submissions/abc/file.pdf");
});
