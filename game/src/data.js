// ROOTWRIGHT word bank: 30 words, 24 roots, every word an exact
// concatenation of its roots (no leftover letters, no silent suffixes).
export const ROOTS = {
  HYDRO: 'water', PHOBIA: 'fear', PHOTO: 'light', TELE: 'far away',
  SCOPE: 'see · look', MICRO: 'small', BIO: 'life',
  PHONE: 'sound', MEGA: 'big', HOMO: 'same', GEO: 'earth',
  GRAPH: 'write', AUTO: 'self', LOGY: 'study of', CHRONO: 'time',
  METER: 'measure', AUDIO: 'hear', PHILE: 'love', BIBLIO: 'book',
  SYN: 'together', ONYM: 'name', ANTI: 'against', BODY: 'body', PSEUDO: 'false',
};

// Each word: its roots in order, and the definition the BUILD round shows.
export const WORDS = [
  { word: 'HYDROPHOBIA', roots: ['HYDRO', 'PHOBIA'], def: 'fear of water' },
  { word: 'PHOTOPHOBIA', roots: ['PHOTO', 'PHOBIA'], def: 'fear of light' },
  { word: 'TELESCOPE', roots: ['TELE', 'SCOPE'], def: 'a tube for seeing things far away' },
  { word: 'MICROSCOPE', roots: ['MICRO', 'SCOPE'], def: 'a tool for seeing tiny things' },
  { word: 'PSEUDOSCOPE', roots: ['PSEUDO', 'SCOPE'], def: 'an instrument that shows a false, inside-out view' },
  { word: 'BIOSCOPE', roots: ['BIO', 'SCOPE'], def: 'an old word for a cinema — a life-viewer' },
  { word: 'TELEPHONE', roots: ['TELE', 'PHONE'], def: 'a device that carries sound over a distance' },
  { word: 'MEGAPHONE', roots: ['MEGA', 'PHONE'], def: 'a cone that makes your voice big and loud' },
  { word: 'HOMOPHONE', roots: ['HOMO', 'PHONE'], def: 'a word that sounds the same as another' },
  { word: 'MICROPHONE', roots: ['MICRO', 'PHONE'], def: 'a device that picks up small, quiet sounds' },
  { word: 'HYDROPHONE', roots: ['HYDRO', 'PHONE'], def: 'a listener that hears sounds under water' },
  { word: 'GEOPHONE', roots: ['GEO', 'PHONE'], def: 'a sensor that listens to the earth shaking' },
  { word: 'PHOTOGRAPH', roots: ['PHOTO', 'GRAPH'], def: 'a picture written by light' },
  { word: 'TELEGRAPH', roots: ['TELE', 'GRAPH'], def: 'a machine that writes messages from far away' },
  { word: 'AUTOGRAPH', roots: ['AUTO', 'GRAPH'], def: 'writing in your own hand — a signature' },
  { word: 'HOMOGRAPH', roots: ['HOMO', 'GRAPH'], def: 'a word written the same as another word' },
  { word: 'MICROGRAPH', roots: ['MICRO', 'GRAPH'], def: 'a tiny drawing or photograph' },
  { word: 'GEOLOGY', roots: ['GEO', 'LOGY'], def: 'the study of the earth' },
  { word: 'BIOLOGY', roots: ['BIO', 'LOGY'], def: 'the study of living things' },
  { word: 'HYDROLOGY', roots: ['HYDRO', 'LOGY'], def: 'the study of water' },
  { word: 'CHRONOLOGY', roots: ['CHRONO', 'LOGY'], def: 'the study of time and its order' },
  { word: 'TELEMETER', roots: ['TELE', 'METER'], def: 'a tool that measures things from far away' },
  { word: 'CHRONOMETER', roots: ['CHRONO', 'METER'], def: 'a tool that measures time precisely' },
  { word: 'AUDIOPHILE', roots: ['AUDIO', 'PHILE'], def: 'a person who loves sound' },
  { word: 'BIBLIOPHILE', roots: ['BIBLIO', 'PHILE'], def: 'a person who loves books' },
  { word: 'SYNONYM', roots: ['SYN', 'ONYM'], def: 'a word with the same meaning as another' },
  { word: 'ANTIBODY', roots: ['ANTI', 'BODY'], def: 'a defender in the blood that fights invaders' },
  { word: 'PHOTOPHONE', roots: ['PHOTO', 'PHONE'], def: 'an early device that sent sound on a beam of light' },
  { word: 'CHRONOGRAPH', roots: ['CHRONO', 'GRAPH'], def: 'an instrument that records time' },
  { word: 'TELEPHOTO', roots: ['TELE', 'PHOTO'], def: 'a lens that brings far things close' },
];

// Sanity: every word must equal its roots joined, every root must have a meaning.
export function checkBank() {
  const bad = WORDS.filter((w) => w.roots.join('') !== w.word || w.roots.some((r) => !(r in ROOTS)));
  const used = new Set(WORDS.flatMap((w) => w.roots));
  return { words: WORDS.length, roots: used.size, bad: bad.map((w) => w.word) };
}

export function shuffle(arr, rand) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Seeded RNG (mulberry32) so ?shot= renders are deterministic.
export function rngFromSeed(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
