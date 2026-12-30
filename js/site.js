/*
  Builds the lists of poems and field notes from js/poems.js.
  Any element with data-list="latest" or data-list="discipline"
  (plus data-discipline="chemistry") gets filled in automatically.
*/

// Pages inside /disciplines, /poems and /field-notes need "../" to reach the root.
const ROOT = document.body.dataset.root || "";

function formatDate(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" });
}

function disciplineName(id) {
    const found = DISCIPLINES.find(d => d.id === id);
    return found ? found.name : id;
}

function padNo(n) {
    return "No. " + String(n).padStart(3, "0");
}

// Poems live in /poems, Field Notes (short prose) in /field-notes.
function isProse(piece) {
    return piece.form === "fiction" || piece.form === "nonfiction";
}
function folder(piece) {
    return isProse(piece) ? "field-notes/" : "poems/";
}
function formName(piece) {
    if (piece.form === "fiction") return "Field note (fiction)";
    if (piece.form === "nonfiction") return "Field note (nonfiction)";
    return "Poem";
}

// A title can mark italics with underscores, e.g. "Siblings Pray to the _Cyclomedusa_" (a genus name).
const plainTitle = t => t.replace(/_([^_]+)_/g, "$1");
const titleHTML = t => t.replace(/_([^_]+)_/g, "<em>$1</em>");

// One herbarium-style label for one piece.
function labelHTML(poem, art) {
    const strip = art ? `<img class="label-art" src="${ROOT}images/art/${art}" alt="" loading="lazy">` : "";
    return `
        <li data-search="${(plainTitle(poem.title) + " " + poem.author).toLowerCase()}">
            <a class="label${art ? " has-art" : ""}" href="${ROOT}${folder(poem)}${poem.file}">${strip}
                <span class="label-no">${padNo(poem.no)}</span>
                <span class="label-title">${titleHTML(poem.title)}</span>
                <dl>
                    <dt>Form</dt><dd>${formName(poem)}</dd>
                    <dt>${isProse(poem) ? "Writer" : "Poet"}</dt><dd>${poem.author}</dd>
                    <dt>Discipline</dt><dd>${disciplineName(poem.discipline)}</dd>
                    <dt>Published</dt><dd>${formatDate(poem.date)}</dd>
                </dl>
            </a>
        </li>`;
}

// Pieces dated in the future (scheduled for an issue) stay hidden until that day.
const TODAY = new Date().toLocaleDateString("en-CA");
const LIVE = POEMS.filter(p => p.date <= TODAY);

function newestFirst(a, b) {
    return b.date.localeCompare(a.date) || b.no - a.no;
}

// Home page and Garden: the most recent pieces.
// data-count says how many; data-one-per-author shows only each writer's newest piece.
document.querySelectorAll('[data-list="latest"]').forEach(list => {
    const count = Number(list.dataset.count || 3);
    // Each card opens on a strip of Susan McChesney's pressed flowers
    const strips = ["mcchesney-waves.webp", "mcchesney-gold.webp", "mcchesney-blowing.webp", "mcchesney-free-spirit.webp", "mcchesney-coming-home.webp",
                    "mcchesney-sky-petals.webp", "mcchesney-river-blue.webp", "mcchesney-craggy-cliffs.webp", "mcchesney-purple-cliffs.webp", "mcchesney-exuberance.webp"];
    let pieces = [...LIVE].sort(newestFirst);
    if ("onePerAuthor" in list.dataset) {
        const seen = new Set();
        pieces = pieces.filter(p => {
            const who = p.author.trim().toLowerCase();
            if (seen.has(who)) return false;
            seen.add(who);
            return true;
        });
    }
    list.innerHTML = pieces.slice(0, count)
        .map((poem, i) => labelHTML(poem, strips[i % strips.length])).join("");
});

