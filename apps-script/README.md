# Submissions inbox and publishing desk

`Code.gs` runs under the **thespecimenreview@gmail.com** Google account. It does two jobs.

**Receiving submissions.** For every submission from the website it saves the Word file to the
Drive folder **Specimen Review Submissions**, adds a row to the **Submissions** tab of your Sheet,
emails you the details with the file attached, and emails the writer a confirmation.

**Publishing.** From the **Publish** tab of the same Sheet you can put accepted work on the website
without touching any code.

---

## Updating to this version (about 10 minutes, once)

### 1. Paste in the new code
1. Open your project at <https://script.google.com>.
2. Replace everything in `Code.gs` with this file, and save.

### 2. Make a GitHub key so the Sheet can publish
1. Signed in to GitHub, go to <https://github.com/settings/personal-access-tokens/new>.
2. **Token name:** Specimen Review publishing. **Expiration:** pick the longest option offered.
3. **Repository access:** *Only select repositories* → `tpsparklez/specimen-review`.
4. **Permissions → Repository permissions → Contents:** *Read and write*. Leave everything else alone.
5. Click **Generate token** and copy it. (GitHub only shows it once.)
6. Back in Apps Script, click the **gear (Project Settings)**, scroll to **Script properties**,
   click **Add script property**. Property: `GITHUB_TOKEN`. Value: paste the token. Save.

The key can only change this one website. Never paste it anywhere else. If it ever leaks, delete it on
GitHub and make a new one.

### 3. Run setup
In the function dropdown at the top, choose **setup** and click **Run**. Google will ask for a few new
permissions (Docs, and connecting to GitHub). Allow them.

Setup reorganizes the **Submissions** tab (your existing rows are kept), adds the **Publish** tab,
and turns on the Publish checkbox. It's safe to run again any time.

### 4. Update the web app
**Deploy → Manage deployments → pencil → Version: New version → Deploy.**
Use the pencil, not "New deployment", so the link on the website stays the same.

---

## Day to day

### Submissions tab
Every submission is one row. Use the **Status** dropdown as you read
(New → Reading → Maybe → Accepted / Declined). The colours let you scan the list at a glance.
You can fix typos in any cell, and use **Notes** for your own comments.

### Garden folders in Drive
Each garden has its own folder under **The Specimen Review Journal → Gardens**, with two folders inside,
for example **Astronomy Inbox** and **Astronomy Garden**. The Submissions tab decides where each file lives:

- A new submission lands in the Inbox of the garden the writer chose.
- **New, Reading, Maybe**: the file stays in (or goes back to) the Inbox.
- **Accepted, Published**: the file moves to the Garden folder. Typing a number on the Publish tab and
  ticking Publish do this too.
- **Declined, Withdrawn**: the file moves to **Declined and Withdrawn**, next to the Gardens folder.
- Change a row's **Discipline** and its file moves to that garden.

### Field Notes and the Field Notes Editor

Prose (Field Notes) goes to the garden the writer picks, like poems, and that garden's editors decide on it.
The **Field Notes** folder (beside Gardens) also holds a shortcut to every prose piece being read, whichever
garden it's in. Share that folder with the **Field Notes Editor** as a Commenter: they get an email for each
new piece with a link to the file, and the script lets them comment on it. Someone added later can comment on
the pieces already there within 10 minutes.

## Garden Editors and the Decisions sheets
Each garden folder also holds a small **Decisions** sheet (Astronomy Decisions, say). It lists every piece
in that garden's Inbox, with no writer names or emails. The Garden Editor picks **Accept** or **Decline**
and says whether they left **edits** as comments in the file.

Every 10 minutes the script checks all the Decisions sheets. When there's a new decision, you get an email
and it appears in the **Garden decision** column of your Log. Nothing moves until you set the Status.

To bring on a **Garden Editor** for Astronomy:
1. Share the whole **Astronomy** folder with them as a **Commenter**. They can read and comment on
   everything in the Inbox and the Garden folder, but can't change files.
2. Share **Astronomy Decisions** with them as an **Editor**, so they can use the dropdowns.

To bring on a **Garden Steward** for Astronomy, share only the **Astronomy Inbox** folder with them as a
**Commenter**. They read in the Inbox and leave comments in the files; they don't see the Decisions sheet,
so the editor's call doesn't sway them. (The script counts as an editor anyone who can edit the garden's
Decisions sheet, and everyone else the garden or its Inbox is shared with as a steward.)

