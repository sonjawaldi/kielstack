import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import {
  checkBranchName,
  decideBranchName,
  LEGACY_CUTOFF,
} from "./check-branch-name.mjs";

const after = new Date(Date.parse(LEGACY_CUTOFF) + 60_000).toISOString();
const before = new Date(Date.parse(LEGACY_CUTOFF) - 60_000).toISOString();
const pr = (headRef, prCreatedAt = after) =>
  decideBranchName({ eventName: "pull_request", headRef, prCreatedAt });

// Table from CRM ticket 65e2754d.
const good = [
  "feat-124",
  "bug-125",
  "design-7",
  "plan-126",
  "feat-123-a",
  "feat-123-ab",
  "feat-123-zz",
];
const bad = [
  "feat/one-ticket-per-agent",
  "feat_124",
  "Feat-124",
  "124",
  // Review round 1: extra text after the number must be red (at most two
  // letters for sub-tickets, deliberately stricter than the CRM).
  "feat-124-text",
  "feat-124-kacheln",
  "feat-123-abc",
  "feat-123-A",
  "feat-124-kanban-kacheln",
  "review-125",
  "crm/622d2d8b-workspace",
  "fix/a11y",
  "feat-0124",
  "feat-",
  "",
];

for (const name of good) {
  test(`passes: ${name}`, () => {
    assert.deepEqual(checkBranchName(name), { ok: true });
    assert.equal(pr(name).ok, true);
  });
}

for (const name of bad) {
  test(`fails: ${name || "(empty)"}`, () => {
    assert.equal(checkBranchName(name).ok, false);
    assert.equal(pr(name).ok, false);
  });
}

test("the message names the branch and the expected scheme in German", () => {
  const { reason } = pr("feat/kacheln");
  assert.equal(
    reason,
    "Branch „feat/kacheln“ passt nicht zum Schema. Erwartet: feat-124 oder feat-123-a " +
      "(Präfixe: feat, bug, design, plan). Den richtigen Namen zeigt das Ticket im CRM.",
  );
});

test("PRs opened before the cut-off keep their old names", () => {
  assert.equal(pr("crm/622d2d8b-workspace", before).ok, true);
  assert.equal(pr("feat/logo-einfarbig", before).ok, true);
  assert.equal(pr("feat/logo-einfarbig", after).ok, false);
  // Unknown creation date: no exception.
  assert.equal(pr("feat/logo-einfarbig", "").ok, false);
  assert.equal(pr("feat/logo-einfarbig", undefined).ok, false);
});

test("Dependabot branches pass, look-alikes do not", () => {
  assert.equal(pr("dependabot/npm_and_yarn/x").ok, true);
  assert.equal(pr("dependabot-npm").ok, false);
  assert.equal(pr("Dependabot/npm_and_yarn/x").ok, false);
});

test("push, tags and manual runs end green without a check", () => {
  for (const eventName of ["push", "workflow_dispatch", undefined]) {
    assert.equal(
      decideBranchName({ eventName, headRef: "" }).ok,
      true,
      String(eventName),
    );
  }
  // Tag push: event `push`, no head ref.
  assert.equal(
    decideBranchName({ eventName: "push", headRef: undefined }).ok,
    true,
  );
});

test("only pull_request is checked, other PR events end green", () => {
  for (const eventName of [
    "pull_request_review",
    "pull_request_review_comment",
    "pull_request_target",
  ]) {
    assert.equal(
      decideBranchName({ eventName, headRef: "bad", prCreatedAt: after }).ok,
      true,
      eventName,
    );
  }
  assert.equal(
    decideBranchName({
      eventName: "pull_request",
      headRef: "bad",
      prCreatedAt: after,
    }).ok,
    false,
  );
});

test("workflow triggers: every tag (also with a slash), no skipped branch-name job", () => {
  const ci = readFileSync(
    fileURLToPath(new URL("../.github/workflows/ci.yml", import.meta.url)),
    "utf8",
  );
  // "*" does not match a slash, so release/v1.0 would start no job at all.
  assert.match(ci, /^\s+tags: \["\*\*"\]$/m);
  assert.match(ci, /^\s+branches: \[main\]$/m);
  assert.match(ci, /^\s+pull_request:$/m);
  assert.match(ci, /^\s+workflow_dispatch:$/m);
  const job = ci.slice(ci.indexOf("  branch-name:"), ci.indexOf("  test:"));
  assert.doesNotMatch(job, /^\s+if:/m);
  for (const name of ["test", "build"]) {
    const block = ci.slice(ci.indexOf(`  ${name}:\n`));
    assert.match(block, /needs: branch-name/, name);
  }
});

test("as a script: exit code and workflow command", () => {
  const script = fileURLToPath(
    new URL("./check-branch-name.mjs", import.meta.url),
  );
  const run = (env) => {
    try {
      return {
        code: 0,
        out: execFileSync(process.execPath, [script], {
          env: { ...process.env, ...env },
          encoding: "utf8",
        }),
      };
    } catch (e) {
      return { code: e.status, out: e.stdout };
    }
  };
  const red = run({
    EVENT_NAME: "pull_request",
    HEAD_REF: "feat/x",
    PR_CREATED_AT: after,
  });
  assert.equal(red.code, 1);
  assert.match(red.out, /^::error::Branch „feat\/x“/m);
  const green = run({
    EVENT_NAME: "pull_request",
    HEAD_REF: "feat-1",
    PR_CREATED_AT: after,
  });
  assert.equal(green.code, 0);
  assert.match(green.out, /^::notice::/m);
  const push = run({ EVENT_NAME: "push", HEAD_REF: "", PR_CREATED_AT: "" });
  assert.equal(push.code, 0);
  // A name full of shell and workflow syntax is only data.
  const evil = run({
    EVENT_NAME: "pull_request",
    HEAD_REF: 'x";$(touch /tmp/pwn)\n::warning::y',
    PR_CREATED_AT: after,
  });
  assert.equal(evil.code, 1);
  assert.equal(evil.out.trim().split("\n").length, 1);
});