// Who tends each garden, shown under its title. Editors first, then stewards.
// Keep this in step with the masthead on about.html.
const GARDENERS = {
    agriculture:  { editors: ["Sid sibo"] },
    archaeology:  { editors: ["Sid sibo"] },
    astronomy:    { editors: ["Eric Paul Shaffer"], stewards: ["Lkhamaa Sanjaadorj"] },
    biology:      { editors: ["Alyssa Wang"] },
    botany:       { editors: ["Marelin Bermeo"] },
    compsci:      { editors: ["Eckart Schneider"] },
    ecology:      { editors: ["Eric Paul Shaffer"], stewards: ["Sid sibo"] },
    geology:      { editors: ["Isa Duckett"], stewards: ["Iris J Delong"] },
    marine:       { editors: ["Patricia Pedraza-Nafziger"], stewards: ["Rebecca Johnson Bista"] },
    medicine:     { editors: ["Monica Sharma"], stewards: ["Mollie Sternberg", "Kamna Balhara"] },
    paleontology: { editors: ["Iris J Delong"] },
    physics:      { editors: ["Eric Paul Shaffer"], stewards: ["Iris J Delong"] },
    psychology:   { editors: ["Patricia Pedraza-Nafziger"], stewards: ["Rebecca Johnson Bista"] },
    uncatalogued: { stewards: ["Eric Paul Shaffer", "Mollie Sternberg"] }
};

document.querySelectorAll(".bed-hero[data-bed]").forEach(hero => {
    const people = GARDENERS[hero.dataset.bed];
    if (!people) return;
    const and = names => names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names[names.length - 1] : names[0];
    const group = (names, role) => names && names.length
        ? `${and(names)} <span class="tended-role">(${role}${names.length > 1 ? "s" : ""})</span>` : "";
    const parts = [group(people.editors, "Garden Editor"), group(people.stewards, "Garden Steward")].filter(Boolean);
    const line = document.createElement("p");
    line.className = "bed-tended";
    line.innerHTML = "Tended by " + parts.join(", with ");
    hero.appendChild(line);
});

// Discipline pages: every poem in that discipline, with search.
document.querySelectorAll('[data-list="discipline"]').forEach(list => {
    const id = list.dataset.discipline;
    const poems = LIVE.filter(p => p.discipline === id).sort(newestFirst);
    const search = document.getElementById("search");

    if (poems.length === 0) {
        list.outerHTML = `<p class="empty">Nothing has been planted in this bed yet.
            Have a poem or story about ${disciplineName(id).toLowerCase()}?
            <a href="${ROOT}submit.html">Send it to us</a>.</p>`;
        if (search) search.hidden = true;
        return;
    }

    list.innerHTML = poems.map(p => labelHTML(p)).join("");

    if (search) {
        search.addEventListener("input", () => {
            const q = search.value.trim().toLowerCase();
            list.querySelectorAll("li").forEach(li => {
                li.hidden = q && !li.dataset.search.includes(q);
            });
        });
    }
});

// Field Notes page: every piece of prose, newest first.
document.querySelectorAll('[data-list="fieldnotes"]').forEach(list => {
    const notes = LIVE.filter(isProse).sort(newestFirst);
    if (notes.length === 0) {
        list.outerHTML = `<p class="empty">The first Field Notes arrive with Issue I.
            Have a short story or essay? <a href="${ROOT}submit.html">Send it to us</a>.</p>`;
        return;
    }
    list.innerHTML = notes.map(p => labelHTML(p)).join("");
});

// Each bed glows a different shade of green when you hover over it:
// sage, moss, mint, fern, pistachio, celadon, olive, seafoam, lichen...
const TINTS = ["#DCE8D2", "#CFE3C6", "#E1EED8", "#D3E6D8", "#E4EBCB", "#CFE2D6", "#DFE5C8",
               "#D6EBDF", "#E6EED9", "#D9E4C4", "#CDE0CF", "#E2EAD3", "#D5E8CB", "#DDE9DC"];

