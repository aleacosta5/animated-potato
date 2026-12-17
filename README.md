# IELTS GT Practice

A focused practice tool for the IELTS General Training test. It is not a full course or a mock-test platform: each
practice set is a short, original, IELTS-style exercise that you answer, submit and review against the evidence in
the text.

Reading, writing models and speaking prompts are available. Listening will follow in a separate pull request.

> Practice sets are mini sets, not full 40-question tests, and the score is a raw mark, not an IELTS band score.

## Features

- Library of reading practice sets, sorted and labelled by IELTS GT section (1: everyday life, 2: workplace, 3: general
  interest).
- Passage and questions side by side on wide screens; on phones a sticky switcher shows one at a time and keeps your
  place in each. Small, Medium and Large text size.
- Multiple choice, "Choose TWO", True/False/Not Given, and sentence-completion questions, with a progress count and
  a warning before submitting unanswered items.
- Marking in the browser after submit: total score, score by question type, and a per-question review showing your
  answer, the correct answer, an explanation and the supporting quotes. In new and saved results, select
  **Show evidence** to highlight a quote in the passage, then **Return to question** to resume where you left off.
- A **Needs review** filter on new and saved results that shows only incorrect, partly correct and unanswered
  questions, while keeping the full score. **All questions** is the default. Counts are by question number, so a
  "Choose TWO" item counts as two. When every answer is correct, the filter is replaced by a short message.

Completed reading attempts are saved in this browser only. Choose **Review** in Attempt history to revisit your
answers, explanations and evidence without creating a new attempt. If the original set or version is unavailable
or the answers no longer match the score, you can still see the saved marks. Review links (`#/history/<attempt-id>`)
require the attempt in the current browser. Use Attempt history to export a backup or import a
backup on another device. Import merges attempts and keeps existing entries; this project does not send responses to a
server. Backups containing typed answers use version 2. The app still imports version 1 backups.

Attempt history also shows marks and attempt counts by question type, separating the earliest saved attempt for each
set version from retries. Attempts whose answers cannot be reviewed are counted separately and excluded from accuracy.

Writing has original Task 1 letters (formal, semi-formal and informal) and Task 2 essays. Each task shows the prompt
first. When you are ready, reveal a model answer with its word count, a short note for each of the four public IELTS
writing criteria, and useful phrases taken from the answer. Writing is not saved or marked, and the model answers have
not been scored by an examiner.

Speaking has Part 1 everyday topics and Part 2 cue cards with linked Part 3 discussion questions. Each cue card has
a timer for 1 minute of preparation followed by up to 2 minutes of speaking. The site does not record, save or mark
speech; practise out loud and record yourself on your phone if you want to listen back.

## Tech stack

| Area | Choice |
|---|---|
| App | React 19, TypeScript, Vite |
| Content | JSON files validated with zod |
| Tests | Vitest, jsdom, Testing Library |
| Lint | oxlint |
| Hosting | GitHub Pages, deployed by GitHub Actions |

There is no backend or database. Content ships with the site, and marking happens in the browser.

## Getting started

Requires Node.js 24.15+ or 26+, the range supported by jsdom and Vitest. `.nvmrc` pins Node 24.

