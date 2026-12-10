# Repository guidance

## Scope and architecture

- Keep this a focused IELTS General Training practice tool. Deliver small, reviewable PRs.
- The app is static React/TypeScript/Vite, hosted under a GitHub Pages subpath. Preserve hash routing and the
  relative Vite base; do not assume server-side rewrites.
- Practice content lives in version-controlled JSON. Marking happens in the browser. Do not introduce a backend,
  accounts, remote response collection, or automatic writing evaluation without an explicit request.
- Read the current branch before applying these lessons. Guidance about storage and import/export applies when
  those features exist; it does not authorize adding them to an unrelated change.

## Feedback and regression tests

- Assess review feedback against the code; do not implement a suggestion just because a reviewer raised it.
- For each applicable behavioral finding, add or extend a focused regression test first. Run it against the
  unfixed implementation and confirm it fails for the reported reason, not a broken fixture or leaked mock.
  Then fix the cause and rerun the test to demonstrate that it passes.
- Prefer observable behavior over tests that assert implementation details. For races, control the interleaving
  with deferred promises or coordinated tabs; sequential successful operations alone do not prove concurrency safety.
- Cover relevant failure paths: unavailable/full storage, malformed data, partial completion, and delayed file reads.
  Restore mocks even when a test fails; keep fixtures independent of library sort order.
- Chain timed phases from the previous deadline, not the time a late callback runs. Browsers throttle background
  timers, so test a clock jump that skips intermediate ticks, including one past every phase. With user-event, fake
  only the timer APIs the component uses; faking `setTimeout` can hang interactions.
- Record the failing and passing commands/results in the review reply. If feedback cannot usefully be tested
  automatically, explain why and record a concrete manual check instead of claiming automated proof.
- Run the smallest relevant tests first, then `npm run check` (lint, tests, type-check and production build).
  Check keyboard flow and narrow layouts in a real browser when UI behavior changes.

## Browser state and persistence

- Treat browser storage and imported JSON as fallible, untrusted inputs. Validate versioned formats before writing.
  Reject blank text where meaningful content is required.
- Make ID-keyed lookups own-property-safe. Valid IDs such as `constructor` must not read inherited Object members.
- A read/modify/write of one shared localStorage value is not a cross-tab transaction. Preserve independent writes
  during saves and imports; do not claim atomicity from localStorage's synchronous API.
- Tabs still running an older build read the same storage. When a stored record gains a shape that old code cannot
  parse, write it under a new key or version so old tabs skip it, and test that old readers still load existing data.
- Export a fresh storage snapshot and use that same snapshot for both the file and reported count.
- Compare parsed timestamps, not datetime strings: fractional precision can differ between valid imports.
- Coalesce bursts of cross-tab storage events so bulk imports do not trigger a full history scan per record.
- Keep backup export and import limits compatible. Test realistic generated backups near the boundary, not just
  tiny fixtures, and keep processing bounded.
- Define what happens when import partially succeeds or overlaps clear, another import, or navigation. Surface errors,
  refresh any persisted partial results, and prevent pending work from undoing a confirmed destructive action.

## Accessibility and content

- When rendering removes the focused element, explicitly move focus to an appropriate new target. Cover navigation,
  submit, retry, confirmation and cancellation; skip unsolicited focus changes on initial load, including StrictMode.
- Verify the focused element is visible on mobile as well as inside independently scrolling desktop panels.
- Preserve marking rules: one mark per correct option, zero for over-selection, and zero for unanswered questions.
  Mini-set raw marks are not IELTS band scores.
- Keep passages/questions original. Evidence must be nonblank and match an existing paragraph; multi-answer items
  need evidence for each correct option. Increase the content version when passages, options, answers or evidence change.
- Automated schema/answer checks do not establish IELTS difficulty or distractor quality. Leave those judgments
  explicitly pending an independent human, blind-answer review.

## CI, deployment and review

- Align advertised Node support with direct dependency engine requirements, not only `.nvmrc`. CI uses `.nvmrc`.
- Distinguish build/test failures from deployment configuration failures. A Pages 404 can mean Pages was disabled;
  inspect the failed job and repository settings before reverting dependency updates or changing workflows.
- Follow the repository PR template and preserve unrelated author content.
- Request a Copilot review on every PR (`gh pr edit N --add-reviewer @copilot`) and on each push that addresses
  feedback. Wait for the review of the current head commit before reporting the PR ready.
- Specialized reviewers are in `.github/agents/`; see its README for scopes and usage. They supplement, rather than
  replace, Copilot review and regression tests. Run them selectively, not automatically on every change.
- Add concise, generally useful lessons here when feedback reveals a repeatable failure mode. Do not append a
  chronological review log or encode speculative feedback as a permanent rule.
