/**
 * The background music: arrangements of classical melodies whose composers died long ago (public domain).
 * Notes are "name:beats" ("F#5:2"), chords "root[m]:beats" ("Bm:2"); a length stays until the next one is given,
 * "r" is a rest. The voices of a section are as long as its chords.
 */
export type VoiceName = 'strings' | 'flute' | 'cello';

export interface Section {
  chords: string;
  voices: { voice: VoiceName; notes: string; volume?: number }[];
  /** Semitones up for the whole section. */
  transpose?: number;
}

export interface Piece {
  bpm: number;
  /** The chords are held softly, or also broken into flowing notes this many beats long. */
  flow?: number;
  sections: Section[];
}

// ---- Johann Pachelbel, Canon in D ----
const CANON_CHORDS = 'D:2 A Bm F#m G D G A';
const CANON_LONG = 'F#5:2 E5 D5 C#5 B4 A4 B4 C#5';
const CANON_THIRDS = 'D5:2 C#5 B4 A4 G4 F#4 G4 E4';
const CANON_QUARTERS = 'D5:1 F#5 A5 G5 F#5 D5 F#5 E5 D5 B4 D5 A5 G5 B5 A5 G5';
const CANON_RUNS =
  'A5:1/2 F#5:1/4 G5 A5:1/2 F#5:1/4 G5 A5 A4 B4 C#5 D5 E5 F#5 G5 F#5:1/2 D5:1/4 E5 F#5:1/2 F#4:1/4 G4 A4 B4 A4 G4 A4 F#4 G4 A4 ' +
  'G4:1/2 B4:1/4 A4 G4:1/2 F#4:1/4 E4 F#4 E4 D4 E4 F#4 G4 A4 B4 G4:1/2 B4:1/4 A4 B4:1/2 C#5:1/4 D5 A4 B4 C#5 D5 E5 F#5 G5 A5';

export const CANON: Piece = {
  bpm: 54,
  sections: [
    { chords: CANON_CHORDS, voices: [{ voice: 'strings', notes: CANON_LONG }] },
    { chords: CANON_CHORDS, voices: [{ voice: 'strings', notes: CANON_LONG }, { voice: 'strings', notes: CANON_THIRDS, volume: 0.7 }] },
    { chords: CANON_CHORDS, voices: [{ voice: 'flute', notes: CANON_QUARTERS }, { voice: 'strings', notes: CANON_THIRDS, volume: 0.5 }] },
    { chords: CANON_CHORDS, voices: [{ voice: 'strings', notes: CANON_RUNS, volume: 0.8 }] },
    { chords: CANON_CHORDS, voices: [{ voice: 'flute', notes: CANON_QUARTERS, volume: 0.8 }, { voice: 'strings', notes: CANON_LONG, volume: 0.6 }] },
  ],
};

// ---- Edvard Grieg, Morning Mood ----
const MORNING = 'B5:1/3 G#5 F#5 E5 F#5 G#5 B5 G#5 F#5 E5 F#5:1/6 G#5 F#5 G#5 B5:1/3 G#5 B5 C#6 G#5 C#6 B5 G#5 F#5 E5:1';
const MORNING_LOW = 'B4:1/3 G#4 F#4 E4 F#4 G#4 B4 G#4 F#4 E4 F#4:1/6 G#4 F#4 G#4 B4:1/3 G#4 B4 C#5 G#4 C#5 B4 G#4 F#4 E4:1';
const MORNING_CHORDS = 'E:4 C#m:2 E';

export const MORNING_MOOD: Piece = {
  bpm: 52,
  sections: [
    { chords: MORNING_CHORDS, voices: [{ voice: 'flute', notes: MORNING }] },
    { chords: MORNING_CHORDS, voices: [{ voice: 'strings', notes: MORNING_LOW }] },
    { chords: MORNING_CHORDS, voices: [{ voice: 'flute', notes: MORNING_LOW }], transpose: 5 },
    { chords: MORNING_CHORDS, voices: [{ voice: 'strings', notes: MORNING_LOW }], transpose: 5 },
    { chords: MORNING_CHORDS, voices: [{ voice: 'flute', notes: MORNING, volume: 0.8 }, { voice: 'strings', notes: MORNING_LOW }] },
  ],
};

