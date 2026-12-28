/*
  THE CATALOG — every published poem and every discipline lives here.

  To publish a new poem:
    1. Copy poems/_template.html, rename it, and paste in the poem.
    2. Add one entry to POEMS below (newest can go anywhere; the site sorts by date).

  To publish a field note (short prose):
    1. Copy field-notes/_template.html, rename it, and paste in the piece.
    2. Add an entry to POEMS below with  form: "fiction"  or  form: "nonfiction",
       and file set to the new file's name. Entries without a form are poems.
  The home page, the Garden counts, and each discipline page update on their own.
*/

const DISCIPLINES = [
    { id: "agriculture",  name: "Agriculture",      blurb: "Poems grown from the soil." },
    { id: "archaeology",  name: "Archaeology",      blurb: "Poems that dig into the past." },
    { id: "astrology",    name: "Astrology",        blurb: "Poems from the stars." },
    { id: "astronomy",    name: "Astronomy",        blurb: "Poems exploring the cosmos." },
    { id: "biology",      name: "Biology",          blurb: "Poems exploring living systems, from cellular processes and molecular interactions to organisms and ecosystems." },
    { id: "botany",     name: "Botany",         blurb: "Poems of roots, leaves, seeds, and blossoms: the lives of plants." },
    { id: "chemistry",    name: "Chemistry",        blurb: "Poems engaging chemical structures, reactions, and molecular thought." },
    { id: "compsci",      name: "Computer Science", blurb: "Poems that explore algorithms, code, computation, and the logic underlying digital systems." },
    { id: "ecology",      name: "Ecology",          blurb: "Poems of forests, fields, and waters, and the living webs that hold them together." },
    { id: "entomology", name: "Entomology",     blurb: "Poems of bees, moths, beetles, and the small lives that hum around us." },
    { id: "geology",      name: "Geology",          blurb: "Poems shaped by rock, deep time, and the slow movements of the earth." },
    { id: "marine",       name: "Marine Science",   blurb: "Poems from the tide line to the deep: oceans, reefs, currents, and the life they hold." },
    { id: "mathematics",  name: "Mathematics",      blurb: "Poems that intersect with math." },
    { id: "medicine",     name: "Medicine",         blurb: "Poems examining the human body, clinical practice, and the science of healing." },
    { id: "neuroscience", name: "Neuroscience",     blurb: "Poems exploring the brain and cognition." },
    { id: "paleontology", name: "Paleontology",     blurb: "Poems digging into the history of life through fossils and ancient organisms." },
    { id: "physics",      name: "Physics",          blurb: "Poems investigating fundamental physics principles." },
    { id: "psychology", name: "Psychology",     blurb: "Poems of the mind: memory, emotion, perception, and the ways we behave." },
    { id: "zoology",      name: "Zoology",          blurb: "Poems analyzing animal morphology, behavior, physiology, and ecological dynamics." },
    { id: "uncatalogued", name: "Uncatalogued",     blurb: "Work that crosses fields or escapes them entirely: specimens awaiting classification." }
];

