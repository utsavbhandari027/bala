# Bala Lab website

Astro site for the Bala Lab, Department of Agricultural Science and Plant Protection, Mississippi State University.

## Preview on your computer

Requires Node.js 22.12 or newer (`node -v` to check). On this machine (Ubuntu on WSL),
Node is installed system-wide, so no PATH setup is needed. From this folder:

    npm install      # first time only, or after package.json changes
    npm run dev

Open http://localhost:4321/bala/. Pages update automatically when you save a file.
The dev server runs in the background: `npx astro dev stop` stops it,
`npx astro dev status` checks it, and `npx astro dev logs` shows its output.
Do not use `sudo` with npm; it makes files root-owned and causes permission errors.
To build the final static site: `npm run build` (output goes to `dist/`).

## Journal articles (automatic)

Each profile's **Journal Articles** list combines the person's hand-entered `first_author_articles`,
their entries in `src/data/publications.yml`, and the newest articles fetched
automatically from their ORCID record (`links.orcid`). People without an ORCID iD show no
Journal Articles section, even if they have hand-entered papers.
Only the most recent are shown: 5 per member, 10 for the PI. The fetch runs on every deploy and on the 1st of each month. To refresh locally:

    npm run pubs

This rewrites `src/data/publications_auto.json`; commit it so the saved list stays current.

## Publishing

The live site is https://utsavbhandari027.github.io/bala/ — it rebuilds automatically
(≈1–2 min) on every push to `main` via `.github/workflows/deploy.yml`. To publish a change:

    git add -A
    git commit -m "Describe the change"
    git push

Small text edits can also be made directly on github.com (open the file → pencil icon → commit);
that triggers the same rebuild. Check progress under the repo's **Actions** tab.
If you move to a custom domain, set `site` to it and `base: '/'` in `astro.config.mjs`.

## Where content lives (no code editing needed)

| To change…            | Edit…                                                   |
|-----------------------|---------------------------------------------------------|
| A person              | `src/content/people/firstname-lastname.md` (copy `_template.md` for a new person) |
| A person's photo      | Put a square image in `public/img/people/` and set `photo: /img/people/<file>.jpg` |
| Publications          | `src/data/publications.yml`                             |
| Sponsors & donors     | `src/data/sponsors.yml` (logos go in `public/img/sponsors/`) |
| Research areas        | `src/data/research_areas.yml`                           |
| Projects              | `src/content/projects/*.md`                             |
| News                  | `src/content/news/YYYY-MM-DD-short-title.md`            |
| Open positions        | `src/data/openings.yml`, shown on Contact (`status: open` to show, optional `flyer`) |

Design tokens (colors, fonts, spacing) are at the top of `src/styles/global.css` — change the colors there to re-brand (e.g. to MSU maroon).
Anything marked `TODO`, "Placeholder", or "Sample" is stand-in content to replace.
