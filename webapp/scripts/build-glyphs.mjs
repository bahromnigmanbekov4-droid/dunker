// Builds webapp/src/art/glyphs.js from @iconify-json/game-icons.
// Every card value, event, category and emblem maps to its own illustration.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(fs.readFileSync(require.resolve("@iconify-json/game-icons/icons.json"), "utf8"));
const icons = data.icons;
const DW = data.width || 512;
const DH = data.height || 512;

export const CARD_ART = {
  profession: {
    "Shifokor": "doctor-face",
    "Hamshira": "nurse-female",
    "O'qituvchi": "teacher",
    "Dasturchi": "laptop",
    "Oshpaz": "chef-toque",
    "Baliqchi": "fishing",
    "Dehqon": "farmer",
    "Quruvchi": "trowel",
    "Haydovchi": "jeep",
    "Uchuvchi": "plane-pilot",
    "Kosmonavt": "astronaut-helmet",
    "Qutqaruvchi": "life-buoy",
    "O't o'chiruvchi": "flame",
    "Politsiyachi": "police-officer-head",
    "Advokat": "scales",
    "Jurnalist": "newspaper",
    "Rassom": "palette",
    "Musiqachi": "guitar",
    "Sportchi": "soccer-ball",
    "Ofitser": "rank-3",
    "Psixolog": "brain",
    "Veterinar": "paw",
    "Elektrchi": "electric",
    "Mexanik": "wrench",
    "Sartarosh": "scissors",
    "Sotuvchi": "shop",
    "Bog'bon": "watering-can",
    "Geolog": "rock",
    "Laborant": "test-tubes",
    "Notarius": "scroll-quill",
  },
  character: {
    "Jasur": "lion",
    "Qo'rqoq": "rabbit",
    "Xasis": "gold-stack",
    "Saxiy": "present",
    "Yolg'onchi": "liar",
    "Rostgo'y": "light-bulb",
    "Xotirjam": "meditation",
    "Tajovuzkor": "angry-eyes",
    "Kulgich": "cheerful",
    "Jiddiy": "nun-face",
    "Ikkiyuzlamachi": "two-shadows",
    "Mehnatkash": "muscle-up",
    "Yalqov": "sloth",
    "Bosiq": "monk-face",
    "Shubhali": "suspicious",
    "Ishonuvchan": "puppet",
    "Qaysar": "goat",
    "Epchil": "acrobatic",
    "Tartibli": "checklist",
    "Optimist": "sun",
    "Pessimist": "raining",
    "Sovuqqon": "snowflake-1",
    "Tez toshadigan": "enrage",
    "Kamtar": "lotus",
    "Hukmron": "crown",
    "Sergap": "conversation",
  },
  biology: {}, // generated from custom portraits below
  health: {
    "Sog'lom, shikoyati yo'q": "heart-plus",
    "Diabet": "sugar-cane",
    "Astma": "lungs",
    "Yuqori qon bosimi": "pulse",
    "Migren": "brain-freeze",
    "Uyquda yurish": "night-sleep",
    "Allergiya": "pollen-dust",
    "Ko'rish zaif": "spectacles",
    "Eshitish zaif": "human-ear",
    "Yurak kasali": "heart-organ",
    "Oshqozon yarasi": "stomach",
    "Artrit": "joint",
    "Uyqusizlik": "tired-eye",
    "Depressiya": "despair",
    "Epilepsiya": "lightning-arc",
    "Tish muammolari": "tooth",
    "Ortiqcha vazn": "weight-scale",
    "Kam vazn": "skeleton",
    "Oziq-ovqat allergiyasi": "peanut",
    "Vitamin yetishmovchiligi": "fruit-bowl",
    "Bosh aylanishi": "whirlwind",
    "Tez charchash": "battery-0",
  },
  phobia: {
    "Balandlikdan qo'rqish": "falling",
    "Yopiq joy": "cage",
    "Qorong'ilik": "moon-bats",
    "O'rgimchaklar": "spider-alt",
    "Ilonlar": "snake",
    "Suv": "water-drop",
    "Olomon": "meeple-group",
    "Uchish": "airplane",
    "Qon": "blood",
    "Ignalar": "syringe",
    "Mikroblar": "virus",
    "Momaqaldiroq": "cloudy-fork",
    "Bo'shliq": "hole",
    "Klaunlar": "clown",
    "Itlar": "hound",
    "Mushuklar": "cat",
    "Tiqilinch": "crush",
    "Baland ovoz": "megaphone",
    "Ko'zgu": "mirror-mirror",
    "Kema sayohati": "sailboat",
    "Qushlar": "raven",
    "Noma'lum ovozlar": "ghost",
  },
  facts: {
    "Prezidentni shaxsan taniydi": "king",
    "Uch marta radiatsiya o'chog'ida bo'lgan": "radioactive",
    "Sobiq maxfiy agent": "spy",
    "Yetti tilda gapiradi": "talk",
    "O'n yil o'rmonda yashagan": "forest",
    "Oltin medal sohibi": "medal",
    "Buzg'unchi (xaker)": "keyboard",
    "Bankrot millioner": "money-stack",
    "Kitob yozgan": "quill",
    "Ginnes rekordi bor": "trophy",
    "Bunker qurilishini biladi": "pencil-ruler",
    "Dori ishlab chiqargan": "round-bottom-flask",
    "Sirk artisti bo'lgan": "unicycle",
    "Avval bunkerda yashagan": "airtight-hatch",
    "Dunyo xaritasini yod biladi": "world",
    "Zilzila mutaxassisi": "groundbreaker",
    "Ikki aka-uka egizak": "doubled",
    "Yo'qolgan ekspeditsiyadan qaytgan": "compass",
    "Yadro fizikasi doktori": "atom",
    "Podkast boshlovisi": "microphone",
    "Birinchi yordam kursini o'tgan": "bandage-roll",
    "Qamoqxonada o'tirgan": "prisoner",
  },
  hobby: {
    "Baliq ovi": "boat-fishing",
    "Ovchilik": "deer-head",
    "Shaxmat": "chess-knight",
    "Kitob o'qish": "open-book",
    "Yugurish": "running-shoe",
    "Velosiped": "cycling",
    "Rasm chizish": "paint-brush",
    "Qo'shiq aytish": "old-microphone",
    "Raqs": "ballerina-shoes",
    "Basketbol": "basketball-ball",
    "Futbol": "soccer-kick",
    "Suzish": "pool-dive",
    "Tog'ga chiqish": "mountain-climbing",
    "Bog'dorchilik": "sprout",
    "Duradgorlik": "hand-saw",
    "Trikotaj": "yarn",
    "Video o'yinlar": "gamepad",
    "Sayohat": "suitcase",
    "Komikslar": "book-cover",
    "Musiqa tinglash": "headphones",
    "Yulduzlarni kuzatish": "telescope",
    "Karate": "high-kick",
    "Kamondan otish": "bow-arrow",
    "Stol o'yinlari": "rolling-dices",
  },
  baggage: {
    "Boltakesar": "bolt-cutter",
    "Birinchi yordam to'plami": "first-aid-kit",
    "Konservalar qutisi": "canned-fish",
    "Daftar va ruchka": "notebook",
    "Radio": "walkie-talkie",
    "Fonar": "flashlight",
    "Arqon": "rope-coil",
    "Dori qutisi": "medicines",
    "Yonilg'i kanistri": "jerrycan",
    "Elektr generatori": "power-generator",
    "Shishiriladigan qayiq": "raft",
    "Uxlash qoplamasi": "sleeping-bag",
    "Suv filtri": "funnel",
    "Quyosh paneli": "solar-power",
    "Signal raketasi": "distress-signal",
    "Asboblar to'plami": "toolbox",
    "Gugurt": "matchbox",
    "Choynak": "teapot",
    "Kofe": "coffee-cup",
    "Tish cho'tkasi": "toothbrush",
    "Yomg'ir kiyimi": "poncho",
    "Urug'lar to'plami": "plant-seed",
  },
};