// ---- Johann Sebastian Bach, Jesu, Joy of Man's Desiring ----
const JOY_CHORDS = 'G:2 C:1 G:2 Em:1 C:1 G A D:3 G:2 C:1 G:2 Em:1 C:1 G D G:3';
const JOY =
  'r:1/3 G4 A4 B4 D5 C5 C5 E5 D5 D5 G5 F#5 G5 D5 B4 G4 A4 B4 C5 D5 E5 D5 C5 B4 A4 B4 G4 F#4 G4 A4 D4 F#4 A4 C5 B4 A4 ' +
  'B4 G4 A4 B4 D5 C5 C5 E5 D5 D5 G5 F#5 G5 D5 B4 G4 A4 B4 E5 D5 C5 B4 A4 G4 D4 G4 F#4 G4:3';

export const JESU_JOY: Piece = {
  bpm: 66,
  sections: [
    { chords: JOY_CHORDS, voices: [{ voice: 'flute', notes: JOY }] },
    { chords: JOY_CHORDS, voices: [{ voice: 'strings', notes: JOY }] },
  ],
};

// ---- Ludwig van Beethoven, Ode to Joy ----
const ODE_A = 'F#5:1 F#5 G5 A5 A5 G5 F#5 E5 D5 D5 E5 F#5 F#5:3/2 E5:1/2 E5:2 F#5:1 F#5 G5 A5 A5 G5 F#5 E5 D5 D5 E5 F#5 E5:3/2 D5:1/2 D5:2';
const ODE_A_CHORDS = 'D:4 A D:2 Bm D A D:4 A D:2 Bm A D';
const ODE_B =
  'E5:1 E5 F#5 D5 E5 F#5:1/2 G5 F#5:1 D5 E5 F#5:1/2 G5 F#5:1 E5 D5 E5 A4:2 F#5:1 F#5 G5 A5 A5 G5 F#5 E5 D5 D5 E5 F#5 E5:3/2 D5:1/2 D5:2';
const ODE_B_CHORDS = 'A:2 D A D A Bm Em A D:4 A D:2 Bm A D';

export const ODE_TO_JOY: Piece = {
  bpm: 112,
  flow: 1,
  sections: [
    { chords: ODE_A_CHORDS, voices: [{ voice: 'strings', notes: ODE_A }] },
    { chords: ODE_B_CHORDS, voices: [{ voice: 'strings', notes: ODE_B }] },
    { chords: ODE_B_CHORDS, voices: [{ voice: 'flute', notes: ODE_B }] },
  ],
};

// ---- Christian Petzold, Minuet in G (from the Notebook for Anna Magdalena Bach) ----
const MINUET_HALF = 'D5:1 G4:1/2 A4 B4 C5 D5:1 G4 G4 E5 C5:1/2 D5 E5 F#5 G5:1 G4 G4 C5 D5:1/2 C5 B4 A4 B4:1 C5:1/2 B4 A4 G4';
const MINUET_A = `${MINUET_HALF} F#4:1 G4:1/2 A4 B4 G4 A4:3 ${MINUET_HALF} A4:1 B4:1/2 A4 G4 F#4 G4:3`;
const MINUET_B =
  'B5:1 G5:1/2 A5 B5 G5 A5:1 D5:1/2 E5 F#5 D5 G5:1 E5:1/2 F#5 G5 D5 C#5:1 B4:1/2 C#5 A4:1 A4:1/2 B4 C#5 D5 E5 F#5 G5:1 F#5 E5 F#5 A4 C#5 D5:3 ' +
  'D5:1 G4:1/2 F#4 G4:1 E5 G4:1/2 F#4 G4:1 D5 C5 B4 A4:1/2 G4 F#4 G4 A4:1 D4:1/2 E4 F#4 G4 A4 B4 C5:1 B4 A4 B4:1/2 D5 G4:1 F#4 G4:3';

export const MINUET: Piece = {
  bpm: 118,
  flow: 1,
  sections: [
    { chords: 'G:3 G C G Am G D D G G C G Am G D G', voices: [{ voice: 'flute', notes: MINUET_A }] },
    { chords: 'G:3 D Em A A Em:2 A:1 D:1 A:2 D:3 G C G D D Am G:1 D:2 G:3', voices: [{ voice: 'strings', notes: MINUET_B }] },
  ],
};
