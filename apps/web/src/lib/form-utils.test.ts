import assert from "node:assert/strict";
import test from "node:test";

import { extractValidationIssues, formatMutationError } from "./form-utils";

test("extractValidationIssues prefers structured validation data", () => {
  const error = Object.assign(new Error("ignored"), {
    data: {
      zodIssues: [
        {
          path: ["primaryEmail"],
          message: "Enter a valid email address.",
          code: "invalid_string",
        },
      ],
    },
  });

  const issues = extractValidationIssues(error);
  assert.equal(issues.length, 1);
  assert.deepEqual(issues[0]?.path, ["primaryEmail"]);
});

test("formatMutationError returns a short summary for multiple field issues", () => {
  const error = Object.assign(new Error("ignored"), {
    data: {
      zodIssues: [
        { path: ["primaryEmail"], message: "Invalid email", code: "invalid_string" },
        { path: ["address", "street"], message: "Street is required.", code: "too_small" },
      ],
    },
  });

  assert.equal(formatMutationError(error), "Please fix 2 highlighted fields and try again.");
});

test("formatMutationError falls back to serialized message issues", () => {
  const error = new Error(JSON.stringify([
    {
      path: ["address", "country"],
      message: "Country must be a 2-letter code.",
      code: "too_small",
    },
  ]));

  assert.equal(formatMutationError(error), "Country: Country must be a 2-letter code");
});
