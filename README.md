# IELTS GT Reading Practice

A focused practice tool for the IELTS General Training Reading test. Practice sets are original, IELTS-style
exercises stored as version-controlled JSON and marked in the browser. The site is static and deploys to GitHub Pages.

These are mini practice sets, not full tests, and scores are raw marks rather than IELTS band scores.

## Development

Requires Node.js 24 or later.

```sh
npm install
npm run dev      # local dev server
npm test         # unit, content and UI tests
npm run lint
npm run build    # production build in dist/
```

## Adding a practice set

Add a JSON file to `src/content/reading/`. The schema is defined in `src/content/schema.ts`.

- Each item covers one or more question numbers. A "Choose TWO" item covers two numbers and earns one mark per correct
  option, in any order. Selecting more options than allowed scores zero.
- Question numbers must run from 1 in order across the set.
- Every item needs an explanation and at least one evidence quote copied exactly from a passage paragraph. For
  multi-answer items, mark which correct option each quote `supports`.
- Increase `version` whenever passages, options, answers or evidence change.

`npm test` runs the content rules in `src/content/validate.ts`. Passing tests does not guarantee a good question:
have someone answer each new set without the key and confirm each distractor is clearly wrong.

## Deployment

`.github/workflows/pages.yml` runs lint, tests and the build on pull requests and pushes to `main`, and deploys `main`
to GitHub Pages. Before the first deployment, set **Settings → Pages → Build and deployment → Source** to
**GitHub Actions**.