export const EVENT_ART = {
  virus: "plague-doctor-profile",
  asteroid: "meteor-impact",
  flood: "flood",
  zombie: "shambling-zombie",
  nuclear: "nuclear-bomb",
  solar: "sunbeams",
  winter: "iceberg",
  heat: "thermometer-hot",
  ai: "robot-golem",
  volcano: "volcano",
  earthquake: "earth-crack",
  tsunami: "big-wave",
  drought: "cactus",
  locust: "flying-beetle",
  nanobots: "nano-bot",
  oxygen: "bubbles",
  magnetic: "magnet",
  gravity: "orbit",
  meteor: "burning-meteor",
  mutation: "dna2",
  famine: "empty-hourglass",
  blackout: "unplugged",
  storm: "tornado",
  chem: "biohazard",
};

export const CAT_ART = {
  profession: "briefcase",
  character: "theater",
  biology: "anatomy",
  health: "heart-beats",
  phobia: "terror",
  facts: "info",
  hobby: "puzzle",
  baggage: "backpack",
};

export const EMBLEM = "bunker";

// Custom hand-built portraits for the biology cards (gender + age band).
const PAPER = 'var(--art-paper,#f2e6cc)';
const SHOULDERS = '<path d="M112 512C112 406 178 350 256 350C334 350 400 406 400 512Z"/>';
const NECK = '<path d="M226 262h60v86h-60z"/>';
const BIO_GLYPHS = {
  "bio-m-young": `<circle cx="256" cy="196" r="92"/><path d="M162 196L184 92L214 140L244 74L270 134L302 82L330 148L350 196C346 122 312 82 256 82C200 82 166 122 162 196Z"/><circle cx="256" cy="214" r="72" fill="${PAPER}"/>${NECK}${SHOULDERS}`,
  "bio-m-mid": `<circle cx="256" cy="196" r="92"/><path d="M160 184C154 104 196 64 256 64C316 64 358 104 352 184C340 132 310 108 256 108C202 108 172 132 160 184Z"/><circle cx="256" cy="212" r="72" fill="${PAPER}"/><path d="M186 224C190 292 224 332 256 332C288 332 322 292 326 224C312 264 288 280 256 280C224 280 200 264 186 224Z"/>${NECK}${SHOULDERS}`,
  "bio-m-old": `<circle cx="256" cy="198" r="90"/><circle cx="172" cy="208" r="22"/><circle cx="340" cy="208" r="22"/><circle cx="256" cy="214" r="71" fill="${PAPER}"/><g fill="none" stroke="currentColor" stroke-width="9"><circle cx="226" cy="206" r="25" fill="${PAPER}"/><circle cx="286" cy="206" r="25" fill="${PAPER}"/><path d="M251 206h10"/></g><path d="M176 230C182 304 218 344 256 344C294 344 330 304 336 230C318 272 290 284 256 284C222 284 194 272 176 230Z"/>${NECK}${SHOULDERS}`,
  "bio-f-young": `<circle cx="256" cy="190" r="96"/><path d="M326 148C388 158 406 232 386 306C380 262 366 214 326 196Z"/><circle cx="256" cy="214" r="72" fill="${PAPER}"/><path d="M180 198C188 138 218 110 256 110C294 110 324 138 332 198C310 164 286 152 256 152C226 152 202 164 180 198Z"/>${NECK}${SHOULDERS}`,
  "bio-f-mid": `<ellipse cx="256" cy="206" rx="104" ry="116"/><circle cx="256" cy="224" r="70" fill="${PAPER}"/>${NECK}${SHOULDERS}`,
  "bio-f-old": `<circle cx="256" cy="66" r="40"/><circle cx="256" cy="196" r="94"/><circle cx="256" cy="216" r="70" fill="${PAPER}"/><g fill="none" stroke="currentColor" stroke-width="9"><circle cx="227" cy="208" r="24" fill="${PAPER}"/><circle cx="285" cy="208" r="24" fill="${PAPER}"/><path d="M251 208h10"/></g>${NECK}${SHOULDERS}`,
};

