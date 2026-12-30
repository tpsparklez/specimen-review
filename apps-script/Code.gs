/**
 * The Specimen Review — submissions inbox and publishing desk
 *
 * 1. Receives submissions from submit.html: saves the Word file to Drive,
 *    adds a row to the "Submissions" tab of your Sheet, emails you, and
 *    emails the writer a confirmation.
 * 2. Publishes accepted work from the "Publish" tab of the same Sheet:
 *    type a submission number, trim the draft Google Doc it makes,
 *    tick Publish, and the page goes live on thespecimenreview.org.
 *
 * Setup steps are in apps-script/README.md.
 */

// ---------- Settings ----------

const EDITOR_EMAIL = "thespecimenreview@gmail.com";
const FOLDER_NAME  = "Specimen Review Submissions";
const DRAFTS_NAME  = "Specimen Review Drafts";
const GARDENS_NAME  = "Gardens";               // one folder per garden, each with an Inbox and a Garden
const DECLINED_NAME = "Declined and Withdrawn"; // sits next to the Gardens folder
const SHEET_NAME   = "Specimen Review Submissions Log";
const MAX_BYTES    = 10 * 1024 * 1024; // 10 MB
const SEND_CONFIRMATION_TO_POET = true;
const DRAFT_ACCEPTANCE_EMAIL = true;      // the first time a piece is published, put an email to its writer in Gmail Drafts
const DRAFT_DECLINE_EMAIL = true;         // when a submission's Status is Declined, put a kind note to its writer in Gmail Drafts (never sent for you)
const TREE_IMAGE   = "https://thespecimenreview.org/images/tree-email.png";

const GITHUB_REPO   = "tpsparklez/specimen-review";
const GITHUB_BRANCH = "main";
const SITE          = "https://thespecimenreview.org/";

// Columns, by name. You can drag columns around in the Sheet; the script finds them by their header.
const SUBMISSION_COLUMNS = ["Received", "Number", "Status", "Name", "Email", "Form", "Discipline",
                            "Titles", "Bio", "Simultaneous", "File", "Notes", "Garden decision", "Instagram OK"];
const PUBLISH_COLUMNS    = ["Submission no.", "Title", "Writer", "Form", "Discipline", "Bio",
                            "Draft", "Publish date", "Publish", "Status", "Page"];

// Each garden's Decisions sheet: what its Garden Editor sees and fills in.
const DECISION_COLUMNS = ["Number", "Titles", "Form", "Received", "File", "Decision", "Edits left?", "Notes", "Stewards", "Bio"];
const DECISIONS        = ["Accept", "Decline"];

// Each garden's colors on the website (light, ink), used to tint its Decisions sheet.
const GARDEN_COLORS = {
    agriculture: ["#efe3c4", "#7a5c14"],
    archaeology: ["#ecd8c8", "#8a4a2c"],
    astrology: ["#e3ddf0", "#5b4a8a"],
    astronomy: ["#d8dfef", "#34487a"],
    biology: ["#d8eddf", "#2f6b45"],
    botany: ["#dde8cd", "#456b2c"],
    chemistry: ["#d3ebe7", "#1f6a63"],
    compsci: ["#dde3ea", "#3d5266"],
    ecology: ["#e1e8cb", "#55682a"],
    entomology: ["#f3e6c0", "#86641a"],
    geology: ["#e4ddd2", "#6a5640"],
    marine: ["#d2e6ec", "#245f73"],
    mathematics: ["#e0e7f3", "#3b5585"],
    medicine: ["#f1dcdb", "#8a3a3a"],
    neuroscience: ["#e7dbef", "#65428a"],
    paleontology: ["#ede1c9", "#7d5a26"],
    physics: ["#dcdff3", "#40488f"],
    psychology: ["#f3dfd5", "#8d4b32"],
    zoology: ["#e2e7cb", "#5c6626"],
    uncatalogued: ["#ebe4da", "#6b5a4a"]
};

// Each Garden Steward's own sheet ("Mollie – Steward Sheet"): every piece in the gardens they steward.
const STEWARD_SHEETS_NAME = "Steward Sheets";   // a folder inside Gardens
const STEWARD_COLUMNS = ["Number", "Titles", "Form", "Garden", "Received", "File", "Recommendation", "Suggested garden", "Date", "Notes"];
const RECOMMENDATIONS = ["Accept", "Accept with edits", "Decline", "Another garden"];
const STEWARD_HEADER_ROW = 7;   // the table's header row; the tracker's counts and charts sit above and beside it
const STEWARD_COLORS = { header: "#9B4F72", navy: "#2F4B7C", card: "#F3F6FB", line: "#D6DEEB", band: "#F7F8FC" };

const NEWSLETTER_COLUMNS = ["Signed up", "Email", "Status", "Last sent"];

// Print preorders (Issue I). Each order from the Issues page lands in the "Preorders" tab.
// Add contributors' complimentary copies there by hand, with Type "Contributor" and Paid "Complimentary".
const PREORDER_PRICE = 20;   // dollars per copy, US shipping included
const PREORDER_COLUMNS = ["Received", "Order", "Type", "Name", "Email", "Copies", "Total", "Address", "Address line 2",
                          "City", "State", "ZIP", "Country", "Paid", "Shipped", "Tracking", "Notes"];
const NOTIFY_GARDENERS = true;
const FIELD_NOTES_NAME = "Field Notes";   // a folder of shortcuts to every prose piece, for the Field Notes Editor            // email a garden's editors when a new piece arrives there
const EMAILS_KEPT_FOR_SUBMISSIONS = 20;  // daily emails held back so submissions always get through
const STATUSES = ["New", "Reading", "Maybe", "Accepted", "Declined", "Withdrawn", "Published"];
const FORMS    = ["Poetry", "Fiction", "Nonfiction"];

// Discipline names (what the Sheet shows) and ids (what the website uses).
// If you add a discipline to js/poems.js, add it here too.
const DISCIPLINES = {
    "Agriculture": "agriculture", "Archaeology": "archaeology", "Astrology": "astrology",
    "Astronomy": "astronomy", "Biology": "biology", "Botany": "botany", "Chemistry": "chemistry",
    "Computer Science": "compsci", "Ecology": "ecology", "Entomology": "entomology", "Geology": "geology", "Marine Science": "marine", "Mathematics": "mathematics", "Medicine": "medicine",
    "Neuroscience": "neuroscience", "Paleontology": "paleontology", "Physics": "physics", "Psychology": "psychology",
    "Zoology": "zoology", "Uncatalogued": "uncatalogued"
};


// ---------- One-time setup ----------

/**
 * Run this from the editor after pasting in a new version of this file.
 * It organizes the Sheet, adds the Publish tab, and turns on the Publish checkbox.
 */
function setup() {
    const submissions = getSheet_();
    getFolder_(FOLDER_NAME, "FOLDER_ID");
    getFolder_(DRAFTS_NAME, "DRAFTS_ID");
    organizeSubmissions_(submissions);
    Object.keys(DISCIPLINES).forEach(gardenFolders_);
    declinedFolder_();
    fieldNotesFolder_();
    fileAllSubmissions_(submissions);
    PropertiesService.getScriptProperties().deleteProperty("STEWARDS_REFRESHED");   // make Steward sheets now
    syncDecisions();
    Object.keys(DISCIPLINES).forEach(garden => formatDecisionsSheet_(decisionsSheet_(garden)));
    setUpDecisionsTrigger_();
    setUpPublishTab_(submissions.getParent());
    fileDraftsToGardens_(submissions.getParent());
    newsletterTab_(submissions.getParent());
    sendTab_(submissions.getParent());
    setUpEditTrigger_(submissions.getParent());

    Logger.log("Sheet: " + submissions.getParent().getUrl());
    if (!PropertiesService.getScriptProperties().getProperty("GITHUB_TOKEN")) {
        Logger.log("Reminder: add your GITHUB_TOKEN in Project Settings > Script properties before publishing.");
    }
}


// ---------- Receiving submissions ----------

/** Visiting the web app URL in a browser shows this, so you can check it's live. */
function doGet() {
    return ContentService.createTextOutput("The Specimen Review submission inbox is running.");
}

function doPost(e) {
    try {
        const data = JSON.parse(e.postData.contents);

        // Spam trap: bots fill hidden fields. Pretend it worked and do nothing.
        if (data.website) return json_({ ok: true, id: "TSR-0000" });

        if (data.type === "newsletter") return json_(addToNewsletter_(clean_(data.email, 200)));
        if (data.type === "unsubscribe") return json_(unsubscribe_(clean_(data.email, 200), clean_(data.token, 100)));
        if (data.type === "preorder") return json_(addPreorder_(data));

        // The form tags prose titles like "[Fiction] My Story"; split that back apart.
        let titles = clean_(data.titles, 500);
        let form = FORMS.indexOf(data.kind) >= 0 ? data.kind : "Poetry";
        const tag = titles.match(/^\[(Fiction|Nonfiction)\]\s*/);
        if (tag) { form = tag[1]; titles = titles.slice(tag[0].length); }

        const name = clean_(data.name, 200);
        const email = clean_(data.email, 200);
        const discipline = clean_(data.discipline, 100);
        const bio = clean_(data.bio, 1000);
        const simultaneous = data.simultaneous ? "Yes" : "No";
        const instagram = data.instagram ? "Yes" : "No";
        const heard = clean_(data.heard, 250);

        if (!name || !titles || !discipline) throw new Error("Some required fields are empty.");
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("The email address isn't valid.");
        if (!data.file || !data.file.data) throw new Error("No file was attached.");
        if (!/\.docx?$/i.test(data.file.name)) throw new Error("The file must be a Word document (.doc or .docx).");

        const bytes = Utilities.base64Decode(data.file.data);
        if (bytes.length > MAX_BYTES) throw new Error("The file is larger than 10 MB.");

        // Lock so two people submitting at once don't get the same number.
        const lock = LockService.getScriptLock();
        lock.waitLock(30000);
        let id, fileUrl, blob;
        try {
            const sheet = getSheet_();
            logColumn_(sheet, "Heard about us");   // adds the column the first time
            id = nextSubmissionNumber_(sheet);

            const extension = data.file.name.split(".").pop().toLowerCase();
            const fileName = `${id} - ${name} - ${titles}`.replace(/[\\/:*?"<>|]/g, "").slice(0, 150) + "." + extension;
            blob = Utilities.newBlob(bytes, data.file.type, fileName);
            // New work goes straight into its garden's Inbox (the old Submissions folder if that fails).
            let inbox;
            try { inbox = gardenFolders_(discipline).inbox; }
            catch (err) { inbox = getFolder_(FOLDER_NAME, "FOLDER_ID"); }
            fileUrl = inbox.createFile(blob).getUrl();

            appendByHeader_(sheet, {
                "Received": new Date(), "Number": id, "Status": "New", "Name": name, "Email": email,
                "Form": form, "Discipline": discipline, "Titles": titles, "Bio": bio,
                "Simultaneous": simultaneous, "File": fileUrl, "Notes": "", "Instagram OK": instagram,
                "Heard about us": heard
            });
        } finally {
            lock.releaseLock();
        }

        const piece = { "Number": id, "Titles": titles, "Form": form, "Received": new Date(),
                        "File": fileUrl, "Discipline": discipline };
        let listed = false;
        try { listed = addToDecisions_(piece); }
        catch (err) { console.error(err); }   // the 10-minute sync will add it instead

        sendEditorEmail_(id, name, email, form, discipline, titles, bio, simultaneous, fileUrl, blob, instagram, heard);
        if (SEND_CONFIRMATION_TO_POET) sendConfirmation_(email, name, titles, discipline, id);
        if (listed) {
            try { notifyGardeners_(discipline, [piece]); } catch (err) { console.error(err); }
        }
        if (form !== "Poetry") {
            try { if (addToFieldNotes_(piece)) notifyFieldNotes_([piece]); } catch (err) { console.error(err); }
        }

        return json_({ ok: true, id: id });
    } catch (err) {
        console.error(err);
        return json_({ ok: false, error: String(err.message || err) });
    }
}

/** Numbers count up from the highest one already in the Sheet, so deleting rows never repeats a number. */
function nextSubmissionNumber_(sheet) {
    const props = PropertiesService.getScriptProperties();
    let next = Number(props.getProperty("NEXT_NUMBER")) || 0;
    if (!next) {
        const col = headerMap_(sheet)["Number"];
        const values = sheet.getLastRow() > 1 ? sheet.getRange(2, col, sheet.getLastRow() - 1, 1).getValues() : [];
        const highest = values.reduce((max, [v]) => Math.max(max, Number(String(v).replace(/\D/g, "")) || 0), 0);
        next = highest + 1;
    }
    props.setProperty("NEXT_NUMBER", String(next + 1));
    return "TSR-" + String(next).padStart(4, "0");
}


// ---------- Newsletter ----------

/** Adds an email to the Newsletter tab (once). To email everyone, copy the Subscribed emails into Bcc. */
function addToNewsletter_(email) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "The email address isn't valid." };
    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
        const sheet = newsletterTab_(getSheet_().getParent());
        const cols = headerMap_(sheet);
        const emails = sheet.getLastRow() > 1
            ? sheet.getRange(2, cols["Email"], sheet.getLastRow() - 1, 1).getValues().map(r => String(r[0]).toLowerCase())
            : [];
        const found = emails.indexOf(email.toLowerCase());
        if (found >= 0) {
            sheet.getRange(found + 2, cols["Status"]).setValue("Subscribed");   // signing up again resubscribes
        } else {
            appendByHeader_(sheet, { "Signed up": new Date(), "Email": email, "Status": "Subscribed" });
        }
        return { ok: true };
    } finally {
        lock.releaseLock();
    }
}

// ---------- Print preorders ----------