// date is YEAR-MONTH-DAY. "no" is the specimen number shown on the label.
const POEMS = [
    { no: 1, title: "Resonance Structures",                  author: "Tessa Pyun",        discipline: "chemistry",   date: "2025-12-30", file: "resonance-structures.html" },
    { no: 2, title: "A Summer Day Near 45 Degrees Latitude", author: "Robert K. Mueller", discipline: "physics",   date: "2026-04-25", file: "A_summer_day_near.html" },
    { no: 4, title: "Cobwebbed Porcelain",                   author: "Robert K. Mueller", discipline: "chemistry",   date: "2026-04-25", file: "cobwebbed_porcelain.html" },
    { no: 5, title: "Large Numbers' Dream",                  author: "Sarthak Dassarma",  discipline: "mathematics", date: "2026-05-24", file: "largenumbers.html" },
    { no: 6, title: "Zero", author: "Eric Paul Shaffer", discipline: "mathematics", date: "2026-12-14", file: "zero.html" },
    { no: 7, title: "Under and Back from Anesthesia", author: "Eric Paul Shaffer", discipline: "medicine", date: "2026-12-14", file: "under-and-back-from-anesthesia.html" },
    { no: 8, title: "Nominal Aphasia", author: "Eric Paul Shaffer", discipline: "neuroscience", date: "2026-12-14", file: "nominal-aphasia.html" },
    { no: 9, title: "Frame of Mind", author: "Rikki Santer", discipline: "geology", date: "2026-12-14", file: "frame-of-mind.html" },
    { no: 10, title: "In The Ten-Gallon Tank", author: "Isabelle B.L", discipline: "marine", date: "2026-12-14", file: "in-the-ten-gallon-tank.html" },
    { no: 11, title: "The Terrain of Lemon Trees", author: "Reed Venrick", discipline: "agriculture", date: "2026-12-14", file: "the-terrain-of-lemon-trees.html" },
    { no: 12, title: "Where the Flower Reds", author: "Reed Venrick", discipline: "agriculture", date: "2026-12-14", file: "where-the-flower-reds.html" },
    { no: 13, title: "The Outline of a Man as a Small Tree", author: "Stephen Barile", discipline: "ecology", date: "2026-12-14", file: "the-outline-of-a-man-as-a-small-tree.html" },
    { no: 14, title: "Seed to Seed", author: "Sarthak Dassarma", discipline: "mathematics", date: "2026-12-20", file: "seed-to-seed.html" },
    { no: 15, title: "Letting Something Break", author: "Philip Gaber", discipline: "psychology", date: "2026-12-20", file: "letting-something-break.html" },
    { no: 17, title: "Just a Beginning", author: "Louis Faber", discipline: "astronomy", date: "2026-12-20", file: "just-a-beginning.html" },
    { no: 18, title: "Tock Tick", author: "Louis Faber", discipline: "physics", date: "2026-12-20", file: "tock-tick.html" },
    { no: 19, title: "At the Border", author: "Louis Faber", discipline: "astronomy", date: "2026-12-20", file: "at-the-border.html" },
    { no: 20, title: "Space Spaceship Time", author: "Louis Faber", discipline: "astronomy", date: "2026-12-20", file: "space-spaceship-time.html" },
    { no: 21, title: "Galling", author: "Susanna Schantz", discipline: "entomology", date: "2026-12-20", file: "galling.html" },
    { no: 22, title: "Copycat", author: "Susanna Schantz", discipline: "entomology", date: "2026-12-20", file: "copycat.html" },
    { no: 23, title: "Reproductive Rites", author: "Susanna Schantz", discipline: "botany", date: "2026-12-20", file: "reproductive-rites.html" },
    { no: 24, title: "Smoke (and Mirrors) Show", author: "Susanna Schantz", discipline: "zoology", date: "2026-12-20", file: "smoke-and-mirrors-show.html" },
    { no: 25, title: "Swamped", author: "Susanna Schantz", discipline: "ecology", date: "2026-12-20", file: "swamped.html" },
    { no: 26, title: "Lost to Follow-Up", author: "Bruno Andrade", discipline: "medicine", date: "2026-12-20", file: "lost-to-follow-up.html", form: "fiction" },
    { no: 27, title: "The Architecture of Sight", author: "Debadrita Paul", discipline: "neuroscience", date: "2026-12-21", file: "the-architecture-of-sight.html" },
    { no: 28, title: "Dragonfly", author: "Anne Canright", discipline: "entomology", date: "2026-12-22", file: "dragonfly.html" },
    { no: 29, title: "Costa Rica, Sierra Club Tour: Day Off", author: "Anne Canright", discipline: "biology", date: "2026-12-22", file: "costa-rica.html", form: "nonfiction" },
    { no: 30, title: "Flood Pulse", author: "Lisa Bellamy", discipline: "biology", date: "2026-12-22", file: "flood-pulse.html" },
    { no: 31, title: "A Proton's Guide to Positivity", author: "Doris Keziah Ndassi", discipline: "physics", date: "2026-12-22", file: "a-proton-s-guide-to-positivity.html" },
    { no: 32, title: "Some Days I'm a Neutron", author: "Doris Keziah Ndassi", discipline: "physics", date: "2026-12-22", file: "some-days-i-m-a-neutron.html" },
    { no: 33, title: "The Bragg Peak", author: "Doris Keziah Ndassi", discipline: "physics", date: "2026-12-22", file: "the-bragg-peak.html" },
    { no: 34, title: "Between My EKG Lines & I", author: "Chike Nzerue", discipline: "medicine", date: "2026-12-22", file: "between-my-ekg-lines-i.html" },
    { no: 35, title: "Pain", author: "Chike Nzerue", discipline: "medicine", date: "2026-12-22", file: "pain.html" },
    { no: 36, title: "Hospice", author: "Chike Nzerue", discipline: "medicine", date: "2026-12-22", file: "hospice.html" },
    { no: 37, title: "Urology Waiting Room", author: "Chike Nzerue", discipline: "medicine", date: "2026-12-22", file: "urology-waiting-room.html" },
    { no: 38, title: "Pulse Check", author: "Chike Nzerue", discipline: "medicine", date: "2026-12-22", file: "pulse-check.html" },
    { no: 39, title: "Soon After Sunset", author: "Pamela Hobart Carter", discipline: "zoology", date: "2026-12-22", file: "soon-after-sunset.html" },
    { no: 40, title: "Through a City Window", author: "Pamela Hobart Carter", discipline: "zoology", date: "2026-12-22", file: "through-a-city-window.html" },
    { no: 41, title: "I Talk to Trees", author: "Pamela Hobart Carter", discipline: "botany", date: "2026-12-22", file: "i-talk-to-trees.html" },
    { no: 42, title: "Aura as Abecedarian", author: "Pamela Hobart Carter", discipline: "neuroscience", date: "2026-12-22", file: "aura-as-acebecerian.html" },
    { no: 43, title: "Divining", author: "Don Heneghan", discipline: "geology", date: "2026-12-22", file: "divining.html" },
    { no: 44, title: "the cloudy mother, the matter", author: "Rebekah Wolman", discipline: "chemistry", date: "2026-12-22", file: "the-cloudy-mother.html" },
    { no: 45, title: "centrifugal, mineral", author: "Rebekah Wolman", discipline: "geology", date: "2026-12-22", file: "centrifugal-mineral.html" },
    { no: 46, title: "Theories of Form and Function", author: "Rebekah Wolman", discipline: "biology", date: "2026-12-22", file: "theories-of-form-and-function.html" },
    { no: 47, title: "The Heart Tilts", author: "Donal Byrne", discipline: "astronomy", date: "2026-12-23", file: "the-heart-tilts.html" },
    { no: 48, title: "Coastal Marine, Point Reyes", author: "Jennifer Litt", discipline: "ecology", date: "2026-12-23", file: "coastal-marine-point-reyes.html" },
    { no: 49, title: "Appreciation for Neuroscience", author: "Carla Schwartz", discipline: "neuroscience", date: "2026-12-23", file: "appreciation-for-neuroscience.html" },
    { no: 50, title: "Brumation in the Gloaming", author: "Paul Brooke", discipline: "zoology", date: "2026-12-23", file: "brumation-in-the-gloaming.html" },
    { no: 51, title: "Darwin", author: "Lisa Alexander Baron", discipline: "biology", date: "2026-12-23", file: "darwin.html" },
    { no: 52, title: "Thaw", author: "Kris Spencer", discipline: "ecology", date: "2026-12-23", file: "thaw.html" },
    { no: 53, title: "Transfiguration", author: "JK Miller", discipline: "entomology", date: "2026-12-25", file: "transfiguration.html" },
    { no: 54, title: "Bare-Throated Bell Bird", author: "JK Miller", discipline: "zoology", date: "2026-12-25", file: "bare-throated-bell-bird.html" },
    { no: 55, title: "To The Bear", author: "Jeri Lewis Edwards", discipline: "zoology", date: "2026-12-25", file: "to-the-bear.html" },
    { no: 56, title: "Black Witch Moth", author: "Jeri Lewis Edwards", discipline: "entomology", date: "2026-12-25", file: "black-witch-moth.html" },
    { no: 57, title: "The Black Bear", author: "Jeri Lewis Edwards", discipline: "zoology", date: "2026-12-25", file: "the-black-bear.html" },
    { no: 58, title: "The Brown Pelican", author: "Jeri Lewis Edwards", discipline: "marine", date: "2026-12-25", file: "the-brown-pelican.html" },
    { no: 59, title: "PRAISE", author: "Jeri Lewis Edwards", discipline: "zoology", date: "2026-12-25", file: "praise.html" },
    { no: 60, title: "Flatworms", author: "Peter Bloch Garcia", discipline: "biology", date: "2026-12-26", file: "flatworms.html" },
    { no: 61, title: "The Aquarium", author: "Peter Bloch Garcia", discipline: "marine", date: "2026-12-26", file: "the-aquarium.html" },
    { no: 62, title: "Marbles", author: "Peter Bloch Garcia", discipline: "biology", date: "2026-12-26", file: "marbles.html" },
    { no: 63, title: "Ode to a Black Widow", author: "Michael E. Santos", discipline: "zoology", date: "2026-12-27", file: "ode-to-a-black-widow.html" },
    { no: 64, title: "Watching A Fire", author: "Preston Ham", discipline: "psychology", date: "2026-12-27", file: "watching-a-fire.html" },
    { no: 65, title: "The Dandelion Principle", author: "Preston Ham", discipline: "mathematics", date: "2026-12-27", file: "the-dandelion-principle.html" },
    { no: 66, title: "Resiliency Index on the Behavior Assessment System for Children", author: "Preston Ham", discipline: "psychology", date: "2026-12-27", file: "resiliency-index-on-the-behavior-assessment-system-for-child.html" },
    { no: 67, title: "Autumn", author: "David Roger Normand", discipline: "ecology", date: "2026-12-27", file: "autumn.html" },
    { no: 68, title: "Mercury's Confession", author: "Hestia", discipline: "astronomy", date: "2026-12-27", file: "mercury-s-confession.html" },
    { no: 69, title: "Astra inclinant, sed non obligant", author: "Marty Goodwin", discipline: "astrology", date: "2026-12-27", file: "astra-inclinant-sed-non-obligant.html" },
    { no: 70, title: "Great Mother Silk of Everything", author: "Tytti Heikkinen", discipline: "zoology", date: "2026-12-27", file: "great-mother-silk-of-everything.html" },
    { no: 71, title: "That Morning in the Orchard", author: "Liron Greif", discipline: "uncatalogued", date: "2026-12-27", file: "that-morning-in-the-orchard.html" }
];