// Artists' insects that land on a bed when you hover over it (Michele Graham's drawings)
const BED_VISITORS = {
    entomology: `
        <span class="bed-visitors" aria-hidden="true">
            <img class="visitor visitor-moth" src="${ROOT}images/art/graham-moth.webp" alt="" width="577" height="547">
            <img class="visitor visitor-beetle" src="${ROOT}images/art/graham-caterpillar-hunter.webp" alt="" width="305" height="556">
        </span>`,
};

// Each garden's tagline, shown on its tile when you hover (the same lines as on the garden pages)
const BED_TAGLINES = {
    agriculture: "wheat and furrow", archaeology: "what the soil kept", astrology: "charts of the sky",
    astronomy: "far light", biology: "the living cell", botany: "leaf and root", chemistry: "bonds and reactions",
    compsci: "logic and code", ecology: "the whole web", entomology: "small lives that hum",
    geology: "stone and strata", marine: "tide line to the deep", mathematics: "proof and pattern",
    medicine: "the body, attended", neuroscience: "the mind at work", paleontology: "deep time",
    physics: "force and field", psychology: "the inner weather", zoology: "creatures great and small",
    uncatalogued: "between the beds",
};

// Garden: one bed per discipline
document.querySelectorAll('[data-list="beds"]').forEach(list => {
    list.innerHTML = DISCIPLINES.map((d, i) => `
            <li>
                <a class="bed${BED_VISITORS[d.id] ? " has-visitors" : ""}" style="--tint: ${TINTS[i % TINTS.length]}" href="disciplines/${d.id}.html">
                    <span class="bed-name">${d.name}</span>
                    <span class="bed-tagline">${BED_TAGLINES[d.id] || ""}</span>${BED_VISITORS[d.id] || ""}
                </a>
            </li>`).join("");
});

// Poem pages: other work by the same writer, or a way back to the Garden.
document.querySelectorAll('[data-poem-label]').forEach(box => {
    const file = location.pathname.split("/").pop();
    const poem = POEMS.find(p => p.file === file);
    const others = poem ? LIVE.filter(p => p.author === poem.author && p.file !== poem.file).sort(newestFirst) : [];
    if (others.length) {
        box.innerHTML = `<h2 class="more-heading">More by ${poem.author}</h2>
            <ul class="labels">${others.map(p => labelHTML(p)).join("")}</ul>`;
    } else {
        box.innerHTML = `<p class="back-to-garden"><a href="${ROOT}garden.html">Return to the Garden</a></p>`;
    }
});

// Discipline pages: fill in the blurb from the catalog.
document.querySelectorAll('[data-blurb]').forEach(el => {
    const d = DISCIPLINES.find(x => x.id === el.dataset.blurb);
    if (d) el.textContent = d.blurb;
});

// Falling leaves: fills a .leaf-fall layer with leaves that drift down its full height.
// Each leaf gets its own shade of green, size, speed and sway.
function addFallingLeaves(fall, count, height) {
    const random = (min, max) => min + Math.random() * (max - min);
    for (let i = 0; i < count; i++) {
        const leaf = document.createElement("img");
        leaf.src = `${ROOT}images/leaf${1 + (i % 3)}-sm.webp`;
        leaf.alt = "";
        leaf.className = "falling-leaf";
        const duration = height() / random(45, 120);          // slower and faster leaves
        leaf.style.cssText = [
            `left: ${random(0, 100)}%`,
            `width: ${random(12, 34)}px`,                     // small and large leaves
            `animation-duration: ${duration}s, ${random(3, 6)}s`,
            `animation-delay: -${random(0, duration)}s, -${random(0, 6)}s`,
            `--drift: ${random(-90, 90)}px`,
            `--spin: ${random(180, 540) * (Math.random() < 0.5 ? -1 : 1)}deg`,
            // different greens: lighter, deeper, more yellow or more blue
            `filter: hue-rotate(${random(-18, 22)}deg) saturate(${random(0.8, 1.5)}) brightness(${random(0.75, 1.3)})`,
            `opacity: ${random(0.55, 0.95)}`
        ].join(";");
        fall.appendChild(leaf);
    }
}

