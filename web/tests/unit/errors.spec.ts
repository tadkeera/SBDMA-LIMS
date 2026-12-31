// Regression test for GAP-SHARED-FROMDBERROR-23514 (owner directive, 2026-12-31).
// A CHECK violation (SQLSTATE 23514) is a client input problem and must not surface as HTTP 500.
import { test, expect } from "@playwright/test";
import { toApiError } from "../../lib/server/errors";

test("23514 check_violation maps to 422, never 500", () => {
  const e = toApiError({ code: "23514", message: 'new row for relation "stability_protocols" violates check constraint "stability_protocols_study_type_check"' });
  expect(e.status).toBe(422);
  expect(e.code).toBe("CHECK_VIOLATION");
  expect(e.status).not.toBe(500);
});

test("the database message is not echoed for 23514", () => {
  const e = toApiError({ code: "23514", message: "violates check constraint secret_name" });
  expect(e.message).not.toContain("secret_name");
});

test("unknown SQLSTATE still maps to 500 (no regression)", () => {
  expect(toApiError({ code: "XX000", message: "boom" }).status).toBe(500);
});

test("named RPC codes still take precedence (no regression)", () => {
  expect(toApiError({ code: "42501", message: "FORBIDDEN_ROLE" }).status).toBe(403);
  expect(toApiError({ code: "P0001", message: "NOT_FOUND: x" }).status).toBe(404);
});