## Steward Sheets
Within an hour of being shared on a garden, each steward gets their own sheet in **Gardens/Steward Sheets**,
named after them (**Mollie – Steward Sheet**) and shared with just them. One sheet covers every garden they
steward. It lists each piece being read there (number, titles, form, garden, received date, a link to the
file), and they choose a **Recommendation**: Accept, Accept with edits, Decline or Another garden, a
**Suggested garden** (for Uncatalogued pieces, or with Another garden), and **Notes**. The Date fills itself in. Above the table sits their tracker: count cards (pieces, pending
review, recommended to accept, acceptance rate), a bar showing how many they've reviewed, small Type and
Recommendation tables, and a chart of each. Sheets made before this layout update themselves, keeping
everything already filled in.

Every 10 minutes the script copies each recommendation into the **Stewards** column of that garden's
Decisions sheet ("Mollie: Accept with edits. Note: one typo in line 4", or "Mollie: Another garden, suggests
Botany"), so the editors see it next to the piece.

The Decisions sheets also show each writer's **Bio**, so editors can check its spelling and grammar and that
it's in the third person, and put any fixes in Notes. Running **setup** makes any missing Steward sheets straight away.

**Everyone a garden is shared with gets an email when new work arrives there:** a new submission in their
garden, or a piece you move into it by changing its Discipline. The email gives the number, the titles and
whether it's poetry or prose (never the writer's name). **Editors** (shared on the whole garden folder) get
links to the Inbox and the Decisions sheet. **Stewards** get a link to the Inbox and their Steward Sheet, and are
asked to leave comments in the file and choose a recommendation (or Another garden) in their sheet. For
Uncatalogued, both are asked which garden each piece belongs in.
Sharing a garden is all it takes to sign someone up, and unsharing stops the emails. Pieces moved in
together are sent as one email. To pause these emails for everyone, set `NOTIFY_GARDENERS` to `false`
near the top of the code.

Running **setup** makes any missing garden folders and files every submission in the Log where its row
says, so it's safe to run again if things get out of place.

### Publishing a piece
1. On the **Publish** tab, type the submission number (like `TSR-0004`) in the first empty row.
   The row fills in, the submission is marked Accepted, and a **draft** Google Doc appears in the
   **Specimen Review Drafts** folder.
2. Click **Open draft**. Delete everything except the one piece you're publishing (writers often
   send several poems in one file). Fix anything that needs fixing. Spacing and indents are kept.
3. Check the row: Title, Writer, Form, Discipline, Bio. Edit any cell to fix a typo.
4. Optional: set a **Publish date**. A future date (like your issue day) keeps the piece hidden on
   the site until that day. Leave it blank to publish today.
5. Tick **Publish**. The Status column says what happened, and **Page** links to the live page about a
   minute later.

**Several poems from one submission?** Use one row per poem: type the same submission number in
another row, change the Title, and trim that row's draft to the other poem.

**An email to the writer is drafted for you** the first time you publish a piece: a short note from
The Specimen Review saying it was reviewed and accepted, with a link to its page (or the date it will
appear, if it's scheduled). It waits in the journal's **Gmail Drafts**, so you can read it over, add
anything personal and click Send. The Status says so when it's there. Ticking Publish again to fix a typo
doesn't make another draft. To turn this off, set `DRAFT_ACCEPTANCE_EMAIL` to `false` near the top of
the code.

**Publishing also files the draft:** its Google Doc moves out of Drafts into its garden's **Garden** folder
(running **setup** does this for everything published earlier).

**Fixing a typo after publishing:** change the row or the draft, then tick **Publish** again. It
updates the same page.

**Italics and bold** in the draft aren't carried over; everything is published as plain text with its
spacing kept. If a piece needs italics, they can be added by hand on GitHub afterwards.

### Newsletter tab
Emails from the signup boxes on the home and Issues pages land here, one row each (signing up twice
doesn't add a duplicate).

**To send an announcement** (the **Send newsletter** tab):
1. In Gmail (as thespecimenreview@gmail.com), write the email: subject, text, links, pictures. Close it
   instead of sending, so it stays in **Drafts**.
2. On the **Send newsletter** tab, type the draft's exact subject in the first box.
3. Tick **Send a test to the journal's inbox** and check how it looks.
4. Tick **Send to all subscribers**. Everyone gets their own copy with an unsubscribe link, and the
   Status box says how many went out.

A free Gmail account can send about 100 emails a day from a script (20 are kept back for submissions),
so a long list goes out over a few days, automatically. Readers who click Unsubscribe are marked
Unsubscribed in the Newsletter tab and won't get the next one.

### If something goes wrong
The **Status** column explains it in plain words ("Not published: …"). The usual causes are a
missing GitHub key (step 2) or an empty draft.

## Limits
A free Gmail account can send about 100 emails a day from scripts. Each submission uses two
(one to you, one to the writer), so that's roughly 50 submissions a day.
