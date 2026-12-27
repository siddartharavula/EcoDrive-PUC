import assert from "node:assert/strict";
import test from "node:test";
import { canOpen, navigation } from "../src/navigation.js";

test("recovery is public and every signed-in role can change its password", () => {
  assert.ok(canOpen("/forgot-password", null));
  assert.equal(canOpen("/change-password", null), false);
  for (const role of ["user", "admin", "police", "puc_updater"]) {
    assert.ok(canOpen("/change-password", role));
  }
});

test("visitors can open the homepage and testing centres", () => {
  for (const path of ["/", "/insights/centres"]) assert.equal(canOpen(path, null), true);
  for (const path of ["/track", "/upload", "/overdue", "/insights/report", "/insights/assistant",
    "/insights/audit", "/insights/history", "/insights/verify", "/insights/inbox"]) {
    assert.equal(canOpen(path, null), false, path);
  }
});

test("protected links respect the account role", () => {
  const restricted = {
    "/track": ["user", "admin"],
    "/upload": ["puc_updater", "admin"],
    "/overdue": ["police", "admin"],
    "/insights/history": ["user", "admin"],
    "/insights/inbox": ["user", "admin"],
    "/insights/audit": ["puc_updater", "admin"],
  };
  for (const role of ["user", "admin", "police", "puc_updater"]) {
    for (const [path, allowed] of Object.entries(restricted)) {
      assert.equal(canOpen(path, role), allowed.includes(role), role + " " + path);
    }
    for (const link of navigation({role})) assert.ok(canOpen(link.to, role));
  }
});

test("login return paths are limited to known application routes", () => {
  for (const path of ["https://example.org", "//example.org", "/unknown", "constructor"]) {
    assert.equal(canOpen(path, "admin"), false);
  }
});