// Used by the client at runtime to pick a biology portrait.
const BIO_RULES = { bands: [30, 50], ids: { m: ["bio-m-young", "bio-m-mid", "bio-m-old"], f: ["bio-f-young", "bio-f-mid", "bio-f-old"] } };

// Collect every referenced game-icons name.
const used = new Set([EMBLEM, ...Object.values(CAT_ART), ...Object.values(EVENT_ART)]);
for (const cat of Object.keys(CARD_ART)) for (const name of Object.values(CARD_ART[cat])) used.add(name);

const missing = [...used].filter((n) => !icons[n]);
if (missing.length) {
  console.error("MISSING ICONS:", missing.join(", "));
  process.exit(1);
}

const glyphs = {};
for (const name of [...used].sort()) {
  const ic = icons[name];
  glyphs[name] = {
    w: ic.width || DW,
    h: ic.height || DH,
    b: ic.body,
    ...(ic.left || ic.top ? { l: ic.left || 0, t: ic.top || 0 } : {}),
    ...(ic.hFlip ? { hf: 1 } : {}),
    ...(ic.vFlip ? { vf: 1 } : {}),
    ...(ic.rotate ? { r: ic.rotate } : {}),
  };
}
for (const [id, body] of Object.entries(BIO_GLYPHS)) glyphs[id] = { w: 512, h: 512, b: body };

const out = `// AUTO-GENERATED by scripts/build-glyphs.mjs — do not edit by hand.
// Artwork glyphs come from game-icons.net (CC BY 3.0, https://game-icons.net).
export const GLYPHS = ${JSON.stringify(glyphs)};

export const CARD_ART = ${JSON.stringify(CARD_ART)};

export const EVENT_ART = ${JSON.stringify(EVENT_ART)};

export const CAT_ART = ${JSON.stringify(CAT_ART)};

export const EMBLEM = ${JSON.stringify(EMBLEM)};

export const BIO_RULES = ${JSON.stringify(BIO_RULES)};
`;

const dest = path.join(__dirname, "..", "src", "art", "glyphs.js");
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, out);
console.log(`glyphs: ${Object.keys(glyphs).length} icons -> ${dest} (${(out.length / 1024).toFixed(0)} KB)`);