```sh
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173/).

| Script | Purpose |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm test` | Unit, content-validation and UI tests |
| `npm run lint` | oxlint, with warnings treated as errors |
| `npm run build` | Type-check and build the static site into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run check` | Lint, test and build, the same steps CI runs |

## Project structure

```text
src/
  content/
    reading/*.json   Practice sets (the question bank)
    writing/*.json   Writing prompts and model answers
    speaking/*.json  Speaking topics and cue cards
    schema.ts        zod schema: the content contract
    validate.ts      Content quality rules beyond the schema
    index.ts         Loads and validates every set at startup
    writing.ts       Writing schema, rules and loader
    speaking.ts      Speaking schema, rules and loader
  pages/             Reading, history, writing, speaking and not-found screens
  components/        Passage, question and results views
  scoring.ts         Marking rules
  router.ts          Hash router
.github/workflows/pages.yml   CI and Pages deployment
```

## How it works

- **Routing.** URLs use the hash (`#/`, `#/practice/<set-id>`, `#/writing`, `#/writing/<task-id>`, `#/speaking`,
  `#/speaking/<topic-id>`), and Vite builds with a relative base (`./`). Deep links therefore work from the Pages
  subpath without server rewrites.
- **Loading.** `src/content/index.ts` bundles every `reading/*.json` file at build time and checks it against the
  schema when the app starts. A set that fails stops the app with an error naming the file. The quality rules below
  run only in tests, so run `npm run check` before publishing content.
- **Marking.** Each question number is worth one mark. A "Choose TWO" item covers two numbers and earns one mark per
  correct option, in any order. Selecting more options than allowed scores zero for that item. Unanswered items score
  zero. True/False/Not Given distinguishes a contradiction from information the passage does not provide.
  Sentence completion earns one mark for a listed answer within the word limit. Capitalization and extra spacing are
  ignored, but spelling and punctuation must match. Words separated by spaces count individually; a hyphenated word
  counts as one.

## Adding a practice set

1. Create `src/content/reading/<set-id>.json`. The file name should match the set `id` (lowercase letters, digits and
   hyphens).
2. Follow the schema in `src/content/schema.ts`. See `community-centre-notices.json` for multiple choice and
   `tool-library-returns.json` for True/False/Not Given and sentence completion.
3. Run `npm test`, then try the set in `npm run dev`.

Content rules, enforced by the schema and by `src/content/validate.ts` (run through `npm test`):

- Set ids are unique across the library. Passage, paragraph, group and item ids are unique within a set.
- Question numbers run from 1 in order across the set. Choice items have exactly one correct option per number.
- Choice options are lettered A, B, C... in order, and option texts are unique. Answers are distinct existing options.
- Single-choice items have 3 or 4 options. "Choose TWO" items cover at least two numbers and offer at least two more
  options than answers.
- True/False/Not Given items use one question number and options A: True, B: False, C: Not Given. For Not Given,
  quote the relevant text and explain what it leaves unspecified.
- Sentence-completion items use one question number, `maxWords`, and an `answer` array of accepted phrases instead
  of options. Each accepted answer must fit the limit and occur in the cited evidence.
- Every item has an explanation and at least one evidence quote that references an existing paragraph and appears in
  it word for word (differences in whitespace and straight or curly quotation marks are ignored). For multi-answer
  items, each correct option needs a quote whose `supports` field names it.
- In sets with four or more single-choice items, no single letter is the answer to more than half of them.

Also:

- Write original material. Do not copy passages or questions from published IELTS tests or books.
- Increase `version` whenever passages, options, answers or evidence change. Saved attempts will rely on it. This is
  not checked automatically, and neither is the file name matching the `id`.
- Passing tests does not make a good question. Have someone answer each new set without the key and confirm each
  distractor is clearly wrong.

## Adding a writing task

1. Create `src/content/writing/<task-id>.json`. Use `missing-desk-parts.json` (Task 1) or `working-from-home.json`
   (Task 2) as a template.
2. Task 1 prompts have a `situation`, an `instruction` and exactly three `bullets`. Task 2 prompts have a `statement`
   and a `question`.
3. Run `npm test`. `src/content/writing.ts` checks that the model answer meets the word minimum (150 for Task 1, 250
   for Task 2), that there is exactly one note for each criterion (`task`, `coherence`, `lexical`, `grammar`), and that
   every useful phrase appears in the model answer.

Write original prompts and answers. Notes should describe what the answer does; do not claim a band score.

## Adding a speaking topic

Create `src/content/speaking/<topic-id>.json` and run `npm test`. A Part 1 topic (`"part": 1`) has 4 to 6
`questions`. A cue card (`"part": 2`) has a `cueCard` with a `task` starting "Describe", exactly three `bullets` and a
`finalPrompt` starting "and explain", plus 4 to 6 Part 3 `discussion` questions on the same theme. Every question ends
with a question mark, and no question may appear in more than one topic.

## Deployment

`.github/workflows/pages.yml` runs lint, tests and the build on every pull request and on pushes to `main`. Pushes to
`main` also deploy `dist/` to GitHub Pages.

One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**. To redeploy without a new
commit, run the workflow manually on `main` from the Actions tab.

The site is then available at `https://<owner>.github.io/<repo>/`.

Dependabot checks monthly. It groups npm minor and patch updates into one PR, opens npm major updates separately, and
groups all GitHub Actions updates.

## Contributor and review guidance

See [AGENTS.md](AGENTS.md) for repository conventions and lessons from PR review, including the regression-first
workflow. [Specialized reviewer profiles](.github/agents/README.md) cover storage, accessibility, content/scoring,
and tests/CI. They are opt-in and do not replace CI or Copilot PR review.

## Roadmap

1. Reading foundation: app, content model, one Section 1 set.
2. Saved attempts in the browser, history, and export/import of progress.
3. Reading sets for Sections 2 and 3: Museum Staff Notices and Mapping Shade in the City.
4. True/False/Not Given and sentence completion: Tool Library Returns.
5. Listening practice with audio and transcripts.
6. Writing: model Task 1 letters and Task 2 essays, with no automatic grading (6 tasks so far).
7. Speaking: common Part 1, 2 and 3 topics and questions, with a Part 2 timer (9 topics so far).
