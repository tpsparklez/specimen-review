# The Specimen Review

A poetry journal for the STEM disciplines.

**Live site:** [thespecimenreview.org](https://thespecimenreview.org)

## About

The Specimen Review publishes poetry inspired by science, with each poem organized by the scientific discipline it engages with. The journal is a space where scientists, students, and writers can explore research, discovery, and the natural world through creative writing.

Founded in 2025 by Tessa Schauermann, who serves as editor-in-chief alongside a small team of editors and artists.

## Built With

- HTML, CSS, and a little JavaScript (no build step)
- Google Apps Script for the submissions inbox
- Typefaces: Courier Prime and IM Fell English (SIL Open Font License), self-hosted in `fonts/`
- [Browser Sync](https://browsersync.io/) for live local preview

## Running Locally

1. Clone the repository:
   ```bash
   git clone https://github.com/tpsparklez/specimen-review.git
   cd specimen-review
   ```
2. Install Browser Sync (requires [Node.js](https://nodejs.org/)):
   ```bash
   npm install -g browser-sync
   ```
3. Start a local server that reloads as you edit:
   ```bash
   browser-sync start --server --files "**/*.html, css/*.css, js/*.js"
   ```

## Publishing from the Sheet (the easy way)

Accepted work can be published straight from the **Publish** tab of the submissions Sheet:
type the submission number, trim the draft Google Doc it makes, and tick **Publish**.
See [`apps-script/README.md`](apps-script/README.md).

## Publishing a new poem by hand

1. Copy `poems/_template.html`, rename it (e.g. `poems/my-new-poem.html`), and paste the poem in.
   Spacing and line breaks are kept exactly as typed.
2. Add one line for it to `js/poems.js`.
3. Add its address to `sitemap.xml` so Google finds it, e.g.
   `<url><loc>https://thespecimenreview.org/poems/my-new-poem.html</loc></url>`

The home page, the Garden, and the discipline page all update from that list.

## Publishing a field note (short prose)

Same steps, but copy `field-notes/_template.html` instead, put each paragraph in its own `<p>`,
and add `form: "fiction"` (or `"nonfiction"`) to its line in `js/poems.js`.

## Submissions inbox

The submission form emails the editor, saves each manuscript to Google Drive, and logs it in a
Google Sheet. One-time setup is in [`apps-script/README.md`](apps-script/README.md).

## Submissions

Interested in submitting your work? Visit [thespecimenreview.org](https://thespecimenreview.org) for submission guidelines.

## Contact

Tessa Schauermann, Founder & Editor-in-Chief
