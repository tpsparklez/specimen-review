/*
  Submission form.
  Sends the form to a Google Apps Script web app, which saves the file
  to Google Drive, logs it in a Google Sheet, and emails the editor.
  Setup steps are in apps-script/README.md.
*/

// The link lives in js/config.js so the newsletter signup can use it too.
const SUBMIT_URL = INBOX_URL;

const EDITOR_EMAIL = "thespecimenreview@gmail.com";
const MAX_MB = 10;
const MAX_BIO_WORDS = 50;

const form = document.getElementById("submission-form");
const fileInput = document.getElementById("file");
const dropzone = document.getElementById("dropzone");
const fileStatus = document.getElementById("file-status");
const bio = document.getElementById("bio");
const bioCount = document.getElementById("bio-count");
const status = document.getElementById("form-status");
const sendButton = document.getElementById("send");

if (!SUBMIT_URL) {
    document.getElementById("setup-notice").hidden = false;
}

// ---- Bio word counter ----
function wordCount(text) {
    return text.trim() ? text.trim().split(/\s+/).length : 0;
}
bio.addEventListener("input", () => {
    const n = wordCount(bio.value);
    bioCount.textContent = `${n} / ${MAX_BIO_WORDS} words`;
    bioCount.classList.toggle("over", n > MAX_BIO_WORDS);
});

// ---- File picker and drag-and-drop ----
function showFile() {
    const file = fileInput.files[0];
    if (file) {
        fileStatus.textContent = `${file.name} (${(file.size / 1024 / 1024).toFixed(1)} MB)`;
        dropzone.classList.add("has-file");
    } else {
        fileStatus.textContent = "Choose a file or drop it here";
        dropzone.classList.remove("has-file");
    }
}
fileInput.addEventListener("change", showFile);
["dragenter", "dragover"].forEach(evt =>
    dropzone.addEventListener(evt, () => dropzone.classList.add("is-over")));
["dragleave", "drop"].forEach(evt =>
    dropzone.addEventListener(evt, () => dropzone.classList.remove("is-over")));

// ---- Validation ----
function setError(input, message) {
    const field = input.closest(".field") || input.closest(".check");
    let error = field.querySelector(".field-error");
    if (message) {
        if (!error) {
            error = document.createElement("span");
            error.className = "field-error";
            error.id = input.id + "-error";
            field.appendChild(error);
        }
        error.textContent = message;
        input.setAttribute("aria-invalid", "true");
    } else {
        if (error) error.remove();
        input.removeAttribute("aria-invalid");
    }
    return !message;
}

function validate() {
    const checks = [
        [form.name, form.name.value.trim() ? "" : "Enter your name."],
        [form.email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.value.trim()) ? "" : "Enter a valid email address."],
        [bio, wordCount(bio.value) <= MAX_BIO_WORDS ? "" : `Shorten your bio to ${MAX_BIO_WORDS} words or fewer.`],
        [form.titles, form.titles.value.trim() ? "" : "Enter the title of your work."],
        [form.discipline, form.discipline.value ? "" : "Choose a discipline."],
        [fileInput, fileProblem()],
        [form.agree, form.agree.checked ? "" : "Confirm you've read the guidelines."]
    ];
    let firstBad = null;
    checks.forEach(([input, msg]) => {
        if (!setError(input, msg) && !firstBad) firstBad = input;
    });
    if (firstBad) firstBad.focus();
    return !firstBad;
}

function fileProblem() {
    const file = fileInput.files[0];
    if (!file) return "Attach your work as a Word document.";
    if (!/\.docx?$/i.test(file.name)) return "Please send a Word document (.doc or .docx). It keeps your spacing exactly as you set it.";
    if (file.size > MAX_MB * 1024 * 1024) return `This file is over ${MAX_MB} MB. Try removing images or extra pages.`;
    return "";
}

// "Poetry" sends titles as typed; prose gets a tag like "[Fiction] My Story",
// so it shows up in your email subject and the Sheet.
function taggedTitles() {
    const kind = form.querySelector('input[name="kind"]:checked').value;
    const titles = form.titles.value.trim();
    return kind === "Poetry" ? titles : `[${kind}] ${titles}`;
}

// ---- Sending ----
function escapeHTML(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
}

function readAsBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(",")[1]);
        reader.onerror = () => reject(new Error("Could not read the file."));
        reader.readAsDataURL(file);
    });
}

// "A newsletter or group: Baltimore Mineral Society", or just one of the two.
function heardAbout() {
    const choice = form.heard.value;
    const detail = form.heardDetail.value.trim();
    return [choice, detail].filter(Boolean).join(": ");
}

function mailtoFallback() {
    const subject = encodeURIComponent(`Submission: ${taggedTitles()} (${form.discipline.value})`);
    const body = encodeURIComponent(
        `Name: ${form.name.value}\nDiscipline: ${form.discipline.value}\n` +
        `Titles: ${taggedTitles()}\nSimultaneous: ${form.simultaneous.checked ? "yes" : "no"}\n` +
        `OK to share on Instagram: ${form.instagram.checked ? "yes" : "no"}\n` +
        `Heard about us: ${heardAbout() || "(not given)"}\n\n` +
        `Bio: ${bio.value}\n\n(My manuscript is attached.)`);
    return `mailto:${EDITOR_EMAIL}?subject=${subject}&body=${body}`;
}

form.addEventListener("submit", async event => {
    event.preventDefault();
    status.textContent = "";
    status.classList.remove("error");

    if (!validate()) return;

    // Not set up yet: open an email instead so no one is stuck.
    if (!SUBMIT_URL) {
        status.innerHTML = `Online submissions aren't switched on yet, so we've opened an email for you.
            Attach your file and send it. If nothing opened, write to
            <a href="mailto:${EDITOR_EMAIL}">${EDITOR_EMAIL}</a>.`;
        window.location.href = mailtoFallback();
        return;
    }

    sendButton.disabled = true;
    sendButton.textContent = "Sending…";

    try {
        const file = fileInput.files[0];
        const payload = {
            name: form.name.value.trim(),
            email: form.email.value.trim(),
            bio: bio.value.trim(),
            titles: taggedTitles(),
            kind: form.querySelector('input[name="kind"]:checked').value,
            discipline: form.discipline.value,
            simultaneous: form.simultaneous.checked,
            instagram: form.instagram.checked,
            heard: heardAbout(),
            website: form.website.value,           // spam trap
            file: { name: file.name, type: file.type || "application/octet-stream", data: await readAsBase64(file) }
        };

        // Sent as plain text so the browser doesn't need extra permission from Google.
        const response = await fetch(SUBMIT_URL, { method: "POST", body: JSON.stringify(payload) });
        const result = await response.json();
        if (!result.ok) throw new Error(result.error || "The submission wasn't saved.");

        document.getElementById("accession").textContent = result.id;
        document.getElementById("receipt-email").textContent = payload.email;
        form.hidden = true;
        const receipt = document.getElementById("receipt");
        receipt.hidden = false;
        receipt.focus();
    } catch (err) {
        status.classList.add("error");
        status.innerHTML = `Your submission didn't go through (${escapeHTML(err.message)}). Try again, or email your work to
            <a href="${mailtoFallback()}">${EDITOR_EMAIL}</a>.`;
    } finally {
        sendButton.disabled = false;
        sendButton.textContent = "Send submission";
    }
});