// Garden: leaves from the tree drift down the page, starting at the line under the header
// and passing behind the beds. They belong to the page, so they scroll with it.
// Each leaf gets its own shade of green, size, speed and sway.
const gardenMain = document.querySelector('[data-list="beds"]') && document.querySelector("main");
if (gardenMain && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const fall = document.createElement("div");
    fall.className = "leaf-fall";
    fall.setAttribute("aria-hidden", "true");
    gardenMain.classList.add("has-leaves");
    gardenMain.prepend(fall);

    const height = () => gardenMain.offsetHeight;
    addFallingLeaves(fall, 18, height);

    // The leaves fall the full length of the page content.
    const setFall = () => fall.style.setProperty("--fall", `${height() + 60}px`);
    setFall();
    window.addEventListener("resize", setFall);
}

// Homepage: leaves rain through the lavender band behind the monthly feature
const featureBand = document.querySelector(".home-band-water");
if (featureBand && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const fall = document.createElement("div");
    fall.className = "leaf-fall";
    fall.setAttribute("aria-hidden", "true");
    featureBand.prepend(fall);
    const height = () => featureBand.offsetHeight;
    addFallingLeaves(fall, 16, height);
    const setFall = () => fall.style.setProperty("--fall", `${height() + 60}px`);
    setFall();
    window.addEventListener("resize", setFall);
}

/*
  Poems: keep the poet's line breaks on small screens.
  Each line of a poem becomes its own block, so a line that's too long for the
  screen wraps with a hanging indent instead of looking like a new line, and
  the poem is told its longest line so the type can shrink a little to fit it.
*/
function layoutPoem(poem) {
    // Prose poems are written in paragraphs: leave them to wrap like prose.
    if (poem.textContent.split("\n").some(l => l.length > 120)) return;

    const lines = [[]];
    for (const node of [...poem.childNodes]) {
        if (node.nodeType === Node.TEXT_NODE) {
            node.data.split("\n").forEach((part, i) => {
                if (i > 0) lines.push([]);
                if (part) lines[lines.length - 1].push(document.createTextNode(part));
            });
        } else if (node.nodeName === "BR") {
            lines.push([]);
        } else {
            lines[lines.length - 1].push(node);
        }
    }
    while (lines.length && lines[lines.length - 1].length === 0) lines.pop();
    while (lines.length && lines[0].length === 0) lines.shift();

    // A tab counts as moving to the next multiple of 4 characters, like tab-size: 4.
    const width = (text, start = 0) => {
        let col = start;
        for (const ch of text) col = ch === "\t" ? col + 4 - (col % 4) : col + 1;
        return col;
    };

    poem.textContent = "";
    let longest = 1;
    for (const nodes of lines) {
        const line = document.createElement("span");
        line.className = "poem-line";
        const first = nodes[0];
        let indent = 0;
        if (first && first.nodeType === Node.TEXT_NODE) {
            const lead = first.data.match(/^[ \t]*/)[0];
            indent = width(lead);
            first.data = first.data.slice(lead.length);
        }
        nodes.forEach(n => line.appendChild(n));
        if (!line.textContent.trim()) {
            line.textContent = "";
        } else {
            line.style.setProperty("--indent", indent);
            longest = Math.max(longest, width(line.textContent, indent));
        }
        poem.appendChild(line);
    }
    // A poem with wide indents or long lines gets a wider page, so its shape can stay whole.
    if (longest > 66) poem.closest(".poem-page")?.classList.add("wide-poem");
    // Shrink the type only for lines that can fit at a comfortable size;
    // longer lines just wrap with the hanging indent.
    if (longest <= 100) {
        poem.style.setProperty("--longest-line", longest);
        poem.classList.add("fit-lines");
    }
}

