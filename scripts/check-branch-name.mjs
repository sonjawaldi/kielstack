// Job `branch-name` (.github/workflows/ci.yml): a pull request whose branch
// does not follow the ticket scheme (`feat-124`, `feat-123-a`) turns red at
// once, and the other jobs do not start.
//
// Taken over from the CRM repo (packages/shared/src/branch-name.ts and
// .github/scripts/branch-name.mjs, CRM ticket 65e2754d). kielstack cannot
// import the shared package, so the scheme check is copied here; keep both in
// step. Deliberate difference (Sonja, 28.12.2026): the sub-ticket suffix has
// at most two letters (a … zz), so `feat-124-text` is red. The CRM follows in
// its own ticket. Plain Node ESM without dependencies, so the job needs no `npm ci`.
//
// Input only via environment variables (never `${{ }}` inside `run:`, the
// branch name is chosen by whoever opens the PR):
//   EVENT_NAME     github.event_name
//   HEAD_REF       github.event.pull_request.head.ref
//   PR_CREATED_AT  github.event.pull_request.created_at
//
// Tested with `npm run test:scripts` (node --test).

import { pathToFileURL } from "node:url";

/** Branch prefix per ticket hashtag (#feature, #bug, #design, #plan). */
export const PREFIXES = ["feat", "bug", "design", "plan"];

/**
 * Cut-off of the transition rule: pull requests opened before it keep their
 * old branch names (`feat/…`, `fix/…`). It is the time the PR introducing this
 * check was merged into kielstack. Remove once those PRs are merged or closed.
 */
export const LEGACY_CUTOFF = "2026-12-29T00:00:00+01:00";

/** Branches that cannot follow the ticket scheme, exempt for good. */
export const EXEMPT_PREFIXES = ["dependabot/"];

const pattern = new RegExp(
  `^(?:${PREFIXES.join("|")})-[1-9][0-9]*(?:-[a-z]{1,2})?$`,
);

/**
 * Does a branch follow the scheme `<prefix>-<number>`, for sub-tickets with
 * one or two letters (`feat-124`, `feat-123-a`, `feat-123-ab`)? Review tickets
 * never get a branch, so `review-125` is wrong. No extra text
 * (`feat-124-text`, `feat-123-abc`), no upper case, no leading zero.
 *
 * @param {string} name
 * @returns {{ ok: true } | { ok: false; message: string }}
 */
export function checkBranchName(name) {
  if (pattern.test(name)) return { ok: true };
  return {
    ok: false,
    message:
      `Branch „${name}“ passt nicht zum Schema. Erwartet: feat-124 oder feat-123-a ` +
      `(Präfixe: ${PREFIXES.join(", ")}). Den richtigen Namen zeigt das Ticket im CRM.`,
  };
}

/**
 * @param {{ eventName?: string; headRef?: string; prCreatedAt?: string }} input
 * @returns {{ ok: boolean; reason: string }}
 */
export function decideBranchName({ eventName, headRef, prCreatedAt }) {
  // Only pull_request is checked. main, tags, manual starts and any other
  // event: nothing to check, but the job must end green (a skipped job would
  // skip every job that needs it).
  if (eventName !== "pull_request") {
    return {
      ok: true,
      reason: `${eventName || "unknown event"}: no branch check`,
    };
  }
  const name = headRef ?? "";
  if (EXEMPT_PREFIXES.some((p) => name.startsWith(p))) {
    return { ok: true, reason: `Branch „${name}“: Ausnahme (Dependabot)` };
  }
  const check = checkBranchName(name);
  if (check.ok)
    return { ok: true, reason: `Branch „${name}“ passt zum Schema` };
  const created = Date.parse(prCreatedAt ?? "");
  if (Number.isFinite(created) && created < Date.parse(LEGACY_CUTOFF)) {
    return {
      ok: true,
      reason: `Branch „${name}“ passt nicht zum Schema, der PR ist aber älter als der Stichtag (Übergangsregel)`,
    };
  }
  return { ok: false, reason: check.message };
}

// Run as a script in the workflow.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { ok, reason } = decideBranchName({
    eventName: process.env.EVENT_NAME,
    headRef: process.env.HEAD_REF,
    prCreatedAt: process.env.PR_CREATED_AT,
  });
  // Workflow commands: keep the text on one line, `%` and newlines escaped.
  const text = reason
    .replace(/%/g, "%25")
    .replace(/\r/g, "%0D")
    .replace(/\n/g, "%0A");
  console.log(ok ? `::notice::${text}` : `::error::${text}`);
  process.exitCode = ok ? 0 : 1;
}