/** Saves a preorder from the Issues page to the Preorders tab and emails the editors. */
function addPreorder_(data) {
    const order = {
        name: clean_(data.name, 200), email: clean_(data.email, 200),
        address: clean_(data.address, 200), address2: clean_(data.address2, 200),
        city: clean_(data.city, 100), state: clean_(data.state, 50), zip: clean_(data.zip, 20),
        notes: clean_(data.notes, 500),
        copies: Math.min(Math.max(parseInt(data.copies, 10) || 1, 1), 10)
    };
    if (!order.name || !order.address || !order.city || !order.state || !order.zip) {
        return { ok: false, error: "Some required fields are empty." };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(order.email)) return { ok: false, error: "The email address isn't valid." };
    if (!/^\d{5}(-\d{4})?$/.test(order.zip)) return { ok: false, error: "The ZIP code should be 5 digits." };
    const total = order.copies * PREORDER_PRICE;

    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    let number;
    try {
        const sheet = preordersTab_(getSheet_().getParent());
        number = nextPreorderNumber_(sheet);
        appendByHeader_(sheet, {
            "Received": new Date(), "Order": number, "Type": "Preorder", "Name": order.name, "Email": order.email,
            "Copies": order.copies, "Total": total, "Address": order.address, "Address line 2": order.address2,
            "City": order.city, "State": order.state, "ZIP": "'" + order.zip, "Country": "United States",
            "Paid": "Not yet", "Notes": order.notes
        });
    } finally {
        lock.releaseLock();
    }

    try {
        MailApp.sendEmail({
            to: EDITOR_EMAIL,
            replyTo: order.email,
            name: "Specimen Review Preorders",
            subject: `New preorder ${number}: ${order.name} (${order.copies} ${order.copies === 1 ? "copy" : "copies"}, $${total})`,
            htmlBody: `
                <div style="font-family: Courier New, monospace; font-size: 14px; color: #1E2620;">
                    <p><strong>${esc_(number)}</strong>: ${order.copies} ${order.copies === 1 ? "copy" : "copies"} of Issue I, $${total}.</p>
                    <p>${esc_(order.name)}<br>${esc_(order.address)}${order.address2 ? "<br>" + esc_(order.address2) : ""}<br>
                       ${esc_(order.city)}, ${esc_(order.state)} ${esc_(order.zip)}</p>
                    <p>${esc_(order.email)}${order.notes ? "<br>Note: " + esc_(order.notes) : ""}</p>
                    <p>It's in the Preorders tab. Mark it Paid once the PayPal payment arrives.</p>
                </div>`
        });
    } catch (err) { console.error(err); }   // the order is saved either way

    return { ok: true, order: number, total: total };
}

/** Run once from the function dropdown to make the Preorders tab now, before the first order arrives. */
function setUpPreorders() {
    preordersTab_(getSheet_().getParent());
}

/** P-001, P-002, ... one more than the highest order number so far. */
function nextPreorderNumber_(sheet) {
    const col = headerMap_(sheet)["Order"];
    let highest = 0;
    if (sheet.getLastRow() > 1) {
        sheet.getRange(2, col, sheet.getLastRow() - 1, 1).getValues().forEach(r => {
            const m = String(r[0]).match(/^P-(\d+)$/);
            if (m) highest = Math.max(highest, Number(m[1]));
        });
    }
    return "P-" + String(highest + 1).padStart(3, "0");
}

function preordersTab_(spreadsheet) {
    let sheet = spreadsheet.getSheetByName("Preorders");
    if (!sheet) {
        sheet = spreadsheet.insertSheet("Preorders");
        sheet.getRange(1, 1, 1, PREORDER_COLUMNS.length).setValues([PREORDER_COLUMNS]);
        styleHeader_(sheet, PREORDER_COLUMNS.length);
        const rows = sheet.getMaxRows() - 1;
        const col = name => PREORDER_COLUMNS.indexOf(name) + 1;
        sheet.getRange(2, col("Received"), rows).setNumberFormat("mmm d, yyyy");
        sheet.getRange(2, col("Shipped"), rows).setNumberFormat("mmm d, yyyy");
        sheet.getRange(2, col("Total"), rows).setNumberFormat("$#,##0");
        dropdown_(sheet.getRange(2, col("Type"), rows), ["Preorder", "Contributor", "Gift"]);
        dropdown_(sheet.getRange(2, col("Paid"), rows), ["Not yet", "Paid", "Complimentary", "Refunded"]);
        [["Received", 110], ["Order", 70], ["Type", 100], ["Name", 170], ["Email", 210], ["Copies", 60], ["Total", 60],
         ["Address", 200], ["Address line 2", 130], ["City", 120], ["State", 55], ["ZIP", 65], ["Country", 110],
         ["Paid", 110], ["Shipped", 100], ["Tracking", 150], ["Notes", 240]]
            .forEach(([name, width]) => sheet.setColumnWidth(col(name), width));
    }
    return sheet;
}

function newsletterTab_(spreadsheet) {
    let sheet = spreadsheet.getSheetByName("Newsletter");
    if (!sheet) {
        sheet = spreadsheet.insertSheet("Newsletter");
        sheet.getRange(1, 1, 1, NEWSLETTER_COLUMNS.length).setValues([NEWSLETTER_COLUMNS]);
        styleHeader_(sheet, NEWSLETTER_COLUMNS.length);
        sheet.setColumnWidth(1, 150); sheet.setColumnWidth(2, 260); sheet.setColumnWidth(3, 120);
        sheet.getRange(2, 1, sheet.getMaxRows() - 1).setNumberFormat("mmm d, yyyy");
        dropdown_(sheet.getRange(2, 3, sheet.getMaxRows() - 1), ["Subscribed", "Unsubscribed"]);
    }
    if (!headerMap_(sheet)["Last sent"]) sheet.getRange(1, 4).setValue("Last sent").setFontWeight("bold").setBackground("#ECEEE5");
    return sheet;
}


// ---------- Sending the newsletter ----------
//
// Write the email in Gmail and leave it in Drafts. On the "Send newsletter" tab, type its subject,
// tick "Send a test" to see it in the journal's inbox, then tick "Send to all subscribers".
// Each reader gets their own copy with an unsubscribe link. Gmail lets a free account send about
// 100 emails a day from a script, so a long list goes out over several days, automatically.

function sendTab_(spreadsheet) {
    let sheet = spreadsheet.getSheetByName("Send newsletter");
    if (!sheet) {
        sheet = spreadsheet.insertSheet("Send newsletter");
        sheet.getRange(1, 1, 4, 1).setValues([["Draft subject"], ["Send a test to the journal's inbox"],
                                              ["Send to all subscribers"], ["Status"]]).setFontWeight("bold");
        sheet.getRange(2, 2, 2, 1).insertCheckboxes();
        sheet.setColumnWidth(1, 260);
        sheet.setColumnWidth(2, 460);
        sheet.getRange(6, 1).setValue(
            "How to send: in Gmail (as thespecimenreview@gmail.com), write the email and close it so it stays in Drafts. " +
            "Type its exact subject in the box above. Tick the test box to see it in the journal's inbox first, " +
            "then tick Send to all subscribers. An unsubscribe link is added to every email automatically.");
        sheet.getRange(6, 1, 1, 2).merge().setWrap(true);
    }
    return sheet;
}

function onSendTabEdit_(sheet, e) {
    if (e.range.getColumn() !== 2 || e.range.getValue() !== true) return;
    const row = e.range.getRow();
    if (row !== 2 && row !== 3) return;
    const lock = LockService.getScriptLock();
    lock.waitLock(60000);
    try {
        sheet.getRange(4, 2).setValue("Sending…");
        sheet.getRange(4, 2).setValue(sendNewsletter_(row === 2));
    } catch (err) {
        sheet.getRange(4, 2).setValue("Not sent: " + (err.message || err));
    } finally {
        e.range.setValue(false);
        lock.releaseLock();
    }
}

/** Sends the draft to the journal's inbox (a test) or to every subscriber who hasn't had it yet. */
function sendNewsletter_(testOnly, savedSubject) {
    const spreadsheet = getSheet_().getParent();
    const subject = savedSubject || String(sendTab_(spreadsheet).getRange(1, 2).getValue()).trim();
    if (!subject) throw new Error("type the draft's subject in the box first.");
    const email = draftContent_(subject);

    if (testOnly) {
        sendNewsletterEmail_(EDITOR_EMAIL, email);
        return `Test sent to ${EDITOR_EMAIL}. Have a look, then tick Send to all subscribers.`;
    }

    const list = newsletterTab_(spreadsheet);
    const cols = headerMap_(list);
    const rows = list.getLastRow() > 1 ? list.getRange(2, 1, list.getLastRow() - 1, list.getLastColumn()).getValues() : [];
    const waiting = [];
    rows.forEach((r, i) => {
        const address = String(r[cols["Email"] - 1]).trim();
        if (address && r[cols["Status"] - 1] === "Subscribed" && r[cols["Last sent"] - 1] !== subject) {
            waiting.push({ row: i + 2, address: address });
        }
    });

    const room = Math.max(0, MailApp.getRemainingDailyQuota() - EMAILS_KEPT_FOR_SUBMISSIONS);
    const today = waiting.slice(0, room);
    today.forEach(w => {
        sendNewsletterEmail_(w.address, email);
        list.getRange(w.row, cols["Last sent"]).setValue(subject);
    });

    const props = PropertiesService.getScriptProperties();
    const left = waiting.length - today.length;
    if (left > 0) {
        props.setProperty("NEWSLETTER_SUBJECT", subject);
        setDailyTrigger_(true);
        return `Sent to ${today.length} readers today. The other ${left} will get it automatically over the next few days.`;
    }
    props.deleteProperty("NEWSLETTER_SUBJECT");
    setDailyTrigger_(false);
    return waiting.length ? `Sent to ${today.length} readers. All done!` : "Everyone subscribed has already received this one.";
}

/** Runs once a day while a long list is still going out. */
function continueNewsletter() {
    const subject = PropertiesService.getScriptProperties().getProperty("NEWSLETTER_SUBJECT");
    if (!subject) return setDailyTrigger_(false);
    const status = sendNewsletter_(false, subject);
    sendTab_(getSheet_().getParent()).getRange(4, 2).setValue(status);
}

function setDailyTrigger_(on) {
    const existing = ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === "continueNewsletter");
    if (on && !existing.length) ScriptApp.newTrigger("continueNewsletter").timeBased().everyDays(1).atHour(10).create();
    if (!on) existing.forEach(t => ScriptApp.deleteTrigger(t));
}

