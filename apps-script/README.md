# Turning on online submissions

The form on `submit.html` sends each submission to a small Google Apps Script that runs under the
**thespecimenreview@gmail.com** account. For every submission it:

- saves the manuscript in a Drive folder called **Specimen Review Submissions**
- adds a row to a Google Sheet called **Specimen Review Submissions Log** (your tracker; there's a Status column)
- emails you the details with the manuscript attached (hit Reply to answer the poet)
- emails the poet a confirmation with their submission number (turn off with `SEND_CONFIRMATION_TO_POET = false`)

It's free. One-time setup takes about five minutes.

## Setup

1. Sign in to Google as **thespecimenreview@gmail.com** and go to <https://script.google.com>.
2. Click **New project**. Rename it "Specimen Review Submissions".
3. Delete what's in `Code.gs` and paste in everything from `apps-script/Code.gs` in this repo. Save.
4. In the function dropdown at the top, choose **setup** and click **Run**.
   Google will ask for permission (Drive, Sheets, Gmail). Click through; if you see
   "Google hasn't verified this app", choose **Advanced → Go to Specimen Review Submissions**.
   This is expected for your own scripts.
5. Click **Deploy → New deployment**. Click the gear and pick **Web app**. Set:
   - *Execute as:* **Me**
   - *Who has access:* **Anyone**
   Click **Deploy** and copy the **Web app URL** (it ends in `/exec`).
6. Open `js/submit.js` and paste that URL between the quotes:
   ```js
   const SUBMIT_URL = "https://script.google.com/macros/s/....../exec";
   ```
7. Commit and push. Send yourself a test submission.

Until step 6 is done, the form still works: it opens an email to you with the details filled in.

## If you change Code.gs later

Go to **Deploy → Manage deployments**, click the pencil, choose **Version: New version**, and **Deploy**.
The URL stays the same, so you don't need to touch `submit.js`.

## Limits

A free Gmail account can send about 100 emails a day from scripts. Each submission uses two
(one to you, one to the poet), so that's roughly 50 submissions a day.