/*
  Footnotes: poets mark them in the poem as *1, *2 ... and number the notes
  "1.", "2." ... This turns each *1 into a small raised 1 that links to its note
  (and back), and joins note lines that were split mid-sentence into whole
  paragraphs. Pages that are already tidy are left as they are.
*/
function tidyNotes(aside) {
    const paras = [...aside.querySelectorAll("p")];
    const numbered = paras.some(p => /^\s*\d+\.\s/.test(p.textContent));
    let current = null;
    for (const p of paras) {
        const startsNote = numbered ? /^\s*\d+\.\s/.test(p.textContent) : !current;
        // Without numbers, only a line that carries on a sentence (it starts in lowercase, after a
        // line with no closing punctuation) is joined to the one before. Lists of names stay as lines.
        const continues = /^\s*[a-z]/.test(p.textContent)
            && current && !/[.!?\u201D"\)]\s*$/.test(current.textContent);
        if (startsNote || (!numbered && !continues) || !current) { current = p; continue; }
        current.append(" ", ...p.childNodes);
        p.remove();
    }
    if (!numbered) return;
    aside.querySelectorAll("p").forEach(p => {
        const m = p.textContent.match(/^\s*(\d+)\./);
        if (!m || p.id) return;
        p.id = `note-${m[1]}`;
        const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
        const first = walker.nextNode();
        if (!first) return;
        first.data = first.data.replace(/^\s*\d+\.\s*/, "");
        const back = document.createElement("a");
        back.className = "note-back";
        back.href = `#ref-${m[1]}`;
        back.setAttribute("aria-label", "Back to the poem");
        back.textContent = `${m[1]}.`;
        p.prepend(back, " ");
    });
}

function linkFootnotes(poem) {
    const walker = document.createTreeWalker(poem, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    for (const node of texts) {
        const parts = node.data.split(/ ?\*(\d+)/);
        if (parts.length === 1) continue;
        const frag = document.createDocumentFragment();
        parts.forEach((part, i) => {
            if (i % 2 === 0) { if (part) frag.append(part); return; }
            const sup = document.createElement("sup");
            sup.className = "note-ref";
            sup.innerHTML = `<a href="#note-${part}" id="ref-${part}" aria-label="Note ${part}">${part}</a>`;
            frag.append(sup);
        });
        node.replaceWith(frag);
    }
}

/* In prose (Field Notes), a paragraph that's entirely bold is a section label. */
document.querySelectorAll(".prose-text p").forEach(p => {
    const bold = p.querySelector("strong, b");
    if (bold && p.children.length === 1 && p.textContent.trim() === bold.textContent.trim()) {
        p.classList.add("prose-heading");
        p.setAttribute("role", "heading");
        p.setAttribute("aria-level", "2");
    }
});

document.querySelectorAll(".poem-notes").forEach(tidyNotes);
document.querySelectorAll(".poem-text").forEach(poem => { linkFootnotes(poem); layoutPoem(poem); });


// Artwork spreads: the art drifts a little slower than the page as you scroll
(function () {
    var art = document.querySelectorAll('.spread-art');
    if (!art.length || window.matchMedia('(prefers-reduced-motion: reduce), (max-width: 860px)').matches) return;
    var ticking = false;
    function drift() {
        var mid = window.innerHeight / 2;
        art.forEach(function (img) {
            var r = img.getBoundingClientRect();
            var offset = (r.top + r.height / 2 - mid) * -0.05;
            img.style.transform = 'translateY(' + offset.toFixed(1) + 'px)';
        });
        ticking = false;
    }
    window.addEventListener('scroll', function () {
        if (!ticking) { requestAnimationFrame(drift); ticking = true; }
    }, { passive: true });
    drift();
})();

// Monthly feature: switch between the Korean original and the English translation
document.querySelectorAll('[data-feature-toggle]').forEach(function (button) {
    var feature = button.closest('.feature');
    var ko = feature.querySelector('[data-lang="ko"]');
    var en = feature.querySelector('[data-lang="en"]');
    button.addEventListener('click', function () {
        var showEnglish = button.getAttribute('aria-pressed') !== 'true';
        button.setAttribute('aria-pressed', String(showEnglish));
        var show = showEnglish ? en : ko, hide = showEnglish ? ko : en;
        hide.classList.add('is-hidden');
        hide.setAttribute('aria-hidden', 'true');
        show.classList.remove('is-hidden');
        show.removeAttribute('aria-hidden');
        show.classList.remove('is-entering');
        void show.offsetWidth;
        show.classList.add('is-entering');
    });
});

// Home: the Latest work cards fade in when the section scrolls into view
(function () {
    var list = document.querySelector('[data-list="latest"]');
    if (!list || !('IntersectionObserver' in window)) return;
    document.documentElement.classList.add('fade-ready');
    var io = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) { list.classList.add('is-shown'); io.disconnect(); }
    }, { threshold: 0.15 });
    io.observe(list);
})();