/** Finds the Gmail draft with this subject and gets its text, pictures and attachments. */
function draftContent_(subject) {
    const want = subject.trim().toLowerCase();
    const draft = GmailApp.getDrafts().find(d => d.getMessage().getSubject().trim().toLowerCase() === want);
    if (!draft) throw new Error(`there's no Gmail draft with the subject "${subject}".`);
    const message = draft.getMessage();
    const html = message.getBody();
    // Pictures pasted into the draft are "inline images"; send them along with the same names.
    const pictures = message.getAttachments({ includeInlineImages: true, includeAttachments: false });
    const names = [...new Set((html.match(/cid:[^"'\s>]+/g) || []).map(c => c.slice(4)))];
    const inlineImages = {};
    names.forEach((name, i) => { if (pictures[i]) inlineImages[name] = pictures[i]; });
    return { subject: message.getSubject(), html: html, plain: message.getPlainBody(), inlineImages: inlineImages,
             attachments: message.getAttachments({ includeInlineImages: false }) };
}

function sendNewsletterEmail_(to, email) {
    const link = `${SITE}unsubscribe.html?e=${encodeURIComponent(to)}&t=${unsubscribeToken_(to)}`;
    MailApp.sendEmail({
        to: to, subject: email.subject, name: "The Specimen Review", replyTo: EDITOR_EMAIL,
        body: `${email.plain}\n\n--\nYou're receiving this because you signed up at thespecimenreview.org.\nUnsubscribe: ${link}`,
        htmlBody: `${email.html}
<div style="margin-top:28px;padding-top:10px;border-top:1px solid #ddd;font-size:12px;color:#777;">
  You're receiving this because you signed up at thespecimenreview.org.
  <a href="${link}" style="color:#777;">Unsubscribe</a>
</div>`,
        inlineImages: email.inlineImages, attachments: email.attachments
    });
}

/** A short code tied to each address, so only the reader's own link can unsubscribe them. */
function unsubscribeToken_(email) {
    const props = PropertiesService.getScriptProperties();
    let secret = props.getProperty("UNSUBSCRIBE_SECRET");
    if (!secret) { secret = Utilities.getUuid(); props.setProperty("UNSUBSCRIBE_SECRET", secret); }
    const signature = Utilities.computeHmacSha256Signature(email.trim().toLowerCase(), secret);
    return Utilities.base64EncodeWebSafe(signature).replace(/=+$/, "").slice(0, 22);
}

function unsubscribe_(email, token) {
    if (!email || token !== unsubscribeToken_(email)) return { ok: false, error: "This unsubscribe link isn't valid." };
    const list = newsletterTab_(getSheet_().getParent());
    const cols = headerMap_(list);
    const emails = list.getLastRow() > 1
        ? list.getRange(2, cols["Email"], list.getLastRow() - 1, 1).getValues().map(r => String(r[0]).trim().toLowerCase())
        : [];
    const found = emails.indexOf(email.trim().toLowerCase());
    if (found >= 0) list.getRange(found + 2, cols["Status"]).setValue("Unsubscribed");
    return { ok: true };
}


// ---------- Emails ----------

function sendEditorEmail_(id, name, email, form, discipline, titles, bio, simultaneous, fileUrl, blob, instagram, heard) {
    MailApp.sendEmail({
        to: EDITOR_EMAIL,
        replyTo: email,
        name: "Specimen Review Submissions",
        subject: `New submission ${id}: ${titles} (${form}, ${discipline})`,
        htmlBody: `
            <div style="font-family: Courier New, monospace; font-size: 14px; color: #1E2620;">
                <p><strong>${esc_(id)}</strong> arrived ${esc_(new Date().toLocaleString("en-US", { timeZone: Session.getScriptTimeZone() }))}.</p>
                <table cellpadding="4">
                    <tr><td><em>Name</em></td><td>${esc_(name)}</td></tr>
                    <tr><td><em>Email</em></td><td>${esc_(email)}</td></tr>
                    <tr><td><em>Form</em></td><td>${esc_(form)}</td></tr>
                    <tr><td><em>Discipline</em></td><td>${esc_(discipline)}</td></tr>
                    <tr><td><em>Titles</em></td><td>${esc_(titles)}</td></tr>
                    <tr><td><em>Simultaneous</em></td><td>${simultaneous}</td></tr>
                    <tr><td><em>Instagram OK</em></td><td>${instagram}</td></tr>
                    <tr><td><em>Heard about us</em></td><td>${esc_(heard) || "(not given)"}</td></tr>
                    <tr><td valign="top"><em>Bio</em></td><td>${esc_(bio) || "(none)"}</td></tr>
                </table>
                <p>The manuscript is attached and saved in Drive: <a href="${fileUrl}">open file</a>.</p>
                <p>Reply to this email to write back to ${esc_(name)}.</p>
            </div>`,
        attachments: [blob]
    });
}

function sendConfirmation_(email, name, titles, discipline, id) {
    const firstName = name.split(" ")[0];
    MailApp.sendEmail({
        to: email,
        replyTo: EDITOR_EMAIL,
        name: "The Specimen Review",
        subject: `Thank you for your submission (${id})`,
        body:
`Dear ${firstName},

Thank you so much for sending your work to The Specimen Review. We're really glad you thought of us.

  ${titles}
  Discipline: ${discipline}
  Submission number: ${id}

You'll hear from us within 1–2 weeks.

Until then, you're welcome to wander the Garden: https://thespecimenreview.org/garden.html

With warmth,
The Specimen Review`,
        htmlBody: `
<div>
<p>Dear ${esc_(firstName)},</p>
<p>Thank you so much for sending your work to The Specimen Review. We're really glad you thought of us.</p>
<p style="margin-left:24px;">
  ${esc_(titles)}<br>
  Discipline: ${esc_(discipline)}<br>
  Submission number: ${esc_(id)}
</p>
<p>You'll hear from us within 1&ndash;2 weeks.</p>
<p>Until then, you're welcome to <a href="https://thespecimenreview.org/garden.html">wander the Garden</a>.</p>
<p>With warmth,<br>The Specimen Review<br><a href="https://thespecimenreview.org">thespecimenreview.org</a></p>
<p><a href="https://thespecimenreview.org"><img src="${TREE_IMAGE}" width="60" alt="The Specimen Review tree" style="border:0;width:60px;height:auto;"></a></p>
</div>`
    });
}


// ---------- Organizing the Sheet ----------

/** Puts the Submissions tab in the standard column order, keeping every existing row. */
function organizeSubmissions_(sheet) {
    sheet.setName("Submissions");
    const old = sheet.getDataRange().getValues();
    const oldHeaders = old.length ? old[0].map(String) : [];
    const alreadyOrganized = SUBMISSION_COLUMNS.every((h, i) => oldHeaders[i] === h);

    if (!alreadyOrganized) {
        const rows = old.slice(1).filter(r => r.some(v => v !== "")).map(r => {
            const row = {};
            oldHeaders.forEach((h, i) => { row[h] = r[i]; });
            // Older rows stored prose as "[Fiction] Title" and had no Form column.
            let titles = String(row["Titles"] || "");
            const tag = titles.match(/^\[(Fiction|Nonfiction)\]\s*/);
            row["Form"] = row["Form"] || (tag ? tag[1] : "Poetry");
            if (tag) titles = titles.slice(tag[0].length);
            row["Titles"] = titles;
            if (row["Discipline"] === "Other / not sure") row["Discipline"] = "Uncatalogued";
            row["Status"] = row["Status"] || "New";
            return SUBMISSION_COLUMNS.map(h => row[h] === undefined ? "" : row[h]);
        });
        sheet.clear();
        sheet.getRange(1, 1, 1, SUBMISSION_COLUMNS.length).setValues([SUBMISSION_COLUMNS]);
        if (rows.length) sheet.getRange(2, 1, rows.length, SUBMISSION_COLUMNS.length).setValues(rows);
    }

    styleHeader_(sheet, SUBMISSION_COLUMNS.length);
    const cols = headerMap_(sheet);
    const rows = Math.max(sheet.getMaxRows() - 1, 1);
    dropdown_(sheet.getRange(2, cols["Status"], rows), STATUSES);
    dropdown_(sheet.getRange(2, cols["Form"], rows), FORMS);
    dropdown_(sheet.getRange(2, cols["Discipline"], rows), Object.keys(DISCIPLINES));
    sheet.getRange(2, cols["Received"], rows).setNumberFormat("mmm d, yyyy h:mm am/pm");
    [["Received", 150], ["Number", 90], ["Status", 100], ["Name", 160], ["Email", 200], ["Form", 95],
     ["Discipline", 130], ["Titles", 240], ["Bio", 320], ["Simultaneous", 95], ["File", 120], ["Notes", 240],
     ["Garden decision", 220], ["Instagram OK", 105]]
        .forEach(([h, w]) => sheet.setColumnWidth(cols[h], w));
    sheet.getRange(2, cols["Titles"], rows).setWrap(true);
    sheet.getRange(2, cols["Bio"], rows).setWrap(true);
    sheet.getRange(2, cols["Notes"], rows).setWrap(true);

    // Colour each row's Status so you can scan the list at a glance.
    const statusRange = sheet.getRange(2, cols["Status"], rows);
    const colours = { "New": "#FFF4C2", "Reading": "#E3ECF7", "Maybe": "#F3E6F7", "Accepted": "#D9EAD3",
                      "Declined": "#EEEEEE", "Withdrawn": "#EEEEEE", "Published": "#B7D7A8" };
    sheet.setConditionalFormatRules(Object.keys(colours).map(s =>
        SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(s).setBackground(colours[s])
            .setRanges([statusRange]).build()));
}

function setUpPublishTab_(spreadsheet) {
    let sheet = spreadsheet.getSheetByName("Publish");
    if (!sheet) sheet = spreadsheet.insertSheet("Publish");
    if (String(sheet.getRange(1, 1).getValue()) !== PUBLISH_COLUMNS[0]) {
        sheet.getRange(1, 1, 1, PUBLISH_COLUMNS.length).setValues([PUBLISH_COLUMNS]);
    }
    styleHeader_(sheet, PUBLISH_COLUMNS.length);
    const cols = headerMap_(sheet);
    const rows = Math.max(sheet.getMaxRows() - 1, 200);
    if (sheet.getMaxRows() < rows + 1) sheet.insertRowsAfter(sheet.getMaxRows(), rows + 1 - sheet.getMaxRows());
    dropdown_(sheet.getRange(2, cols["Form"], rows), FORMS);
    dropdown_(sheet.getRange(2, cols["Discipline"], rows), Object.keys(DISCIPLINES));
    sheet.getRange(2, cols["Publish"], rows).insertCheckboxes();
    sheet.getRange(2, cols["Publish date"], rows).setNumberFormat("mmm d, yyyy");
    [["Submission no.", 110], ["Title", 220], ["Writer", 160], ["Form", 95], ["Discipline", 130],
     ["Bio", 300], ["Draft", 90], ["Publish date", 110], ["Publish", 70], ["Status", 260], ["Page", 120]]
        .forEach(([h, w]) => sheet.setColumnWidth(cols[h], w));
    sheet.getRange(2, cols["Bio"], rows).setWrap(true);
    sheet.getRange(2, cols["Status"], rows).setWrap(true);
    sheet.getRange(1, cols["Submission no."]).setNote(
        "Type a submission number (like TSR-0004). The row fills in and a draft Google Doc is made.\n\n" +
        "Open the draft, delete everything except the one piece you're publishing, fix anything that needs it, " +
        "then tick Publish. To fix a typo later, edit the row or the draft and tick Publish again.");
}

/** The Publish checkbox works through this trigger. Safe to run more than once. */
function setUpEditTrigger_(spreadsheet) {
    const exists = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === "onSheetEdit");
    if (!exists) ScriptApp.newTrigger("onSheetEdit").forSpreadsheet(spreadsheet).onEdit().create();
}


// ---------- The Publish tab ----------

/** Runs whenever someone edits the Sheet: the Submissions, Publish and Send newsletter tabs. */
function onSheetEdit(e) {
    const sheet = e.range.getSheet();
    if (sheet.getName() === "Send newsletter") return onSendTabEdit_(sheet, e);
    if (sheet.getName() === getSheet_().getName()) return onSubmissionsEdit_(sheet, e);
    if (sheet.getName() !== "Publish" || e.range.getRow() < 2) return;
    if (e.range.getNumRows() > 1 || e.range.getNumColumns() > 1) return;

    const cols = headerMap_(sheet);
    const row = e.range.getRow();
    const col = e.range.getColumn();

    if (col === cols["Submission no."] && e.range.getValue()) {
        try {
            fillFromSubmission_(sheet, row, cols);
        } catch (err) {
            setCell_(sheet, row, cols["Status"], "Couldn't make the draft: " + (err.message || err));
        }
    } else if (col === cols["Publish"] && e.range.getValue() === true) {
        const lock = LockService.getScriptLock();
        lock.waitLock(60000);
        try {
            publishRow_(sheet, row, cols);
        } catch (err) {
            setCell_(sheet, row, cols["Status"], "Not published: " + (err.message || err));
        } finally {
            sheet.getRange(row, cols["Publish"]).setValue(false);
            lock.releaseLock();
        }
    }
}

/** Fills a Publish row from the Submissions tab and makes an editable draft Google Doc. */
function fillFromSubmission_(sheet, row, cols) {
    const number = String(sheet.getRange(row, cols["Submission no."]).getValue()).trim().toUpperCase();
    const submissions = getSheet_();
    const sub = findSubmission_(submissions, number);
    if (!sub) {
        setCell_(sheet, row, cols["Status"], `Couldn't find ${number} in the Submissions tab.`);
        return;
    }
    const firstTitle = String(sub.values["Titles"]).split(",")[0].trim();
    const set = (h, v) => { if (!sheet.getRange(row, cols[h]).getValue()) setCell_(sheet, row, cols[h], v); };
    set("Title", firstTitle);
    set("Writer", sub.values["Name"]);
    set("Form", sub.values["Form"] || "Poetry");
    set("Discipline", sub.values["Discipline"]);
    set("Bio", sub.values["Bio"]);

    setCell_(sheet, row, cols["Status"], "Making a draft…");
    const draftUrl = makeDraft_(sub.values["File"], `${number} - ${firstTitle} (draft)`);
    sheet.getRange(row, cols["Draft"]).setFormula(`=HYPERLINK("${draftUrl}", "Open draft")`);
    setCell_(sheet, row, cols["Status"],
        "Draft ready. Open it, keep only this piece, then tick Publish. (Set a publish date to schedule it.)");

    // Mark the submission as accepted if it hasn't been already.
    const status = String(sub.values["Status"]);
    if (["", "New", "Reading", "Maybe"].indexOf(status) >= 0) {
        submissions.getRange(sub.row, headerMap_(submissions)["Status"]).setValue("Accepted");
        sub.values["Status"] = "Accepted";
        fileSubmission_(sub.values);
    }
}

/** Copies the writer's Word file into a Google Doc in the Drafts folder, keeping its spacing. */
function makeDraft_(fileUrl, name) {
    const match = String(fileUrl).match(/[-\w]{25,}/);
    if (!match) throw new Error("this submission has no file link.");
    const response = UrlFetchApp.fetch(`https://www.googleapis.com/drive/v3/files/${match[0]}/copy`, {
        method: "post",
        contentType: "application/json",
        headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() },
        payload: JSON.stringify({
            name: name,
            mimeType: "application/vnd.google-apps.document",
            parents: [getFolder_(DRAFTS_NAME, "DRAFTS_ID").getId()]
        }),
        muteHttpExceptions: true
    });
    if (response.getResponseCode() >= 300) throw new Error("Google Drive said " + response.getContentText());
    return "https://docs.google.com/document/d/" + JSON.parse(response.getContentText()).id + "/edit";
}

/** Builds the page from the row and its draft, and saves it to the website. */
function publishRow_(sheet, row, cols) {
    const get = h => sheet.getRange(row, cols[h]).getValue();
    const title = String(get("Title")).trim();
    const writer = String(get("Writer")).trim();
    const formName = String(get("Form")).trim() || "Poetry";
    const disciplineName = String(get("Discipline")).trim();
    const bio = String(get("Bio")).trim();
    const draftFormula = sheet.getRange(row, cols["Draft"]).getFormula() || String(get("Draft"));
    const draftId = (draftFormula.match(/\/d\/([-\w]{25,})/) || [])[1];

    if (!title || !writer) throw new Error("add a Title and Writer first.");
    if (!DISCIPLINES[disciplineName]) throw new Error("choose a Discipline from the dropdown.");
    if (!draftId) throw new Error("there's no draft yet. Type the submission number first.");

    const dateValue = get("Publish date");
    const date = dateValue instanceof Date
        ? Utilities.formatDate(dateValue, Session.getScriptTimeZone(), "yyyy-MM-dd")
        : Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
    if (!dateValue) sheet.getRange(row, cols["Publish date"]).setValue(new Date());

    const doc = DocumentApp.openById(draftId);
    const parts = splitNotes_(trimDraftLines_(draftLines_(doc.getBody()), title));
    const lines = parts.lines;
    const notes = parts.notes.concat(doc.getFootnotes().map(f => esc_(f.getFootnoteContents().getText().trim())).filter(Boolean));
    if (!lines.length) throw new Error("the draft is empty.");

    setCell_(sheet, row, cols["Status"], "Publishing…");

    // Reuse this row's page if it was published before (so fixing a typo updates the same page).
    const pageFormula = sheet.getRange(row, cols["Page"]).getFormula() || String(get("Page"));
    const catalog = githubGet_("js/poems.js");
    const piece = {
        title: title, author: writer, discipline: DISCIPLINES[disciplineName],
        disciplineName: disciplineName, date: date,
        form: formName === "Poetry" ? "" : formName.toLowerCase(),
        bio: bio, lines: lines, notes: notes
    };
    piece.folder = piece.form ? "field-notes/" : "poems/";
    piece.file = (pageFormula.match(/[^/"]+\.html/) || [])[0] || uniqueFileName_(title, catalog.content);

    const updated = updateCatalog_(catalog.content, piece);
    piece.no = updated.no;

    const pagePath = piece.folder + piece.file;
    const existing = githubGet_(pagePath, true);
    // A poem whose layout was set by hand (columns, placed phrases, a picture beside it)
    // keeps that layout when it's republished or moved to another garden.
    const kept = existing && keptLayout_(existing.content);
    if (kept) { piece.keptBody = kept.body; piece.keptClasses = kept.classes; }
    githubPut_(pagePath, buildPage_(piece), existing && existing.sha, `Publish ${title} by ${writer}`);
    githubPut_("js/poems.js", updated.content, catalog.sha, `Catalog: ${title}`);

    const sitemap = githubGet_("sitemap.xml");
    const url = SITE + pagePath;
    if (sitemap.content.indexOf(url) < 0) {
        githubPut_("sitemap.xml", sitemap.content.replace("</urlset>", `  <url><loc>${url}</loc></url>\n</urlset>`),
                   sitemap.sha, `Sitemap: ${title}`);
    }

    sheet.getRange(row, cols["Page"]).setFormula(`=HYPERLINK("${url}", "${piece.file}")`);
    const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
    let status = date > today
        ? `Scheduled: appears on the site on ${date}.`
        : "Published. Live in a minute or two.";

    const submissions = getSheet_();
    const sub = findSubmission_(submissions, String(get("Submission no.")).trim().toUpperCase());
    if (sub) {
        submissions.getRange(sub.row, headerMap_(submissions)["Status"]).setValue("Published");
        sub.values["Status"] = "Published";
        fileSubmission_(sub.values);
    }

    // The first time a piece gets its page (not when you republish to fix a typo), draft a note to the writer.
    const firstTime = !pageFormula;
    if (firstTime && DRAFT_ACCEPTANCE_EMAIL && sub) {
        try {
            if (draftAcceptance_(sub.values, title, disciplineName, url, date > today ? dateValue || date : null)) {
                status += " An email to the writer is waiting in Gmail Drafts.";
            }
        } catch (err) {
            console.error(err);
            status += " (Couldn't draft the email to the writer.)";
        }
    }
    setCell_(sheet, row, cols["Status"], status);
    moveDraftToGarden_(draftId, disciplineName);
}

/** Once a piece is published, its draft lives in its garden's Garden folder (not Drafts). */
function moveDraftToGarden_(draftId, disciplineName) {
    try { DriveApp.getFileById(draftId).moveTo(gardenFolders_(disciplineName).garden); }
    catch (err) { console.error(err); }
}

/** Moves the draft of every piece already published into its garden's Garden folder. */
function fileDraftsToGardens_(spreadsheet) {
    const sheet = spreadsheet.getSheetByName("Publish");
    if (!sheet || sheet.getLastRow() < 2) return;
    const cols = headerMap_(sheet);
    const rows = sheet.getLastRow() - 1;
    const discipline = sheet.getRange(2, cols["Discipline"], rows).getValues();
    const drafts = sheet.getRange(2, cols["Draft"], rows).getFormulas();
    const pages = sheet.getRange(2, cols["Page"], rows).getFormulas();
    for (let i = 0; i < rows; i++) {
        const draftId = (String(drafts[i][0]).match(/\/d\/([-\w]{25,})/) || [])[1];
        const name = String(discipline[i][0]).trim();
        if (draftId && pages[i][0] && DISCIPLINES[name]) moveDraftToGarden_(draftId, name);
    }
}

/**
 * The "your piece is in the Garden" email, made the first time a piece is published. It goes into
 * Gmail Drafts so you can read it over (and add anything) before sending.
 * `appearsOn` is the publish date when it's scheduled for later (otherwise null).
 * Returns true if it made the draft.
 */
function draftAcceptance_(values, title, garden, url, appearsOn) {
    const email = String(values["Email"] || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return false;
    const firstName = String(values["Name"] || "").trim().split(/\s+/)[0] || "there";
    let when = "";
    if (appearsOn) {
        const d = appearsOn instanceof Date ? appearsOn : new Date(String(appearsOn) + "T12:00:00");
        when = Utilities.formatDate(d, Session.getScriptTimeZone(), "MMMM d, yyyy");
    }
    const where = when
        ? `It will be planted in our ${garden} garden on ${when}, and you'll be able to find it here:`
        : `It's now planted in our ${garden} garden, and you can find it here:`;
    const opening = `Thank you so much for sending your work to The Specimen Review. We're delighted to let you know that "${title}" has been reviewed and accepted, and we really enjoyed reading it!`;

    GmailApp.createDraft(email, `"${title}" is now growing in our Garden`,
`Dear ${firstName},

${opening} ${where}

${url}

Thank you for helping our Garden grow.

With warmth,
The Specimen Review
https://thespecimenreview.org`, {
        name: "The Specimen Review",
        htmlBody: `
<div>
<p>Dear ${esc_(firstName)},</p>
<p>${esc_(opening)} ${esc_(where)}</p>
<p style="margin-left:24px;"><a href="${url}">Read &ldquo;${esc_(title)}&rdquo; in the Garden</a></p>
<p>Thank you for helping our Garden grow.</p>
<p>With warmth,<br>The Specimen Review<br>
<a href="https://thespecimenreview.org">thespecimenreview.org</a></p>
<p><a href="https://thespecimenreview.org"><img src="${TREE_IMAGE}" width="60" alt="The Specimen Review tree" style="border:0;width:60px;height:auto;"></a></p>
</div>`
    });
    return true;
}


// ---------- Decline notes ----------
//
// When a submission's Status is set to Declined, a kind note to the writer goes into Gmail Drafts
// within about 10 minutes (the syncDecisions timer). Nothing is ever sent for you: open Drafts,
// read it over, and press Send. The "Decline email" column in your Log records which ones are
// drafted, so each writer gets one note. Type anything (like "Sent myself") in that column to skip one.

/** Run this from the editor to draft notes for every Declined submission right now. */
function draftDeclines() {
    const log = getSheet_();
    const data = log.getDataRange().getValues();
    const headers = data[0].map(String);
    const byNumber = {};
    for (let r = 1; r < data.length; r++) {
        const values = {};
        headers.forEach((h, i) => { values[h] = data[r][i]; });
        const number = String(values["Number"]).trim();
        if (number) byNumber[number] = { row: r + 1, values: values };
    }
    const made = draftNewDeclines_(log, byNumber);
    Logger.log(`Drafted ${made} decline note${made === 1 ? "" : "s"}. They're waiting in Gmail Drafts.`);
}

/** Drafts a note for each Declined row whose "Decline email" cell is empty. Returns how many it drafted. */
function draftNewDeclines_(log, byNumber) {
    let col = null, made = 0;
    Object.keys(byNumber).forEach(n => {
        const sub = byNumber[n], v = sub.values;
        if (String(v["Status"]).trim() !== "Declined") return;
        if (String(v["Decline email"] || "").trim()) return;
        col = col || logColumn_(log, "Decline email");
        const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "MMM d, yyyy");
        const drafted = draftDecline_(v);
        log.getRange(sub.row, col).setValue(drafted ? `Drafted ${stamp}` : "No email address");
        v["Decline email"] = "done";
        if (drafted) made++;
    });
    return made;
}

/** The first name to greet a writer by, with ALL-CAPS names softened ("MARY ANN" -> "Mary"). */
function greetingName_(name) {
    let first = String(name || "").trim().split(/\s+/)[0] || "";
    if (first.length > 2 && first === first.toUpperCase() && /[A-Z]/.test(first) && first.indexOf(".") < 0) {
        first = first.charAt(0) + first.slice(1).toLowerCase();
    }
    return first || "friend";
}

/** Puts one kind decline note in Gmail Drafts. Returns true if it made the draft. */
function draftDecline_(values) {
    const email = String(values["Email"] || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return false;
    const firstName = greetingName_(values["Name"]);
    const titles = String(values["Titles"] || "").replace(/\s+/g, " ").trim();
    const number = String(values["Number"] || "").trim();

    const p1 = "Thank you so much for sending your work to The Specimen Review, and for your patience while our team read it. It means a great deal that you trusted us with your writing.";
    const p2 = "We truly appreciated the chance to spend time with your work. After a lot of careful thought, we've decided not to plant it in our Garden this time. This is never an easy note to write, and it isn't a judgment of your talent or of the worth of your writing. So many of our choices come down to fit and to balancing each of our gardens, and we know your work will find a home where it belongs.";
    const p3 = "We would genuinely love to read more from you, and we hope you'll send us something new whenever you're ready. Our gardens are always growing, and we read all year.";
    const p4 = "Thank you again for sharing your work with us. We're cheering you on.";

    GmailApp.createDraft(email, `Your submission to The Specimen Review${number ? ` (${number})` : ""}`,
`Dear ${firstName},

${p1}

${titles ? `  ${titles}\n` : ""}${number ? `  Submission number: ${number}\n` : ""}
${p2}

${p3}

${p4}

With warmth,
The Specimen Review
https://thespecimenreview.org`, {
        name: "The Specimen Review",
        htmlBody: `
<div>
<p>Dear ${esc_(firstName)},</p>
<p>${esc_(p1)}</p>
<p style="margin-left:24px;">${titles ? esc_(titles) + "<br>" : ""}${number ? "Submission number: " + esc_(number) : ""}</p>
<p>${esc_(p2)}</p>
<p>${esc_(p3)}</p>
<p>${esc_(p4)}</p>
<p>With warmth,<br>The Specimen Review<br>
<a href="https://thespecimenreview.org">thespecimenreview.org</a></p>
<p><a href="https://thespecimenreview.org"><img src="${TREE_IMAGE}" width="60" alt="The Specimen Review tree" style="border:0;width:60px;height:auto;"></a></p>
</div>`
    });
    return true;
}


// ---------- Garden folders ----------
//
// Gardens/Astronomy/Astronomy Inbox   new work, and anything still being read
// Gardens/Astronomy/Astronomy Garden  accepted and published work
// Declined and Withdrawn              next to the Gardens folder
//
// The Submissions tab decides where a file lives: change a row's Status or
// Discipline and its file moves to match.

/** Moves files when a Status or Discipline cell on the Submissions tab changes. */
function onSubmissionsEdit_(sheet, e) {
    const cols = headerMap_(sheet);
    const first = e.range.getColumn(), last = first + e.range.getNumColumns() - 1;
    const touched = [cols["Status"], cols["Discipline"]].some(c => c >= first && c <= last);
    if (!touched) return;
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
    for (let r = Math.max(e.range.getRow(), 2); r < e.range.getRow() + e.range.getNumRows(); r++) {
        const row = sheet.getRange(r, 1, 1, headers.length).getValues()[0];
        const values = {};
        headers.forEach((h, i) => { values[h] = row[i]; });
        fileSubmission_(values);
    }
}

// ---------- Garden Editors' Decisions sheets ----------
//
// Every garden folder has a small "<Garden> Decisions" sheet listing the pieces in its Inbox,
// with no writer names or emails. The Garden Editor picks Accept or Decline and says whether
// they left edits in the file. Every 10 minutes, syncDecisions() emails you any new decisions
// and copies them into the Garden decision column of your Log. Nothing moves until you set
// the Status yourself.

/** The Decisions sheet inside a garden's folder, made if it's missing. */
function decisionsSheet_(discipline) {
    const name = DISCIPLINES[String(discipline).trim()] ? String(discipline).trim() : "Uncatalogued";
    const cache = decisionsSheet_.cache = decisionsSheet_.cache || {};
    if (cache[name]) return cache[name];

    const props = PropertiesService.getScriptProperties();
    const key = "DECISIONS_" + DISCIPLINES[name];
    let ss = null;
    const id = props.getProperty(key);
    if (id) { try { ss = SpreadsheetApp.openById(id); } catch (err) { ss = null; } }
    if (!ss) {
        ss = SpreadsheetApp.create(name + " Decisions");
        const bed = childFolder_(gardensFolder_(), name);
        DriveApp.getFileById(ss.getId()).moveTo(bed);
        props.setProperty(key, ss.getId());
        ss.getSheets()[0].setName("Decisions");
    }
    const sheet = ss.getSheetByName("Decisions") || ss.getSheets()[0];
    // Add any missing columns (sheets made by an older version had no Notes), then format them.
    const have = headerMap_(sheet);
    const missing = DECISION_COLUMNS.filter(h => !have[h]);
    if (missing.length) {
        missing.forEach((h, i) => sheet.getRange(1, (sheet.getLastColumn() || 0) + 1).setValue(h));
        formatDecisionsSheet_(sheet);
    }
    return cache[name] = sheet;
}

/** Colors and tidies a Decisions sheet in its garden's colors. Safe to run again. */
function formatDecisionsSheet_(sheet) {
    const garden = sheet.getParent().getName().replace(/\s+Decisions\s*$/, "");
    const [bed, ink] = GARDEN_COLORS[DISCIPLINES[garden]] || GARDEN_COLORS.uncatalogued;
    const width = sheet.getLastColumn();
    const rows = Math.max(sheet.getMaxRows() - 1, 1);
    const cols = headerMap_(sheet);

    // The whole sheet: one font, no gridlines, a tab in the garden's color.
    sheet.getRange(1, 1, sheet.getMaxRows(), width).setFontFamily("Roboto").setVerticalAlignment("middle");
    sheet.setHiddenGridlines(true);
    sheet.setTabColor(ink);

    // Header in the garden's ink, rows banded in its light color.
    sheet.getBandings().forEach(b => b.remove());
    sheet.getRange(2, 1, rows, width).setBackground(null);
    sheet.getRange(1, 1, rows + 1, width).applyRowBanding()
        .setHeaderRowColor(ink).setFirstRowColor("#FFFFFF").setSecondRowColor(mixHex_(bed, "#FFFFFF", 0.5));
    sheet.getRange(1, 1, 1, width).setBackground(ink).setFontColor("#FFFFFF").setFontWeight("bold").setFontSize(11);
    sheet.setRowHeight(1, 36);
    sheet.setFrozenRows(1);
    sheet.setFrozenColumns(Math.min(2, width));

    dropdown_(sheet.getRange(2, cols["Decision"], rows), DECISIONS);
    dropdown_(sheet.getRange(2, cols["Edits left?"], rows), ["Yes", "No"]);
    sheet.getRange(2, cols["Received"], rows).setNumberFormat("mmm d, yyyy");
    sheet.getRange(2, cols["Number"], rows).setFontWeight("bold").setFontColor(ink);
    [["Number", 90], ["Titles", 260], ["Form", 90], ["Received", 110], ["File", 80],
     ["Decision", 110], ["Edits left?", 95], ["Notes", 280], ["Stewards", 280], ["Bio", 320]]
        .forEach(([h, w]) => { if (cols[h]) sheet.setColumnWidth(cols[h], w); });
    sheet.getRange(2, cols["Titles"], rows).setWrap(true);
    sheet.getRange(2, cols["Notes"], rows).setWrap(true);
    sheet.getRange(1, cols["Decision"]).setNote(
        "Choose Accept or Decline for each piece. If you left typo fixes or suggestions as comments " +
        "in the file, choose Yes under Edits left?. Tessa is notified automatically.");
    sheet.getRange(1, cols["Notes"]).setNote(
        "Anything Tessa should know, like which poems you'd take when a writer sent several: \"Accept #2, not #3.\"");
    if (cols["Stewards"]) {
        sheet.getRange(2, cols["Stewards"], rows).setWrap(true).setFontStyle("italic").setFontColor(ink);
        sheet.getRange(1, cols["Stewards"]).setNote(
            "Filled in automatically: each Garden Steward's recommendation from their Steward Sheet.");
    }
    if (cols["Bio"]) {
        sheet.getRange(2, cols["Bio"], rows).setWrap(true).setFontColor("#4A4F55");
        sheet.getRange(1, cols["Bio"]).setNote(
            "The writer's bio, as it would appear with their piece. Please check its spelling and grammar, and that " +
            "it's written in the third person (\"Jane Doe is a poet...\", not \"I am a poet...\"). Put any fixes in Notes.");
    }

    // Decisions and edits stand out at a glance.
    const decision = sheet.getRange(2, cols["Decision"], rows), edits = sheet.getRange(2, cols["Edits left?"], rows);
    const rule = (range, text, color, bold) => {
        const r = SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(text).setBackground(color).setRanges([range]);
        if (bold) r.setBold(true);
        return r.build();
    };
    sheet.setConditionalFormatRules([
        rule(decision, "Accept", "#CFE8CF", true), rule(decision, "Decline", "#E4E4E4", false),
        rule(edits, "Yes", "#F2E27A", false), rule(edits, "No", "#EEF3EA", false)]);
}

/** Blends two hex colors: t = 0 gives a, t = 1 gives b. */
function mixHex_(a, b, t) {
    const n = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const [x, y] = [n(a), n(b)];
    return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("");
}

/** Adds a submission to its garden's Decisions sheet if it isn't there yet. Returns true if it added it. */
function addToDecisions_(values) {
    const number = String(values["Number"] || "").trim();
    if (!number) return false;
    const sheet = decisionsSheet_(values["Discipline"]);
    const cols = headerMap_(sheet);
    const numbers = sheet.getLastRow() > 1
        ? sheet.getRange(2, cols["Number"], sheet.getLastRow() - 1).getValues().map(r => String(r[0]).trim()) : [];
    if (numbers.indexOf(number) >= 0) return false;
    const row = sheet.getLastRow() + 1;
    sheet.getRange(row, cols["Number"]).setValue(number);
    sheet.getRange(row, cols["Titles"]).setValue(values["Titles"]);
    sheet.getRange(row, cols["Form"]).setValue(values["Form"] || "Poetry");
    sheet.getRange(row, cols["Received"]).setValue(values["Received"]);
    if (values["File"]) sheet.getRange(row, cols["File"]).setFormula(`=HYPERLINK("${values["File"]}", "Open")`);
    if (cols["Bio"] && values["Bio"]) sheet.getRange(row, cols["Bio"]).setValue(values["Bio"]);
    return true;
}

/** Hourly: fills any empty Bio cell on the Decisions sheets from the Submissions Log. */
function fillDecisionBios_(byNumber) {
    const props = PropertiesService.getScriptProperties();
    if (Date.now() - Number(props.getProperty("BIOS_SYNCED") || 0) < 60 * 60 * 1000) return;
    Object.keys(DISCIPLINES).forEach(garden => {
        try {
            const sheet = decisionsSheet_(garden);
            const cols = headerMap_(sheet);
            if (!cols["Bio"] || sheet.getLastRow() < 2) return;
            const count = sheet.getLastRow() - 1;
            const numbers = sheet.getRange(2, cols["Number"], count).getValues();
            const range = sheet.getRange(2, cols["Bio"], count);
            const before = range.getValues();
            let changed = false;
            const bios = before.map(([bio], i) => {
                if (String(bio).trim()) return [bio];
                const sub = byNumber[String(numbers[i][0]).trim()];
                const fresh = sub ? String(sub.values["Bio"] || "").trim() : "";
                if (fresh) changed = true;
                return [fresh];
            });
            if (changed) range.setValues(bios);
        } catch (err) { console.error(`Couldn't fill bios for ${garden}: ${err}`); }
    });
    props.setProperty("BIOS_SYNCED", String(Date.now()));
}

/**
 * Who a garden is shared with, apart from the journal itself:
 *   editors:  can edit the garden's Decisions sheet (or the whole garden folder)
 *   stewards: everyone else the garden folder or its Inbox is shared with
 * Sharing a garden is all it takes for someone to start getting notes.
 */
function gardenersOf_(garden) {
    const name = DISCIPLINES[String(garden).trim()] ? String(garden).trim() : "Uncatalogued";
    const skip = [String(EDITOR_EMAIL).toLowerCase()];   // the journal itself
    const names = gardenersOf_.names = gardenersOf_.names || {};   // email -> name, for naming Steward sheets
    const emailsOf = getUsers => {
        try {
            return getUsers().map(user => {
                const email = String(user.getEmail() || "").toLowerCase();
                try { if (email && user.getName()) names[email] = user.getName(); } catch (err) { /* no name */ }
                return email;
            }).filter(email => email && skip.indexOf(email) < 0);
        } catch (err) { console.error(err); return []; }
    };
    const bed = childFolder_(gardensFolder_(), name);
    const inbox = gardenFolders_(name).inbox;
    const sheetId = PropertiesService.getScriptProperties().getProperty("DECISIONS_" + DISCIPLINES[name])
                    || decisionsSheet_(name).getParent().getId();
    const sheetFile = DriveApp.getFileById(sheetId);
    const editors = emailsOf(() => sheetFile.getEditors().concat(bed.getEditors()));
    const stewards = emailsOf(() => bed.getViewers().concat(inbox.getEditors(), inbox.getViewers()))
        .filter(e => editors.indexOf(e) < 0);
    const unique = list => list.filter((e, i) => list.indexOf(e) === i);
    return { editors: unique(editors), stewards: unique(stewards) };
}

/**
 * Emails a garden's people that new work has arrived in their Inbox (titles only, never writers' names).
 * Editors are asked to record a decision; Stewards to read, comment and recommend.
 */
function notifyGardeners_(garden, pieces) {
    if (!NOTIFY_GARDENERS || !pieces.length) return;
    const name = DISCIPLINES[String(garden).trim()] ? String(garden).trim() : "Uncatalogued";
    const people = gardenersOf_(name);
    const count = people.editors.length + people.stewards.length;
    if (!count) return;
    if (MailApp.getRemainingDailyQuota() - count < EMAILS_KEPT_FOR_SUBMISSIONS) return;

    const inboxUrl = gardenFolders_(name).inbox.getUrl();
    const kind = f => /fiction|prose/i.test(String(f)) ? "prose" : "poetry";
    const one = pieces.length === 1;
    const it = one ? "it" : "them", each = one ? "it" : "each one";
    const subject = one
        ? `New in the ${name} garden: ${pieces[0]["Titles"]}`
        : `${pieces.length} new pieces in the ${name} garden`;
    const uncatalogued = name === "Uncatalogued"
        ? `<p>Since this garden holds pieces that haven't found their home yet, please also suggest which garden ${each} belongs in.</p>`
        : "";
    const wrap = inner => `<div style="font-family: Courier New, monospace; font-size: 14px; color: #1E2620; line-height: 1.6;">
        <p>Something new has been planted in the <strong>${esc_(name)}</strong> garden:</p>
        <ul>${pieces.map(p => `<li><strong>${esc_(p["Number"])}</strong> ${esc_(p["Titles"])} (${kind(p["Form"])})</li>`).join("")}</ul>
        ${inner}${uncatalogued}
        <p style="color: #6B7468;">With thanks for tending the garden,<br>The Specimen Review</p></div>`;
    const send = (email, htmlBody) => MailApp.sendEmail({ to: email, name: "The Specimen Review",
                                                          replyTo: EDITOR_EMAIL, subject: subject, htmlBody: htmlBody });

    if (people.editors.length) {
        const sheetUrl = decisionsSheet_(name).getParent().getUrl();
        const editorBody = wrap(`<p><a href="${inboxUrl}">Open the ${esc_(name)} Inbox</a> to read ${it}, and record your
        decision in the <a href="${sheetUrl}">${esc_(name)} Decisions sheet</a> whenever you're ready.</p>`);
        people.editors.forEach(email => send(email, editorBody));
    }
    people.stewards.forEach(email => {
        let sheetUrl = "";
        try { sheetUrl = stewardSheet_(email).getParent().getUrl(); } catch (err) { console.error(err); }
        const where = sheetUrl ? `in <a href="${sheetUrl}">your Steward Sheet</a>` : "in a comment on the file";
        send(email, wrap(`<p><a href="${inboxUrl}">Open the ${esc_(name)} Inbox</a> to read ${it} whenever you're ready.
        Please leave your thoughts as comments in the file: what's working, and any typos or suggested edits. Then
        choose your recommendation ${where}. If you think ${one ? "it would" : "any would"} fit better in another garden,
        choose Another garden and say which in the Notes. Your recommendations go straight to the Garden Editors.</p>`));
    });
}

// ---------- Garden Stewards' sheets ----------
//
// Each steward gets one sheet of their own in Gardens/Steward Sheets ("Mollie – Steward Sheet"),
// shared with just them. It lists every piece in the gardens they steward. They pick a
// Recommendation (and add Notes); the script dates it and copies it into the Stewards column of
// that garden's Decisions sheet, so the editors see it. A steward is anyone a garden folder or
// its Inbox is shared with who can't edit the Decisions sheet.

/** A steward's own sheet (its "Pieces" tab), made and shared with them if it's missing. */
function stewardSheet_(email) {
    email = String(email).toLowerCase();
    const cache = stewardSheet_.cache = stewardSheet_.cache || {};
    if (cache[email]) return cache[email];

    const props = PropertiesService.getScriptProperties();
    const ids = JSON.parse(props.getProperty("STEWARD_SHEETS") || "{}");   // email -> spreadsheet id
    let ss = null;
    if (ids[email]) { try { ss = SpreadsheetApp.openById(ids[email]); } catch (err) { ss = null; } }
    if (!ss) {
        const first = firstName_((gardenersOf_.names || {})[email] || email);
        ss = SpreadsheetApp.create(`${first} – Steward Sheet`);
        const file = DriveApp.getFileById(ss.getId());
        file.moveTo(childFolder_(gardensFolder_(), STEWARD_SHEETS_NAME));
        try { file.addEditor(email); } catch (err) { console.error(`Couldn't share a Steward Sheet with ${email}: ${err}`); }
        const sheet = ss.getSheets()[0];
        sheet.setName("Pieces");
        sheet.getRange(STEWARD_HEADER_ROW, 1, 1, STEWARD_COLUMNS.length).setValues([STEWARD_COLUMNS]);
        buildStewardTracker_(sheet);
        const latest = JSON.parse(props.getProperty("STEWARD_SHEETS") || "{}");
        latest[email] = ss.getId();
        props.setProperty("STEWARD_SHEETS", JSON.stringify(latest));
    }
    const sheet = ss.getSheetByName("Pieces") || ss.getSheets()[0];
    let rebuild = false;
    if (String(sheet.getRange(1, 1).getValue()) === "Number") {   // made before the tracker layout: move the table down
        sheet.insertRowsBefore(1, STEWARD_HEADER_ROW - 1);
        const oldSummary = ss.getSheetByName("Summary");
        if (oldSummary) ss.deleteSheet(oldSummary);
        rebuild = true;
    }
    const have = stewardCols_(sheet);
    if (!have["Suggested garden"] && have["Recommendation"]) {   // made before stewards could suggest a garden
        sheet.insertColumnAfter(have["Recommendation"]);
        sheet.getRange(STEWARD_HEADER_ROW, have["Recommendation"] + 1).setValue("Suggested garden");
        rebuild = true;
    }
    if (rebuild) buildStewardTracker_(sheet);
    return cache[email] = sheet;
}

/** "Mollie Sternberg" or "mollie.e.morris" -> "Mollie". */
function firstName_(text) {
    const word = String(text || "").trim().split(/[\s._\-+@\d]+/).filter(Boolean)[0] || "Steward";
    return word.charAt(0).toUpperCase() + word.slice(1);
}

/** The steward table's columns, by name, from its header row. */
function stewardCols_(sheet) {
    const headers = sheet.getRange(STEWARD_HEADER_ROW, 1, 1, STEWARD_COLUMNS.length).getValues()[0];
    const map = {};
    headers.forEach((h, i) => { if (h) map[String(h)] = i + 1; });
    return map;
}

function columnLetter_(n) {
    let letters = "";
    for (; n > 0; n = Math.floor((n - 1) / 26)) letters = String.fromCharCode(65 + (n - 1) % 26) + letters;
    return letters;
}

/**
 * The tracker above and beside the table: a title, count cards, a "reviewed so far" bar,
 * small Type and Recommendation tables, and a chart of each. Safe to run again.
 */
function buildStewardTracker_(sheet) {
    const C = STEWARD_COLORS, H = STEWARD_HEADER_ROW, top = H + 1;
    const width = STEWARD_COLUMNS.length;
    const cols = stewardCols_(sheet);
    const col = h => columnLetter_(cols[h]);
    const all = h => `${col(h)}${top}:${col(h)}`;
    const total = `COUNTA(${all("Number")})`, done = `COUNTA(${all("Recommendation")})`;
    const rows = Math.max(sheet.getMaxRows() - H, 1);
    const solid = SpreadsheetApp.BorderStyle.SOLID, thick = SpreadsheetApp.BorderStyle.SOLID_MEDIUM;

    const head = sheet.getRange(1, 1, H - 1, sheet.getMaxColumns());
    head.breakApart(); head.clear(); head.clearDataValidations();
    const beside = sheet.getRange(H, width + 1, 1, sheet.getMaxColumns() - width);
    beside.clear(); beside.clearDataValidations();
    sheet.getRange(1, 1, sheet.getMaxRows(), sheet.getMaxColumns()).setFontFamily("Roboto");
    sheet.setHiddenGridlines(true);
    [48, 8, 28, 50, 24, 20, 36].forEach((h, i) => sheet.setRowHeight(i + 1, h));

    // Title, with a navy rule under it.
    const name = firstName_(sheet.getParent().getName().replace(/\s+[–-]\s+Steward Sheet\s*$/i, ""));
    sheet.getRange(1, 1, 1, width).merge().setValue(`${name}'s Steward Tracker`).setFontSize(20)
        .setFontWeight("bold").setFontColor(C.navy).setVerticalAlignment("middle");
    sheet.getRange(2, 1, 1, width).setBorder(null, null, true, null, null, null, C.navy, thick);

    // Count cards.
    const card = (from, to, label, formula, format) => {
        const a = cols[from], span = cols[to] - cols[from] + 1;
        sheet.getRange(3, a, 1, span).merge().setValue(label).setFontWeight("bold").setFontColor("#3A4656");
        const value = sheet.getRange(4, a, 1, span).merge().setFormula(formula)
            .setFontSize(26).setFontWeight("bold").setFontColor(C.navy);
        if (format) value.setNumberFormat(format);
        sheet.getRange(3, a, 2, span).setBackground(C.card).setHorizontalAlignment("center").setVerticalAlignment("middle")
            .setBorder(true, true, true, true, null, null, C.line, solid);
    };
    card("Number", "Titles", "Pieces", `=${total}`);
    card("Form", "Garden", "Pending review", `=${total} - ${done}`);
    card("Received", "Recommendation", "Recommended to accept",
         `=COUNTIF(${all("Recommendation")}, "Accept") + COUNTIF(${all("Recommendation")}, "Accept with edits")`);
    card("Date", "Notes", "Acceptance rate", `=IFERROR(${col("Received")}4 / ${done}, 0)`, "0.0%");

    // How far through the pile they are.
    sheet.getRange(5, 1, 1, width).merge().setFormula(
        `=IF(${total} = 0, "Nothing to read yet", IF(${done} = ${total}, "All caught up! " & ${total} & " of " & ${total} & " reviewed", ` +
        `${done} & " of " & ${total} & " reviewed, " & (${total} - ${done}) & " to go"))`)
        .setFontColor("#5A6472").setVerticalAlignment("bottom");
    sheet.getRange(6, 1, 1, width).merge().setFormula(
        `=SPARKLINE(IFERROR(${done} / ${total}, 0), {"charttype", "bar"; "max", 1; "color1", "${C.header}"})`)
        .setBackground("#EFE6EC");

    // The table: plum header, banded rows, a dropdown with colors.
    sheet.getBandings().forEach(b => b.remove());
    sheet.getRange(H, 1, rows + 1, width).applyRowBanding()
        .setHeaderRowColor(C.header).setFirstRowColor("#FFFFFF").setSecondRowColor(C.band);
    sheet.getRange(H, 1, 1, width).setFontColor("#FFFFFF").setFontWeight("bold").setVerticalAlignment("middle");
    sheet.getRange(top, 1, rows - 1, width).setVerticalAlignment("middle");
    dropdown_(sheet.getRange(top, cols["Recommendation"], rows - 1), RECOMMENDATIONS);
    dropdown_(sheet.getRange(top, cols["Suggested garden"], rows - 1),
              Object.keys(DISCIPLINES).filter(g => g !== "Uncatalogued"));
    sheet.getRange(top, cols["Received"], rows - 1).setNumberFormat("mmm d, yyyy");
    sheet.getRange(top, cols["Date"], rows - 1).setNumberFormat("mmm d, yyyy");
    sheet.getRange(top, cols["Titles"], rows - 1).setWrap(true);
    sheet.getRange(top, cols["Notes"], rows - 1).setWrap(true);
    [["Number", 90], ["Titles", 260], ["Form", 90], ["Garden", 120], ["Received", 110], ["File", 70],
     ["Recommendation", 150], ["Suggested garden", 150], ["Date", 100], ["Notes", 300]]
        .forEach(([h, w]) => sheet.setColumnWidth(cols[h], w));
    sheet.getRange(H, cols["Recommendation"]).setNote(
        "After reading a piece (and leaving any comments in the file), choose your recommendation. " +
        "It goes to the garden's editors automatically, and the Date fills itself in.");
    sheet.getRange(H, cols["Suggested garden"]).setNote(
        "For Uncatalogued pieces, or when you choose Another garden: pick the garden it belongs in. " +
        "The editors see your suggestion with your recommendation.");
    sheet.getRange(H, cols["Notes"]).setNote(
        "Anything the editors should know, like which poems you'd take when a writer sent several.");
    const rec = sheet.getRange(top, cols["Recommendation"], rows - 1);
    const rule = (text, color) => SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(text)
        .setBackground(color).setRanges([rec]).build();
    sheet.setConditionalFormatRules([rule("Accept", "#CFE8CF"), rule("Accept with edits", "#F2E27A"),
                                     rule("Decline", "#E4E4E4"), rule("Another garden", "#E3D7EC")]);
    fixReceivedDates_(sheet);

    // Small count tables beside the cards (they stay above the table, so new rows land in the right place).
    const t = width + 2;   // leave one narrow column as a gap
    sheet.setColumnWidth(width + 1, 24);
    sheet.setColumnWidth(t, 140); sheet.setColumnWidth(t + 1, 70);
    sheet.setColumnWidth(t + 2, 24);
    sheet.setColumnWidth(t + 3, 150); sheet.setColumnWidth(t + 4, 70);
    const table = (r, c, header, items, column) => {
        sheet.getRange(r, c, 1, 2).setValues([header]).setBackground(C.navy).setFontColor("#FFFFFF").setFontWeight("bold");
        sheet.getRange(r + 1, c, items.length, 2).setValues(items.map(v => [v, ""])).setBackground(C.card);
        items.forEach((v, i) => sheet.getRange(r + 1 + i, c + 1).setFormula(`=COUNTIF(${all(column)}, "${v}")`));
        sheet.getRange(r, c + 1, items.length + 1, 1).setHorizontalAlignment("right");
        sheet.getRange(r, c, items.length + 1, 2).setVerticalAlignment("middle")
            .setBorder(true, true, true, true, null, null, C.line, solid);
        return sheet.getRange(r, c, items.length + 1, 2);
    };
    const types = table(3, t, ["Type", "Count"], FORMS, "Form");
    const recs = table(3, t + 3, ["Recommendation", "Count"], RECOMMENDATIONS, "Recommendation");

    // Charts under the little tables.
    sheet.getCharts().forEach(chart => sheet.removeChart(chart));
    sheet.insertChart(sheet.newChart().setChartType(Charts.ChartType.COLUMN).addRange(types).setNumHeaders(1)
        .setPosition(top + 1, t, 0, 0)
        .setOption("title", "Pieces by type").setOption("legend", { position: "none" })
        .setOption("colors", ["#5B84C4"]).setOption("vAxis", { minValue: 0, format: "0" })
        .setOption("width", 470).setOption("height", 260).build());
    sheet.insertChart(sheet.newChart().setChartType(Charts.ChartType.PIE).addRange(recs).setNumHeaders(1)
        .setPosition(top + 15, t, 0, 0)
        .setOption("title", "My recommendations").setOption("pieHole", 0.45)
        .setOption("colors", ["#8CC48B", "#E9D46A", "#BDBDBD", "#B9A3C9"])
        .setOption("width", 470).setOption("height", 260).build());

    sheet.setFrozenRows(H);
}

/** Received dates that came over as text ("12/21/2026 10:36:12") become real dates. */
function fixReceivedDates_(sheet) {
    const numbers = stewardNumbers_(sheet);
    if (!numbers.length) return;
    const range = sheet.getRange(STEWARD_HEADER_ROW + 1, stewardCols_(sheet)["Received"], numbers.length);
    const values = range.getValues().map(([v]) => {
        if (v instanceof Date || !v) return [v];
        const d = new Date(v);
        return [isNaN(d) ? v : d];
    });
    range.setValues(values);
}

/** The steward sheet's numbers, read once per run. */
function stewardNumbers_(sheet) {
    const cache = stewardNumbers_.cache = stewardNumbers_.cache || {};
    const key = sheet.getParent().getId();
    if (!cache[key]) {
        const H = STEWARD_HEADER_ROW, last = sheet.getLastRow();
        const list = last > H
            ? sheet.getRange(H + 1, stewardCols_(sheet)["Number"], last - H).getValues().map(r => String(r[0]).trim()) : [];
        while (list.length && !list[list.length - 1]) list.pop();
        cache[key] = list;
    }
    return cache[key];
}

/** Adds a piece to a steward's sheet, or updates its Garden if it moved between two of their gardens. */
function addToStewardSheet_(sheet, values, garden) {
    const number = String(values["Number"] || "").trim();
    if (!number) return;
    const cols = stewardCols_(sheet);
    const numbers = stewardNumbers_(sheet);
    const at = numbers.indexOf(number);
    if (at >= 0) {
        const cell = sheet.getRange(STEWARD_HEADER_ROW + 1 + at, cols["Garden"]);
        if (String(cell.getValue()) !== garden) cell.setValue(garden);
        return;
    }
    let received = values["Received"];
    if (received && !(received instanceof Date) && !isNaN(new Date(received))) received = new Date(received);
    const row = new Array(STEWARD_COLUMNS.length).fill("");
    row[cols["Number"] - 1] = number;
    row[cols["Titles"] - 1] = values["Titles"];
    row[cols["Form"] - 1] = values["Form"] || "Poetry";
    row[cols["Garden"] - 1] = garden;
    row[cols["Received"] - 1] = received;
    if (values["File"]) row[cols["File"] - 1] = `=HYPERLINK("${values["File"]}", "Open")`;
    sheet.getRange(STEWARD_HEADER_ROW + 1 + numbers.length, 1, 1, row.length).setValues([row]);
    numbers.push(number);
}

/** Takes a piece off a steward's sheet when it leaves their garden, unless they already recommended it. */
function removeFromStewardSheet_(sheet, number, fromGarden) {
    const cols = stewardCols_(sheet);
    const numbers = stewardNumbers_(sheet);
    const at = numbers.indexOf(number);
    if (at < 0) return;
    const r = STEWARD_HEADER_ROW + 1 + at;
    const row = sheet.getRange(r, 1, 1, STEWARD_COLUMNS.length).getValues()[0];
    if (String(row[cols["Garden"] - 1]) !== fromGarden || String(row[cols["Recommendation"] - 1]).trim()) return;
    sheet.deleteRow(r);
    numbers.splice(at, 1);
}

/**
 * Called by syncDecisions. Once an hour it checks who stewards each garden, makes any missing
 * Steward sheets, and lists the pieces being read in their gardens. Every time, it adds newly
 * arrived pieces and copies new recommendations into the Decisions sheets.
 * `placed` is the pieces newly listed in a garden this run: { number, garden, from }.
 */
function syncStewards_(byNumber, placed, lastSync) {
    const props = PropertiesService.getScriptProperties();
    const reading = v => ["", "New", "Reading", "Maybe"].indexOf(String(v["Status"])) >= 0;
    const gardenOf = v => DISCIPLINES[String(v["Discipline"]).trim()] ? String(v["Discipline"]).trim() : "Uncatalogued";
    let roster = JSON.parse(props.getProperty("STEWARD_ROSTER") || "{}");   // garden -> steward emails

    if (Date.now() - Number(props.getProperty("STEWARDS_REFRESHED") || 0) > 60 * 60 * 1000) {
        const fresh = {};
        Object.keys(DISCIPLINES).forEach(garden => {
            const stewards = gardenersOf_(garden).stewards;
            if (stewards.length) fresh[garden] = stewards;
        });
        Object.keys(fresh).forEach(garden => fresh[garden].forEach(email => {
            const sheet = stewardSheet_(email);
            Object.keys(byNumber).forEach(n => {
                const v = byNumber[n].values;
                if (reading(v) && gardenOf(v) === garden) addToStewardSheet_(sheet, v, garden);
            });
        }));
        roster = fresh;
        props.setProperty("STEWARD_ROSTER", JSON.stringify(roster));
        props.setProperty("STEWARDS_REFRESHED", String(Date.now()));
    }

    placed.forEach(p => {
        if (p.from) (roster[p.from] || []).forEach(email => {
            try { removeFromStewardSheet_(stewardSheet_(email), p.number, p.from); } catch (err) { console.error(err); }
        });
        (roster[p.garden] || []).forEach(email => {
            try { addToStewardSheet_(stewardSheet_(email), byNumber[p.number].values, p.garden); } catch (err) { console.error(err); }
        });
    });

    copyRecommendations_(byNumber, lastSync);
}

/** Copies stewards' recommendations into the Stewards column of each garden's Decisions sheet. */
function copyRecommendations_(byNumber, lastSync) {
    const props = PropertiesService.getScriptProperties();
    const ids = JSON.parse(props.getProperty("STEWARD_SHEETS") || "{}");
    const gardenOf = v => DISCIPLINES[String(v["Discipline"]).trim()] ? String(v["Discipline"]).trim() : "Uncatalogued";
    const today = new Date();
    const lines = {};   // number -> { steward: "Mollie: Accept with edits. Note: …" or "" }

    // The first time the Submissions Log gets steward notes, read every Steward Sheet, not just changed ones.
    const firstTime = !props.getProperty("STEWARD_NOTES_LOGGED");
    if (firstTime) props.setProperty("STEWARD_NOTES_LOGGED", "yes");
    Object.keys(ids).forEach(email => {
        try { if (!firstTime && DriveApp.getFileById(ids[email]).getLastUpdated() < lastSync) return; } catch (err) { return; }
        const sheet = stewardSheet_(email);
        const count = stewardNumbers_(sheet).length;
        if (!count) return;
        const who = firstName_(sheet.getParent().getName().replace(/\s+[–-]\s+Steward Sheet\s*$/i, ""));
        const cols = stewardCols_(sheet);
        const rows = sheet.getRange(STEWARD_HEADER_ROW + 1, 1, count, STEWARD_COLUMNS.length).getValues();
        rows.forEach((row, i) => {
            const cell = h => cols[h] ? String(row[cols[h] - 1]).trim() : "";
            const number = cell("Number"), rec = cell("Recommendation"), notes = cell("Notes");
            const suggested = cell("Suggested garden");
            if (!number) return;
            if (rec && !row[cols["Date"] - 1]) sheet.getRange(STEWARD_HEADER_ROW + 1 + i, cols["Date"]).setValue(today);
            const said = [rec, suggested ? `suggests ${suggested}` : ""].filter(Boolean).join(", ");
            (lines[number] = lines[number] || {})[who] = said ? `${who}: ${said}${notes ? `. Note: ${notes}` : ""}` : "";
        });
    });

    // The same notes also go in the Submissions Log's "Steward notes" column, for Tess.
    const log = getSheet_();
    const logCol = logColumn_(log, "Steward notes");
    const merge = (before, mine) => {
        let kept = String(before || "").split("\n").filter(Boolean);
        Object.keys(mine).forEach(who => {
            kept = kept.filter(line => line.indexOf(who + ": ") !== 0);
            if (mine[who]) kept.push(mine[who]);
        });
        return kept.join("\n");
    };
    Object.keys(lines).forEach(number => {
        const sub = byNumber[number];
        if (!sub) return;
        try {
            const logCell = log.getRange(sub.row, logCol);
            const was = String(logCell.getValue() || "");
            const now = merge(was, lines[number]);
            if (now !== was) logCell.setValue(now);
        } catch (err) { console.error(`Couldn't log steward notes for ${number}: ${err}`); }
    });

    Object.keys(lines).forEach(number => {
        const sub = byNumber[number];
        if (!sub) return;
        const sheet = decisionsSheet_(gardenOf(sub.values));
        const cols = headerMap_(sheet);
        if (!cols["Stewards"] || sheet.getLastRow() < 2) return;
        const numbers = sheet.getRange(2, cols["Number"], sheet.getLastRow() - 1).getValues().map(r => String(r[0]).trim());
        const at = numbers.indexOf(number);
        if (at < 0) return;
        const cell = sheet.getRange(at + 2, cols["Stewards"]);
        const before = String(cell.getValue() || "");
        let kept = before.split("\n").filter(Boolean);
        Object.keys(lines[number]).forEach(who => {
            kept = kept.filter(line => line.indexOf(who + ": ") !== 0);
            if (lines[number][who]) kept.push(lines[number][who]);
        });
        const after = kept.join("\n");
        if (after !== before) cell.setValue(after);
    });
}

/** Everyone the Field Notes folder is shared with, apart from the journal itself. */
function fieldNotesPeople_() {
    const skip = [String(EDITOR_EMAIL).toLowerCase()];
    const folder = fieldNotesFolder_();
    const emails = folder.getEditors().concat(folder.getViewers())
        .map(user => String(user.getEmail() || "").toLowerCase())
        .filter(email => email && skip.indexOf(email) < 0);
    return emails.filter((e, i) => emails.indexOf(e) === i);
}

/**
 * Puts a shortcut to a prose piece in the Field Notes folder (once) and lets the Field Notes people
 * comment on the file. Returns true if it was new there.
 */
function addToFieldNotes_(values) {
    if (["Fiction", "Nonfiction"].indexOf(String(values["Form"]).trim()) < 0) return false;
    const number = String(values["Number"] || "").trim();
    const fileId = fileIdFromUrl_(values["File"]);
    if (!number || !fileId) return false;
    const props = PropertiesService.getScriptProperties();
    const listed = JSON.parse(props.getProperty("FIELD_NOTES_LISTED") || "{}");   // number -> file id
    if (listed[number]) return false;

    const garden = DISCIPLINES[String(values["Discipline"]).trim()] ? String(values["Discipline"]).trim() : "Uncatalogued";
    const shortcut = DriveApp.createShortcut(fileId);
    shortcut.setName(`${number} - ${values["Titles"]} (${garden})`.replace(/[\\/:*?"<>|]/g, "").slice(0, 150));
    shortcut.moveTo(fieldNotesFolder_());
    const file = DriveApp.getFileById(fileId);
    fieldNotesPeople_().forEach(email => { try { file.addCommenter(email); } catch (err) { console.error(err); } });

    listed[number] = fileId;
    props.setProperty("FIELD_NOTES_LISTED", JSON.stringify(listed));
    return true;
}

/** When someone new is added to the Field Notes folder, let them comment on the prose already there. */
function shareFieldNotesWithNewPeople_() {
    const props = PropertiesService.getScriptProperties();
    const people = fieldNotesPeople_();
    const known = JSON.parse(props.getProperty("FIELD_NOTES_PEOPLE") || "[]");
    const added = people.filter(e => known.indexOf(e) < 0);
    if (added.length) {
        const listed = JSON.parse(props.getProperty("FIELD_NOTES_LISTED") || "{}");
        Object.keys(listed).forEach(n => {
            try {
                const file = DriveApp.getFileById(listed[n]);
                added.forEach(email => file.addCommenter(email));
            } catch (err) { console.error(err); }
        });
    }
    if (added.length || people.length !== known.length) props.setProperty("FIELD_NOTES_PEOPLE", JSON.stringify(people));
}

/** Emails the Field Notes people about new prose (titles only, never writers' names). */
function notifyFieldNotes_(pieces) {
    if (!NOTIFY_GARDENERS || !pieces.length) return;
    const to = fieldNotesPeople_();
    if (!to.length) return;
    if (MailApp.getRemainingDailyQuota() - to.length < EMAILS_KEPT_FOR_SUBMISSIONS) return;
    const one = pieces.length === 1;
    const gardenOf = v => DISCIPLINES[String(v["Discipline"]).trim()] ? String(v["Discipline"]).trim() : "Uncatalogued";
    const subject = one ? `New Field Note: ${pieces[0]["Titles"]}` : `${pieces.length} new Field Notes`;
    const htmlBody = `<div style="font-family: Courier New, monospace; font-size: 14px; color: #1E2620; line-height: 1.6;">
        <p>A new field note has arrived${one ? "" : " (or a few)"}:</p>
        <ul>${pieces.map(p => `<li><strong>${esc_(p["Number"])}</strong> <a href="${p["File"]}">${esc_(p["Titles"])}</a>
            (${esc_(String(p["Form"]).toLowerCase())}, ${esc_(gardenOf(p))} garden)</li>`).join("")}</ul>
        <p>Read ${one ? "it" : "them"} whenever you're ready and leave your thoughts as comments in the file. The garden's
        editors read ${one ? "it" : "them"} too, and will see your comments as they decide. All the field notes are
        gathered in the <a href="${fieldNotesFolder_().getUrl()}">Field Notes folder</a>.</p>
        <p style="color: #6B7468;">With thanks for tending the garden,<br>The Specimen Review</p></div>`;
    to.forEach(email => MailApp.sendEmail({ to: email, name: "The Specimen Review", replyTo: EDITOR_EMAIL,
                                            subject: subject, htmlBody: htmlBody }));
}

/**
 * Runs every 10 minutes (and from setup). Lists Inbox pieces on their garden's Decisions sheet,
 * clears a piece off a sheet if you've moved it to another garden before a decision, and reports
 * new decisions to you by email and in the Log's Garden decision column.
 */
function syncDecisions() {
    const startedAt = new Date();
    const props = PropertiesService.getScriptProperties();
    const lastSync = new Date(Number(props.getProperty("DECISIONS_SYNCED") || 0));
    const listed = JSON.parse(props.getProperty("DECISIONS_LISTED") || "{}");   // number -> garden
    const gardenOf = v => DISCIPLINES[String(v["Discipline"]).trim()] ? String(v["Discipline"]).trim() : "Uncatalogued";

    const log = getSheet_();
    const data = log.getDataRange().getValues();
    const headers = data[0].map(String);
    const logCols = headerMap_(log);
    const byNumber = {};
    for (let r = 1; r < data.length; r++) {
        const values = {};
        headers.forEach((h, i) => { values[h] = data[r][i]; });
        const number = String(values["Number"]).trim();
        if (number) byNumber[number] = { row: r + 1, values: values };
    }

    // Declined submissions: a kind note to each writer, waiting in Gmail Drafts.
    try { if (DRAFT_DECLINE_EMAIL) draftNewDeclines_(log, byNumber); } catch (err) { console.error(err); }

    // 1. List each piece still being read in its garden (only when it's new there, so this stays quick).
    const check = {}, arrived = {}, placed = [];
    Object.keys(byNumber).forEach(n => {
        const v = byNumber[n].values;
        if (["", "New", "Reading", "Maybe"].indexOf(String(v["Status"])) < 0) return;
        const garden = gardenOf(v);
        if (listed[n] === garden) return;
        placed.push({ number: n, garden: garden, from: listed[n] || "" });
        if (listed[n]) check[listed[n]] = true;   // it moved: tidy the old garden's sheet
        // Let the garden's editors know, except on the very first sync (when everything is "new").
        if (addToDecisions_(v) && lastSync.getTime() > 0) (arrived[garden] = arrived[garden] || []).push(v);
        listed[n] = garden;
    });

    // 2. Read decisions, opening only the sheets that changed since the last check.
    const news = [];
    Object.keys(DISCIPLINES).forEach(garden => {
        if (!check[garden]) {
            const id = props.getProperty("DECISIONS_" + DISCIPLINES[garden]);
            try { if (id && DriveApp.getFileById(id).getLastUpdated() < lastSync) return; } catch (err) { /* open it below */ }
        }
        const sheet = decisionsSheet_(garden);
        if (sheet.getLastRow() < 2) return;
        const cols = headerMap_(sheet);
        const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
        for (let i = rows.length - 1; i >= 0; i--) {
            const cell = h => cols[h] ? String(rows[i][cols[h] - 1]).trim() : "";
            const number = cell("Number"), decision = cell("Decision"), edits = cell("Edits left?"), notes = cell("Notes");
            const sub = byNumber[number];
            if (!sub) continue;
            if (gardenOf(sub.values) !== garden) {
                if (!decision) sheet.deleteRow(i + 2);   // you moved it to another garden
                continue;
            }
            if (DECISIONS.indexOf(decision) < 0) continue;
            const summary = decision + (edits === "Yes" ? ", edits left in the file" : edits === "No" ? ", no edits" : "")
                          + (notes ? `. Note: ${notes}` : "");
            const current = String(sub.values["Garden decision"] || "");
            if (current.indexOf(summary + " (") === 0) continue;   // already reported
            const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "MMM d");
            log.getRange(sub.row, logCols["Garden decision"]).setValue(`${summary} (${garden}, ${stamp})`);
            news.push({ number: number, titles: sub.values["Titles"], garden: garden, decision: decision, summary: summary });
        }
    });

    props.setProperty("DECISIONS_LISTED", JSON.stringify(listed));
    props.setProperty("DECISIONS_SYNCED", String(startedAt.getTime()));

    // Garden Stewards: their own sheets, and their recommendations in the Decisions sheets.
    try { syncStewards_(byNumber, placed, lastSync); } catch (err) { console.error(err); }
    try { fillDecisionBios_(byNumber); } catch (err) { console.error(err); }

    Object.keys(arrived).forEach(garden => {
        try { notifyGardeners_(garden, arrived[garden]); } catch (err) { console.error(err); }
    });

    // Field Notes: a shortcut for each prose piece still being read, and a note to the Field Notes Editor.
    try {
        const fresh = [];
        Object.keys(byNumber).forEach(n => {
            const v = byNumber[n].values;
            if (["", "New", "Reading", "Maybe"].indexOf(String(v["Status"])) < 0) return;
            if (addToFieldNotes_(v) && lastSync.getTime() > 0) fresh.push(v);
        });
        shareFieldNotesWithNewPeople_();
        if (fresh.length) notifyFieldNotes_(fresh);
    } catch (err) { console.error(err); }

    if (news.length) {
        MailApp.sendEmail({
            to: EDITOR_EMAIL,
            name: "Specimen Review Gardens",
            subject: news.length === 1
                ? `${news[0].garden}: ${news[0].decision} for ${news[0].number}`
                : `${news.length} new garden decisions`,
            htmlBody: `<div style="font-family: Courier New, monospace; font-size: 14px; color: #1E2620;">
                <p>A Garden Editor has made ${news.length === 1 ? "a decision" : "some decisions"}:</p>
                <ul>${news.map(d => `<li><strong>${esc_(d.number)}</strong> ${esc_(d.titles)}<br>
                    ${esc_(d.garden)}: ${esc_(d.summary)}</li>`).join("")}</ul>
                <p>It's in the Garden decision column of your Log. When you're ready, set the Status
                (Accepted moves the file to the garden's Garden folder).</p></div>`
        });
    }
}

/** Runs syncDecisions every 10 minutes. Safe to run more than once. */
function setUpDecisionsTrigger_() {
    const exists = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === "syncDecisions");
    if (!exists) ScriptApp.newTrigger("syncDecisions").timeBased().everyMinutes(10).create();
}

/** One-time tidy-up (run by setup): files every logged submission where its row says. */
function fileAllSubmissions_(sheet) {
    const data = sheet.getDataRange().getValues();
    const headers = data[0].map(String);
    let moved = 0;
    for (let r = 1; r < data.length; r++) {
        const values = {};
        headers.forEach((h, i) => { values[h] = data[r][i]; });
        if (fileSubmission_(values)) moved++;
    }
    Logger.log(`Filed ${moved} submissions into their gardens.`);
}

/** Puts a submission's file in the right folder for its Status and Discipline. Returns true if it did. */
function fileSubmission_(values) {
    const id = fileIdFromUrl_(values["File"]);
    if (!id) return false;
    try {
        const status = String(values["Status"] || "New");
        let target;
        if (status === "Declined" || status === "Withdrawn") target = declinedFolder_();
        else if (status === "Accepted" || status === "Published") target = gardenFolders_(values["Discipline"]).garden;
        else target = gardenFolders_(values["Discipline"]).inbox;
        DriveApp.getFileById(id).moveTo(target);
        return true;
    } catch (err) {
        console.error(`Couldn't file ${values["Number"]}: ${err.message || err}`);
        return false;
    }
}

/** { inbox, garden } folders for a garden, made if they're missing. Unknown gardens use Uncatalogued. */
function gardenFolders_(discipline) {
    const name = DISCIPLINES[String(discipline).trim()] ? String(discipline).trim() : "Uncatalogued";
    const cache = gardenFolders_.cache = gardenFolders_.cache || {};
    if (!cache[name]) {
        const bed = childFolder_(gardensFolder_(), name);
        cache[name] = { inbox: childFolder_(bed, name + " Inbox"), garden: childFolder_(bed, name + " Garden") };
    }
    return cache[name];
}

function gardensFolder_() {
    const props = PropertiesService.getScriptProperties();
    const id = props.getProperty("GARDENS_ID");
    if (id) return DriveApp.getFolderById(id);
    const found = DriveApp.getFoldersByName(GARDENS_NAME);
    const folder = found.hasNext() ? found.next() : DriveApp.createFolder(GARDENS_NAME);
    props.setProperty("GARDENS_ID", folder.getId());
    return folder;
}

function declinedFolder_() {
    const parents = gardensFolder_().getParents();
    return childFolder_(parents.hasNext() ? parents.next() : DriveApp.getRootFolder(), DECLINED_NAME);
}
/** "Field Notes" sits beside "Gardens": a shortcut to every prose piece, whichever garden it's in. */
function fieldNotesFolder_() {
    const props = PropertiesService.getScriptProperties();
    const id = props.getProperty("FIELD_NOTES_ID");
    if (id) { try { return DriveApp.getFolderById(id); } catch (err) { /* make it again below */ } }
    const parents = gardensFolder_().getParents();
    const folder = childFolder_(parents.hasNext() ? parents.next() : DriveApp.getRootFolder(), FIELD_NOTES_NAME);
    props.setProperty("FIELD_NOTES_ID", folder.getId());
    return folder;
}

function childFolder_(parent, name) {
    const found = parent.getFoldersByName(name);
    return found.hasNext() ? found.next() : parent.createFolder(name);
}

/** The Drive file id inside a Drive or Docs link. */
function fileIdFromUrl_(url) {
    const m = String(url || "").match(/\/d\/([-\w]{20,})/) || String(url || "").match(/[?&]id=([-\w]{20,})/);
    return m ? m[1] : null;
}


// ---------- Building pages ----------

/**
 * Reads the draft line by line, keeping what Word and Google Docs store as formatting:
 * paragraph indents become spaces, extra paragraph spacing becomes a blank line between
 * stanzas, and italic and bold text stay italic and bold.
 * Returns [{ text, html }] — one entry per line of the poem.
 */
function draftLines_(body) {
    const paragraphs = body.getParagraphs();
    const SPACE = 7.2;  // one typewriter character is about 7.2 points wide at 12 pt

    // How much space usually sits between lines; anything clearly more is a stanza break.
    const gaps = paragraphs.map((p, i) => (p.getSpacingBefore() || 0) + (i ? (paragraphs[i - 1].getSpacingAfter() || 0) : 0));
    const counts = {};
    gaps.slice(1).forEach(g => { counts[g] = (counts[g] || 0) + 1; });
    const usual = Number(Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || 0);

    // A prose poem is written in paragraphs (lines far longer than a line of verse). Word separates
    // paragraphs with the same small space every time, so give each paragraph its own blank line.
    const proseParagraphs = paragraphs.some(p => p.getText().length > 120);

    // If the poet marked stanza breaks with empty lines, trust those and ignore paragraph spacing,
    // which Word often sets unevenly from line to line.
    const hasBlankLines = paragraphs.some((p, i) => i > 0 && i < paragraphs.length - 1 && !p.getText().trim());

    const lines = [];
    paragraphs.forEach((p, i) => {
        const text = p.getText();
        const breakBefore = proseParagraphs || (!hasBlankLines && gaps[i] >= usual + 6);
        if (i > 0 && text.trim() && breakBefore && lines.length && lines[lines.length - 1].text.trim()) {
            lines.push({ text: "", html: "" });
        }
        const start = p.getIndentStart() || 0;
        const first = p.getIndentFirstLine();
        const pieces = paragraphHtml_(p);
        text.split(/\r|\n|\u000b/).forEach((piece, j) => {
            const indent = j === 0 && first !== null && first !== undefined ? first : start;
            const spaces = piece.trim() ? " ".repeat(Math.max(0, Math.round(indent / SPACE))) : "";
            lines.push({ text: piece, html: spaces + (pieces[j] || "") });
        });
    });
    return lines;
}

/** One paragraph as HTML lines, with italic and bold kept. Soft line breaks start a new line. */
function paragraphHtml_(paragraph) {
    const text = paragraph.editAsText();
    const full = text.getText();
    const out = [""];
    if (!full) return out;
    const starts = text.getTextAttributeIndices();
    starts.forEach((from, k) => {
        const to = k + 1 < starts.length ? starts[k + 1] : full.length;
        const italic = text.isItalic(from), bold = text.isBold(from);
        full.slice(from, to).split(/\r|\n|\u000b/).forEach((piece, j) => {
            if (j > 0) out.push("");
            if (!piece) return;
            let html = esc_(piece);
            if (piece.trim()) {
                if (italic) html = `<em>${html}</em>`;
                if (bold) html = `<strong>${html}</strong>`;
            }
            out[out.length - 1] += html;
        });
    });
    return out;
}

/** Drops blank lines at the start and end, and the title if the draft starts with it. */
function trimDraftLines_(lines, title) {
    lines = lines.slice();
    const blank = l => !l.text.trim();
    while (lines.length && blank(lines[0])) lines.shift();
    if (lines.length && lines[0].text.trim().toLowerCase() === title.trim().toLowerCase()) lines.shift();
    while (lines.length && blank(lines[0])) lines.shift();
    while (lines.length && blank(lines[lines.length - 1])) lines.pop();
    return lines.map(l => ({ text: l.text, html: l.html.replace(/\s+$/, "") }));
}

/**
 * Splits off a note at the end of the draft. The note starts at a line that says
 * "NOTE:" or "Notes:" (any capitalization); everything after it is the note.
 * Returns { lines: the poem, notes: [html paragraphs] }.
 */
function splitNotes_(lines) {
    const marker = /^\s*notes?\s*:/i;
    const at = lines.findIndex(l => marker.test(l.text));
    if (at < 0) return { lines: lines, notes: [] };
    const notes = [];
    const rest = lines[at].html.replace(/^(\s*(?:<(?:em|strong)>)*)\s*notes?\s*:\s*/i, "$1").trim();
    if (rest.replace(/<[^>]+>/g, "").trim()) notes.push(rest);
    lines.slice(at + 1).forEach(l => { if (l.text.trim()) notes.push(l.html.trim()); });
    const poem = lines.slice(0, at);
    while (poem.length && !poem[poem.length - 1].text.trim()) poem.pop();
    return { lines: poem, notes: notes };
}

function uniqueFileName_(title, catalogText) {
    const slug = title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
        .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "untitled";
    let name = slug + ".html", n = 2;
    while (catalogText.indexOf(`"${name}"`) >= 0) name = `${slug}-${n++}.html`;
    return name;
}

/** Adds the piece to js/poems.js, or updates its line if it's already there. */
function updateCatalog_(content, piece) {
    const start = content.indexOf("const POEMS = [");
    const end = content.indexOf("];", start);
    if (start < 0 || end < 0) throw new Error("couldn't read js/poems.js.");
    const block = content.slice(start, end);
    const entries = block.split("\n").filter(line => /^\s*\{.*\}\s*,?\s*$/.test(line))
                         .map(line => line.trim().replace(/,$/, ""));

    const nos = entries.map(e => Number((e.match(/no:\s*(\d+)/) || [])[1]) || 0);
    const index = entries.findIndex(e => e.indexOf(`file: "${piece.file}"`) >= 0);
    const no = index >= 0 ? nos[index] : Math.max(0, ...nos) + 1;

    const q = JSON.stringify;
    let line = `{ no: ${no}, title: ${q(piece.title)}, author: ${q(piece.author)}, discipline: ${q(piece.discipline)}, ` +
               `date: ${q(piece.date)}, file: ${q(piece.file)}`;
    if (piece.form) line += `, form: ${q(piece.form)}`;
    line += " }";

    if (index >= 0) entries[index] = line; else entries.push(line);
    const newBlock = "const POEMS = [\n" + entries.map(e => "    " + e).join(",\n") + "\n";
    return { content: content.slice(0, start) + newBlock + content.slice(end), no: no };
}

function buildPage_(p) {
    const isProse = !!p.form;
    const pageUrl = SITE + p.folder + p.file;
    // A title can mark italics with underscores, e.g. "Siblings Pray to the _Cyclomedusa_".
    const plainTitle = p.title.replace(/_([^_]+)_/g, "$1");
    const titleHtml = esc_(p.title).replace(/_([^_]+)_/g, "<em>$1</em>");
    const description = `“${plainTitle}” by ${p.author}, published in The Specimen Review.`;
    const back = p.discipline === "uncatalogued"
        ? (isProse ? "More uncatalogued work" : "More uncatalogued poems")
        : `More ${p.disciplineName} ${isProse ? "work" : "poems"}`;
    const ld = {
        "@context": "https://schema.org", "@type": "CreativeWork",
        "genre": isProse ? (p.form === "fiction" ? "Fiction" : "Nonfiction") : "Poetry",
        "name": plainTitle, "author": { "@type": "Person", "name": p.author },
        "datePublished": p.date, "url": pageUrl,
        "isPartOf": { "@type": "WebSite", "name": "The Specimen Review", "url": SITE }
    };
    const body = p.keptBody
        ? `<!-- layout set by hand -->${p.keptBody}<!-- end layout -->`
        : isProse
        ? `<div class="prose-text">\n` +
          p.lines.filter(l => l.text.trim()).map(l => `            <p>${l.html.trim()}</p>`).join("\n") +
          `\n        </div>`
        : `<div class="poem-text">${p.lines.map(l => l.html).join("\n")}</div>`;
    const notes = p.notes && p.notes.length ? `
    <aside class="poem-notes" aria-label="${p.notes.length > 1 ? "Notes" : "Note"}">
        <h2>${p.notes.length > 1 ? "Notes" : "Note"}</h2>
${p.notes.map(n => `        <p>${n}</p>`).join("\n")}
    </aside>
` : "";
    const bio = p.bio ? `
    <section class="author-bio" aria-labelledby="bio-heading">
        <h2 id="bio-heading">About ${esc_(p.author)}</h2>
        <p>${esc_(p.bio)}</p>
    </section>
` : "";

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${esc_(plainTitle)} — The Specimen Review</title>
    <meta name="description" content="${esc_(description)}">
    <meta property="og:title" content="${esc_(plainTitle)} — The Specimen Review">
    <meta property="og:description" content="${esc_(description)}">
    <meta property="og:image" content="https://thespecimenreview.org/images/tree.webp">
    <link rel="canonical" href="${pageUrl}">
    <link rel="icon" href="../images/leaf2-sm.webp">
    <link rel="preload" href="../fonts/im-fell-english-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="../fonts/courier-prime-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="../css/style.css">
    <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
</head>
<body data-root="../" data-bed="${p.discipline}">

<a class="visually-hidden" href="#main">Skip to content</a>

<header class="site-header">
    <a class="wordmark" href="../index.html">The Specimen Review</a>
    <nav class="site-nav" aria-label="Main">
        <ul>
            <li><a href="../garden.html">Garden</a></li>
            <li><a href="../issue1.html">Issues</a></li>
            <li><a href="../about.html">About</a></li>
            <li><a href="../about.html#support">Support</a></li>
            <li><a href="../submit.html" class="nav-submit">Submit</a></li>
        </ul>
    </nav>
</header>

<main id="main" class="poem-page${isProse ? " prose-page" : ""}${p.keptClasses ? " " + p.keptClasses : ""}">
    <a class="back" href="../disciplines/${p.discipline}.html">${esc_(back)}</a>

    <article>
        <h1>${titleHtml}</h1>
        <p class="poem-byline">by ${esc_(p.author)}</p>

${body}
    </article>
${notes}
    <div class="poem-label" data-poem-label></div>
${bio}</main>

<footer class="site-footer">
    <p>&copy; 2025&ndash;<span data-year>2026</span> <em>The Specimen Review</em>. All work &copy; its respective authors.</p>
    <p><a href="mailto:thespecimenreview@gmail.com">thespecimenreview@gmail.com</a></p>
</footer>

<script src="../js/poems.js"></script>
<script src="../js/site.js"></script>
</body>
</html>
`;
}


// ---------- GitHub ----------

function githubToken_() {
    const token = PropertiesService.getScriptProperties().getProperty("GITHUB_TOKEN");
    if (!token) throw new Error("add your GITHUB_TOKEN in Project Settings > Script properties.");
    return token;
}

/**
 * The hand-set part of a published page, if it has one: the poem between the
 * "layout set by hand" markers, and the extra page classes that go with it (wide-poem, has-art).
 */
function keptLayout_(html) {
    const m = html.match(/<!-- layout set by hand -->([\s\S]*?)<!-- end layout -->/);
    if (!m) return null;
    const main = html.match(/<main id="main" class="([^"]*)"/);
    const classes = main ? main[1].split(/\s+/).filter(c => c && c !== "poem-page" && c !== "prose-page").join(" ") : "";
    return { body: m[1], classes: classes };
}

function githubGet_(path, allowMissing) {
    const response = UrlFetchApp.fetch(
        `https://api.github.com/repos/${GITHUB_REPO}/contents/${path}?ref=${GITHUB_BRANCH}`,
        { headers: { Authorization: "Bearer " + githubToken_(), Accept: "application/vnd.github+json" },
          muteHttpExceptions: true });
    if (response.getResponseCode() === 404 && allowMissing) return null;
    if (response.getResponseCode() >= 300) throw new Error(`GitHub said ${response.getResponseCode()} for ${path}.`);
    const data = JSON.parse(response.getContentText());
    const content = Utilities.newBlob(Utilities.base64Decode(data.content.replace(/\n/g, ""))).getDataAsString("UTF-8");
    return { content: content, sha: data.sha };
}

function githubPut_(path, content, sha, message) {
    const payload = { message: message, branch: GITHUB_BRANCH,
                      content: Utilities.base64Encode(content, Utilities.Charset.UTF_8) };
    if (sha) payload.sha = sha;
    const response = UrlFetchApp.fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/${path}`, {
        method: "put", contentType: "application/json", payload: JSON.stringify(payload),
        headers: { Authorization: "Bearer " + githubToken_(), Accept: "application/vnd.github+json" },
        muteHttpExceptions: true });
    if (response.getResponseCode() >= 300) {
        throw new Error(`GitHub wouldn't save ${path} (${response.getResponseCode()}). Check the token's permissions.`);
    }
}


// ---------- Helpers ----------

function getSheet_() {
    const props = PropertiesService.getScriptProperties();
    const id = props.getProperty("SHEET_ID");
    let spreadsheet = id ? SpreadsheetApp.openById(id) : null;
    if (!spreadsheet) {
        spreadsheet = SpreadsheetApp.create(SHEET_NAME);
        spreadsheet.getSheets()[0].getRange(1, 1, 1, SUBMISSION_COLUMNS.length).setValues([SUBMISSION_COLUMNS]);
        props.setProperty("SHEET_ID", spreadsheet.getId());
    }
    return spreadsheet.getSheetByName("Submissions") || spreadsheet.getSheets()[0];
}

function getFolder_(name, key) {
    const props = PropertiesService.getScriptProperties();
    const id = props.getProperty(key);
    if (id) return DriveApp.getFolderById(id);
    const folder = DriveApp.createFolder(name);
    props.setProperty(key, folder.getId());
    return folder;
}

/** The column with this header in a tab, added at the end (styled like the other headers) if it's missing. */
function logColumn_(sheet, name) {
    const cols = headerMap_(sheet);
    if (cols[name]) return cols[name];
    const col = sheet.getLastColumn() + 1;
    sheet.getRange(1, col).setValue(name);
    sheet.getRange(1, 1).copyFormatToRange(sheet, col, col, 1, 1);
    sheet.setColumnWidth(col, 320);
    sheet.getRange(2, col, Math.max(sheet.getMaxRows() - 1, 1)).setWrap(true).setVerticalAlignment("top");
    return col;
}

/** { "Header name": column number } for the first row of a tab. */
function headerMap_(sheet) {
    const headers = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0];
    const map = {};
    headers.forEach((h, i) => { if (h) map[String(h)] = i + 1; });
    return map;
}

function appendByHeader_(sheet, values) {
    const cols = headerMap_(sheet);
    const width = Math.max(...Object.keys(cols).map(h => cols[h]));
    const row = new Array(width).fill("");
    Object.keys(values).forEach(h => { if (cols[h]) row[cols[h] - 1] = values[h]; });
    sheet.appendRow(row);
}

function findSubmission_(sheet, number) {
    const data = sheet.getDataRange().getValues();
    const headers = data[0].map(String);
    const numberCol = headers.indexOf("Number");
    for (let r = 1; r < data.length; r++) {
        if (String(data[r][numberCol]).trim().toUpperCase() === number) {
            const values = {};
            headers.forEach((h, i) => { values[h] = data[r][i]; });
            return { row: r + 1, values: values };
        }
    }
    return null;
}

function styleHeader_(sheet, width) {
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, width).setFontWeight("bold").setBackground("#ECEEE5");
}

function dropdown_(range, options) {
    range.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(options, true)
        .setAllowInvalid(true).build());
}

function setCell_(sheet, row, col, value) {
    sheet.getRange(row, col).setValue(value);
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
