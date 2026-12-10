# Repository reviewers

These are opt-in [Copilot custom agent profiles](https://docs.github.com/en/copilot/reference/custom-agents-configuration),
not GitHub Actions jobs or automatic PR reviews. They inherit the selected model; no model is pinned.

| Agent | Review scope |
|---|---|
| `storage-reviewer` | Persistence, import/export, cross-tab races, size limits and partial-failure recovery |
| `accessibility-reviewer` | Keyboard focus, navigation, confirmations, announcements and narrow layouts |
| `content-scoring-reviewer` | Content validation, evidence, marking and fixture assumptions |
| `test-ci-reviewer` | Regression proof, async/boundary tests, dependency engines and deployment diagnosis |

Select an agent in a client that supports repository custom agents, or ask Copilot to use the named reviewer.
Give it a PR/diff and a bounded objective, for example:

> Use storage-reviewer to review this PR's import and clear flows. Report reproducible data-loss bugs and the tests
> that should catch them; do not change files.

Profiles allow read, search and shell execution for inspection and existing test commands. They do not enable editing
or agent delegation; their instructions also forbid commits, pushes and repository-setting changes. Shell access is
not a read-only sandbox, so the reviewer must keep commands non-destructive. Browser tools are not enabled by these
profiles; the implementing session must perform any requested visual checks.

Reviewers report evidence and proposed regressions. The implementing session assesses applicability, writes the
regression first, demonstrates the expected failure, fixes the cause, and records the passing result in its review reply.
For non-executable feedback, document the manual check and limitation. Do not create meaningless tests for prose edits.

Use only the relevant reviewer(s), not the whole roster by default. These profiles do not replace Copilot PR review,
the existing CI checks, or human review of IELTS difficulty and distractor quality. When feedback reveals a reusable
lesson, update the relevant profile and `AGENTS.md` concisely rather than copying the entire discussion.
