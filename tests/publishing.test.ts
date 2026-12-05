import assert from "node:assert/strict";
import test from "node:test";
import {
  articleFileHref,
  doiUrl,
  isPubliclyVisible,
  isScheduledPublication,
  normalizeDoi,
} from "../src/lib/publishing";
import {
  buildStorageKey,
  fileExtension,
  isAllowedUpload,
  safeFileName,
} from "../src/lib/uploads";

test("DOI values are normalized to their bare identifier", () => {
  assert.equal(normalizeDoi(" 10.5555/ABC.123 "), "10.5555/ABC.123");
  assert.equal(normalizeDoi("doi: 10.5555/ABC.123"), "10.5555/ABC.123");
  assert.equal(normalizeDoi("https://doi.org/10.5555/ABC.123"), "10.5555/ABC.123");
  assert.equal(normalizeDoi("https://dx.doi.org/10.5555/ABC.123"), "10.5555/ABC.123");
  assert.equal(normalizeDoi(""), null);
});

test("DOI links are generated from normalized identifiers", () => {
  assert.equal(doiUrl("https://doi.org/10.5555/ABC.123"), "https://doi.org/10.5555/ABC.123");
  assert.equal(doiUrl(""), null);
});

test("publication dates distinguish scheduled, live, and unscheduled records", () => {
  const now = new Date("2026-12-05T12:00:00Z");
  assert.equal(isScheduledPublication(new Date("2026-12-06T12:00:00Z"), now), true);
  assert.equal(isScheduledPublication(new Date("2026-12-05T12:00:00Z"), now), false);
  assert.equal(isPubliclyVisible(new Date("2026-12-05T12:00:00Z"), now), true);
  assert.equal(isPubliclyVisible(new Date("2026-12-06T12:00:00Z"), now), false);
  assert.equal(isPubliclyVisible(null, now), true);
});

test("article files use stored files for internal keys and direct links for URLs", () => {
  assert.equal(articleFileHref({ id: "file_1", storageKey: "articles/a.pdf" }), "/api/article-files/file_1");
  assert.equal(articleFileHref({ id: "file_1", storageKey: "https://example.com/a.pdf" }), "https://example.com/a.pdf");
});

test("upload helpers sanitize names, detect extensions, and build keys", () => {
  assert.equal(fileExtension("Manuscript.FINAL.PDF"), "pdf");
  assert.equal(isAllowedUpload("Manuscript.PDF", ["pdf", "docx"]), true);
  assert.equal(isAllowedUpload("Manuscript.exe", ["pdf", "docx"]), false);
  assert.equal(safeFileName("../../My Paper: Final?.pdf"), "My-Paper-Final.pdf");
  assert.equal(
    buildStorageKey("articles", "article_1", "pdf", "Final Paper.pdf", 123),
    "articles/article_1/pdf/123-Final-Paper.pdf",
  );
});
