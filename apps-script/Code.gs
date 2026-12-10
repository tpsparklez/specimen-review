/**
 * The Specimen Review — submission inbox
 *
 * Receives submissions from submit.html, then:
 *   1. saves the manuscript to a Google Drive folder,
 *   2. adds a row to a Google Sheet (your submissions log),
 *   3. emails the editor, with the manuscript attached,
 *   4. emails the poet a confirmation.
 *
 * Setup steps are in apps-script/README.md.
 */

const EDITOR_EMAIL = "thespecimenreview@gmail.com";
const FOLDER_NAME  = "Specimen Review Submissions";
const SHEET_NAME   = "Specimen Review Submissions Log";
const MAX_BYTES    = 10 * 1024 * 1024; // 10 MB
const SEND_CONFIRMATION_TO_POET = true;
const TREE_IMAGE   = "https://thespecimenreview.org/images/tree-email.png";

const HEADERS = ["Received", "Number", "Name", "Email", "Discipline", "Titles",
                 "Simultaneous", "Bio", "File", "Status"];

/** Run this once from the editor. It creates the folder and sheet and asks for permission. */
function setup() {
    const sheet = getSheet_();
    const folder = getFolder_();
    Logger.log("Sheet: " + sheet.getParent().getUrl());
    Logger.log("Folder: " + folder.getUrl());
}

/** Visiting the web app URL in a browser shows this, so you can check it's live. */
function doGet() {
    return ContentService.createTextOutput("The Specimen Review submission inbox is running.");
}