// Garden: stretch the painting behind the beds to the full visible width of the window
(function () {
    var els = document.querySelectorAll('.garden-beds, .bed-hero, .home-band-water');
    if (!els.length) return;
    function fit() {
        els.forEach(function (el) {
            var left = el.getBoundingClientRect().left;
            el.style.setProperty('--bleed-left', (-left) + 'px');
            el.style.setProperty('--bleed-width', document.documentElement.clientWidth + 'px');
        });
    }
    fit();
    window.addEventListener('resize', fit);
})();

// A poem or Field Notes page published before its data-bed tag existed: look up its garden
(function () {
    if (document.body.dataset.bed || !window.POEMS) return;
    var file = location.pathname.split("/").pop();
    var dir = location.pathname.split("/").slice(-2, -1)[0];
    if (dir !== "poems" && dir !== "field-notes") return;
    var piece = POEMS.find(function (p) { return p.file === file; });
    if (piece) document.body.dataset.bed = piece.discipline;
})();

// Garden: search every poem, poet and garden at once
(function () {
    var input = document.getElementById('garden-search');
    if (!input) return;
    var results = document.querySelector('[data-garden-results]');
    var status = document.getElementById('garden-search-status');
    var norm = function (t) { return (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };

    function run() {
        var q = norm(input.value.trim());
        var beds = document.querySelectorAll('.beds .bed');
        if (!q) {
            results.hidden = true; results.innerHTML = '';
            beds.forEach(function (b) { b.classList.remove('is-dimmed'); });
            status.textContent = '';
            return;
        }
        var matches = LIVE.filter(function (p) {
            return norm(plainTitle(p.title) + ' ' + p.author + ' ' + disciplineName(p.discipline)).indexOf(q) !== -1;
        }).sort(newestFirst);
        var lit = {};
        matches.forEach(function (p) { lit[p.discipline] = true; });
        DISCIPLINES.forEach(function (d) { if (norm(d.name).indexOf(q) !== -1) lit[d.id] = true; });
        beds.forEach(function (b) {
            var id = b.getAttribute('href').split('/').pop().replace('.html', '');
            b.classList.toggle('is-dimmed', !lit[id]);
        });
        results.innerHTML = matches.slice(0, 9).map(function (p) { return labelHTML(p); }).join('');
        results.hidden = matches.length === 0;
        var n = matches.length;
        status.textContent = n === 0
            ? 'Nothing has sprouted for \u201c' + input.value.trim() + '\u201d yet.'
            : n + (n === 1 ? ' piece' : ' pieces') + ' found' + (n > 9 ? ', showing the newest 9' : '') + '.';
    }
    input.addEventListener('input', run);
})();

// Footer: credit for the pressed-flower art in the header
document.querySelectorAll(".site-footer").forEach(footer => {
    const credit = document.createElement("p");
    credit.className = "header-credit";
    credit.innerHTML = 'Header art: Susan McChesney, <em>Sky Petals</em>, pressed flowers.';
    footer.appendChild(credit);
});

// Footer: keep the copyright range current (2025 to this year)
document.querySelectorAll("[data-year]").forEach(el => { el.textContent = new Date().getFullYear(); });
