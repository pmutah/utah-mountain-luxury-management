/**
 * Has any branch fallen so far behind that its preview alias is serving old code?
 *
 * On 2026-11-08 `elite-rebuild` was **57 commits behind** `main` while
 * `https://elite-rebuild.wilhite-portfolio.pages.dev` answered 200 and ran the old build **against the
 * same KV store**. Anyone reaching that URL got a booking route that crashed with a Cloudflare 500 on a
 * malformed body, and host routes whose guards had already been tightened. Pushing the branch did not
 * help: no new preview deployment was created, so a pinned alias kept serving the old code until it was
 * deployed directly.
 *
 * That is invisible from source, invisible from the test suite, and invisible from a production check —
 * production was healthy the whole time. So it needs its own check.
 *
 * Read-only. The branch being deployed must not be behind origin/main. Other local
 * branches are reported and do not block the deploy: a diverged work checkout used to
 * make every production deploy fail even when main itself was current.
 *
 *   node scripts/check-branches.mjs
 *   node scripts/check-branches.mjs --max=2
 */
import { execFileSync } from 'node:child_process';

const MAX = Number(
  (process.argv.find((a) => a.startsWith('--max=')) ?? '').replace('--max=', '') || 0,
);

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

/** The branch that ships. Every other branch is compared against it. */
const SHIPPING = 'main';

let branches;
try {
  branches = git(['branch', '--format=%(refname:short)'])
    .split('\n')
    .map((name) => name.trim())
    .filter((name) => name && !name.startsWith('('));
} catch (err) {
  console.error(`could not list branches: ${err instanceof Error ? err.message : err}`);
  process.exit(1);
}

const head = git(['rev-parse', '--abbrev-ref', 'HEAD']);
let headBehind = 0;
try {
  headBehind = Number(git(['rev-list', '--count', `HEAD..origin/${SHIPPING}`]));
} catch {
  try {
    headBehind = Number(git(['rev-list', '--count', `HEAD..${SHIPPING}`]));
  } catch {
    headBehind = 0;
  }
}

/*
 * Only the branch about to deploy can stop the deploy. Other local branches are often
 * diverged work checkouts; failing the whole deploy because one of them is behind meant a
 * current `main` could not ship. They are still named, because a preview alias of an old
 * branch can keep serving old code against live data.
 */
const stale = [];
for (const branch of branches) {
  if (branch === head || branch === SHIPPING) continue;
  let behind;
  try {
    behind = Number(git(['rev-list', '--count', `${branch}..origin/${SHIPPING}`]));
  } catch {
    try {
      behind = Number(git(['rev-list', '--count', `${branch}..${SHIPPING}`]));
    } catch {
      continue;
    }
  }
  if (behind > MAX) stale.push(`${branch} is ${behind} commit${behind === 1 ? '' : 's'} behind ${SHIPPING}`);
}

if (stale.length > 0) {
  console.log('Other local branches are behind main. A preview alias for one can still be old:');
  for (const line of stale) console.log(`  - ${line}`);
  console.log('');
}

if (headBehind > MAX) {
  console.error(`${head} is ${headBehind} commit${headBehind === 1 ? '' : 's'} behind origin/${SHIPPING}.`);
  console.error('Update it before deploying. A deploy from here would publish older code.');
  console.error(`  git fetch origin && git merge --ff-only origin/${SHIPPING}`);
  process.exit(1);
}

console.log(`${head} is within ${MAX} commit${MAX === 1 ? '' : 's'} of origin/${SHIPPING}.`);