function doPost(e) {
    try {
        const data = JSON.parse(e.postData.contents);

        // Spam trap: bots fill hidden fields. Pretend it worked and do nothing.
        if (data.website) return json_({ ok: true, id: "TSR-0000" });

        const name = clean_(data.name, 200);
        const email = clean_(data.email, 200);
        const titles = clean_(data.titles, 500);
        const discipline = clean_(data.discipline, 100);
        const bio = clean_(data.bio, 1000);
        const simultaneous = data.simultaneous ? "Yes" : "No";

        if (!name || !titles || !discipline) throw new Error("Some required fields are empty.");
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("The email address isn't valid.");
        if (!data.file || !data.file.data) throw new Error("No file was attached.");
        if (!/\.(pdf|docx?)$/i.test(data.file.name)) throw new Error("The file must be a PDF or Word document.");

        const bytes = Utilities.base64Decode(data.file.data);
        if (bytes.length > MAX_BYTES) throw new Error("The file is larger than 10 MB.");

        // Lock so two people submitting at once don't get the same number.
        const lock = LockService.getScriptLock();
        lock.waitLock(30000);
        let id, fileUrl, blob;
        try {
            const sheet = getSheet_();
            id = "TSR-" + String(sheet.getLastRow()).padStart(4, "0");

            const extension = data.file.name.split(".").pop().toLowerCase();
            const fileName = `${id} - ${name} - ${titles}`.replace(/[\\/:*?"<>|]/g, "").slice(0, 150) + "." + extension;
            blob = Utilities.newBlob(bytes, data.file.type, fileName);
            fileUrl = getFolder_().createFile(blob).getUrl();

            sheet.appendRow([new Date(), id, name, email, discipline, titles, simultaneous, bio, fileUrl, "New"]);
        } finally {
            lock.releaseLock();
        }

        // Email to the editor. Hitting "Reply" goes straight to the poet.
        MailApp.sendEmail({
            to: EDITOR_EMAIL,
            replyTo: email,
            name: "Specimen Review Submissions",
            subject: `New submission ${id}: ${titles} (${discipline})`,
            htmlBody: `
                <div style="font-family: Courier New, monospace; font-size: 14px; color: #1E2620;">
                    <p><strong>${esc_(id)}</strong> arrived ${esc_(new Date().toLocaleString("en-US", { timeZone: Session.getScriptTimeZone() }))}.</p>
                    <table cellpadding="4">
                        <tr><td><em>Name</em></td><td>${esc_(name)}</td></tr>
                        <tr><td><em>Email</em></td><td>${esc_(email)}</td></tr>
                        <tr><td><em>Discipline</em></td><td>${esc_(discipline)}</td></tr>
                        <tr><td><em>Titles</em></td><td>${esc_(titles)}</td></tr>
                        <tr><td><em>Simultaneous</em></td><td>${simultaneous}</td></tr>
                        <tr><td valign="top"><em>Bio</em></td><td>${esc_(bio) || "(none)"}</td></tr>
                    </table>
                    <p>The manuscript is attached and saved in Drive: <a href="${fileUrl}">open file</a>.</p>
                    <p>Reply to this email to write back to ${esc_(name)}.</p>
                </div>`,
            attachments: [blob]
        });

        if (SEND_CONFIRMATION_TO_POET) {
            const firstName = name.split(" ")[0];
            MailApp.sendEmail({
                to: email,
                replyTo: EDITOR_EMAIL,
                name: "The Specimen Review",
                subject: `Your work arrived safely (${id})`,
                body:
`Dear ${firstName},

Thank you so much for sending your work to The Specimen Review. It arrived safely, and we're really glad you thought of us.

  ${titles}
  Discipline: ${discipline}
  Submission number: ${id}

Every submission is read with care by a real person. You'll hear from us within 1–2 weeks. If your work finds a home somewhere else in the meantime, congratulations! Just reply to this email to let us know.

Until then, you're welcome to wander the Garden: https://thespecimenreview.org/garden.html

With warmth,
The Specimen Review`,
                htmlBody: confirmationHtml_(firstName, titles, discipline, id)
            });
        }

        return json_({ ok: true, id: id });
    } catch (err) {
        console.error(err);
        return json_({ ok: false, error: String(err.message || err) });
    }
}

// ---------- the poet's confirmation email ----------

function confirmationHtml_(firstName, titles, discipline, id) {
    // A plain email, like a normal one you'd write, with the tree underneath.
    return `
<div>
<p>Dear ${esc_(firstName)},</p>
<p>Thank you so much for sending your work to The Specimen Review. It arrived safely, and we're really glad you thought of us.</p>
<p style="margin-left:24px;">
  ${esc_(titles)}<br>
  Discipline: ${esc_(discipline)}<br>
  Submission number: ${esc_(id)}
</p>
<p>Every submission is read with care by a real person. You'll hear from us within 1&ndash;2 weeks. If your work finds a home somewhere else in the meantime, congratulations! Just reply to this email to let us know.</p>
<p>Until then, you're welcome to <a href="https://thespecimenreview.org/garden.html">wander the Garden</a>.</p>
<p>With warmth,<br>The Specimen Review<br><a href="https://thespecimenreview.org">thespecimenreview.org</a></p>
<p><a href="https://thespecimenreview.org"><img src="${TREE_IMAGE}" width="60" alt="The Specimen Review tree" style="border:0;width:60px;height:auto;"></a></p>
</div>`;
}

// ---------- helpers ----------

function getSheet_() {
    const props = PropertiesService.getScriptProperties();
    let id = props.getProperty("SHEET_ID");
    let spreadsheet = id ? SpreadsheetApp.openById(id) : null;
    if (!spreadsheet) {
        spreadsheet = SpreadsheetApp.create(SHEET_NAME);
        const sheet = spreadsheet.getSheets()[0];
        sheet.appendRow(HEADERS);
        sheet.setFrozenRows(1);
        sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
        props.setProperty("SHEET_ID", spreadsheet.getId());
    }
    return spreadsheet.getSheets()[0];
}

function getFolder_() {
    const props = PropertiesService.getScriptProperties();
    const id = props.getProperty("FOLDER_ID");
    if (id) return DriveApp.getFolderById(id);
    const folder = DriveApp.createFolder(FOLDER_NAME);
    props.setProperty("FOLDER_ID", folder.getId());
    return folder;
}

function clean_(value, max) {
    return String(value || "").trim().slice(0, max);
}

function esc_(text) {
    return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function json_(obj) {
    return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
