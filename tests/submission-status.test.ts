import assert from "node:assert/strict";
import test from "node:test";
import {
  SUBMISSION_STATUSES,
  submissionStatusDescription,
  submissionStatusLabel,
  submissionStatusTone,
} from "../src/lib/submission-status";

test("every submission status has a label and description", () => {
  for (const status of SUBMISSION_STATUSES) {
    assert.ok(submissionStatusLabel(status).length > 0);
    assert.ok(submissionStatusDescription(status).length > 0);
  }
});

test("submission status tones map to the expected workflow groups", () => {
  assert.equal(submissionStatusTone("PUBLISHED"), "published");
  assert.equal(submissionStatusTone("DECLINED"), "declined");
  assert.equal(submissionStatusTone("COPYEDITING"), "accepted");
  assert.equal(submissionStatusTone("UNDER_REVIEW"), "review");
  assert.equal(submissionStatusTone("SUBMITTED"), "neutral");
});

test("unknown statuses fall back to a readable label", () => {
  assert.equal(submissionStatusLabel("SOMETHING_NEW"), "SOMETHING NEW");
});
