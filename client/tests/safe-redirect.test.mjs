import test from "node:test";
import assert from "node:assert/strict";
import safeRedirect from "../src/utils/safeRedirect.js";

test("auth redirects allow only same-site paths", () => {
  assert.equal(safeRedirect("/orders/123"), "/orders/123");
  assert.equal(safeRedirect("https://attacker.example"), "/");
  assert.equal(safeRedirect("//attacker.example"), "/");
  assert.equal(safeRedirect("/\\attacker.example"), "/");
});
