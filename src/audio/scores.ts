/**
 * The background music: the game's own melodies, written in the manner of classical music.
 * Notes are "name:beats" ("F#5:2"), chords "root[m]:beats" ("Bm:2"); a length stays until the next one is given,
 * "r" is a rest. The voices of a section are as long as its chords.
 */
export type VoiceName = 'strings' | 'flute' | 'drop';

export interface Section {
  /** The harmony under the voices; without it they sound alone. */
  chords?: string;
  voices: { voice: VoiceName; notes: string; volume?: number }[];
}

export interface Piece {
  bpm: number;
  /** The chords are held softly, or also broken into flowing notes. */
  flow?: {
    step: number; // beats of one note
    pattern: number[]; // which chord notes, from the lowest up (3: the lowest an octave higher)
    volume?: number;
    gust?: number; // swells and fades like gusts of wind, one every so many beats
  };
  /** Beats between two bass notes (otherwise one for each chord). */
  bass?: number;
  sections: Section[];
}

// ---- Menus: a light rain, single drops ringing out with silence between them ----
// (here a length is the time until the next drop)
const DROPS_A = 'D5:4 A4:4 F#5:1 E5:4 B4:5 A4:4 D5:1 F#5:4 A5:5 E5:4 B4:4 D5:5';
const DROPS_B = 'G4:4 B4:4 D5:1 E5:5 A4:4 F#4:4 A4:1 D5:4 E5:5 B4:4 A4:4 D4:6';

export const LIGHT_RAIN: Piece = {
  bpm: 60,
  sections: [{ voices: [{ voice: 'drop', notes: DROPS_A }] }, { voices: [{ voice: 'drop', notes: DROPS_B }] }],
};

// ---- Versus: a snowstorm, strings whirling in gusts under a tune that keeps its calm ----
const STORM_A =
  'E5:1/2 F#5 G5 A5 B5:2 G5:1/2 F#5 E5 F#5 G5:1 E5 C6:1/2 B5 A5 G5 E5:2 F#5:1/2 E5 D#5 E5 F#5:2 ' +
  'B5:1 G5:1/2 A5 B5:1 E5 C6:1/2 B5 G5 A5 E5:2 A5:1/2 G5 E5 C5 D#5 E5 F#5 D#5 E5:4';
const STORM_A_CHORDS = 'Em:4 Em Am B Em C Am:2 B Em:4';
const STORM_B = 'D6:3 B5:1 A5:3 F#5:1 G5:2 B5 F#5:3 D5:1 E5:2 G5 B5:3 G5:1 A5 C6 E5 A5 B5:1/2 A5 F#5 D#5 B4:2';
const STORM_B_CHORDS = 'G:4 D Em Bm C G Am B';

export const SNOWSTORM: Piece = {
  bpm: 152,
  flow: { step: 1 / 2, pattern: [0, 2, 3, 4, 5, 4, 3, 2], volume: 1.15, gust: 8 },
  bass: 1,
  sections: [
    { chords: STORM_A_CHORDS, voices: [{ voice: 'strings', notes: STORM_A }] },
    { chords: STORM_B_CHORDS, voices: [{ voice: 'flute', notes: STORM_B, volume: 0.8 }] },
    { chords: STORM_A_CHORDS, voices: [{ voice: 'strings', notes: STORM_A }] },
    { chords: STORM_B_CHORDS, voices: [{ voice: 'strings', notes: STORM_B, volume: 0.9 }] },
  ],
};

const SLEIGH_A =
  'A4:1/2 B4 C5 D5 E5:1 C5 F5:1/2 E5 C5 D5 A4:2 D5:1/2 E5 F5 G5 A5:1 F5 E5:1/2 D5 B4 D5 G#4:2 ' +
  'C5:1/2 D5 E5 G5 A5:2 C6:1 A5:1/2 G5 F5:1 C5 D5:1/2 F5 A5 F5 E5 D5 B4 G#4 A4:4';
const SLEIGH_A_CHORDS = 'Am:4 F Dm E Am F Dm:2 E Am:4';
const SLEIGH_B = 'G5:3 E5:1 D5:3 B4:1 C5:2 E5 B4:3 E5:1 A5:2 F5 G5:3 C5:1 F5 A5 D5 F5 E5:1/2 D5 B4 G#4 E4:2';
const SLEIGH_B_CHORDS = 'C:4 G Am Em F C Dm E';

export const SLEIGH_RACE: Piece = {
  bpm: 148,
  flow: { step: 1 / 2, pattern: [0, 1, 2, 3, 4, 3, 2, 1], volume: 1.15, gust: 8 },
  bass: 1,
  sections: [
    { chords: SLEIGH_A_CHORDS, voices: [{ voice: 'strings', notes: SLEIGH_A }] },
    { chords: SLEIGH_B_CHORDS, voices: [{ voice: 'flute', notes: SLEIGH_B, volume: 0.8 }] },
    { chords: SLEIGH_A_CHORDS, voices: [{ voice: 'strings', notes: SLEIGH_A }, { voice: 'flute', notes: SLEIGH_A, volume: 0.35 }] },
  ],
};

// ---- Co-op: a summer day, everybody in a good mood ----
const SUMMER_A =
  'F#5:1 A5:1/2 F#5 D5:1 F#5 E5:3/2 C#5:1/2 A4:2 D5:1 F#5:1/2 D5 B4:1 D5 B4:3/2 D5:1/2 G5:2 ' +
  'A5:1 F#5:1/2 A5 D6:1 A5 B5:3/2 A5:1/2 G5:1 D5 E5 A5:1/2 E5 C#5:1 E5 D5:4';
const SUMMER_A_CHORDS = 'D:4 A Bm G D G A D';
const SUMMER_B =
  'G5:1/2 A5 B5:1 G5 D5 F#5:1/2 G5 A5:1 F#5:2 B5:1 G5:1/2 B5 D6:2 A5:3/2 F#5:1/2 D5:2 ' +
  'E5:1/2 F#5 G5:1 B5 G5 F#5 D5 B4:2 C#5:1 E5 A5 G5 E5:3 A4:1';
const SUMMER_B_CHORDS = 'G:4 D G D Em Bm A A';

export const SUMMER_DAY: Piece = {
  bpm: 108,
  flow: { step: 1, pattern: [0, 2, 1, 2] },
  bass: 2,
  sections: [
    { chords: SUMMER_A_CHORDS, voices: [{ voice: 'flute', notes: SUMMER_A }] },
    { chords: SUMMER_B_CHORDS, voices: [{ voice: 'strings', notes: SUMMER_B }] },
    { chords: SUMMER_A_CHORDS, voices: [{ voice: 'flute', notes: SUMMER_A }, { voice: 'strings', notes: SUMMER_A, volume: 0.45 }] },
  ],
};

const PICNIC_A = 'B4:1 D5 G5 E5:2 C5:1 D5 B4:1/2 C5 D5:1 A4:3 G4:1 B4 E5 G5 E5 C5 A4:1/2 B4 C5:1 F#4 G4:3';
const PICNIC_A_CHORDS = 'G:3 C G D Em C D G';
const PICNIC_B = 'E5:1 G5 E5 D5:2 G5:1 E5 C5 A4 B4:3 C5:1 E5 G5 B5:2 G5:1 A5:1/2 G5 F#5:1 D5 A4:3';
const PICNIC_B_CHORDS = 'C:3 G Am Em C G D D';

export const PICNIC_WALTZ: Piece = {
  bpm: 126,
  flow: { step: 1, pattern: [0, 2, 1] },
  sections: [
    { chords: PICNIC_A_CHORDS, voices: [{ voice: 'strings', notes: PICNIC_A }] },
    { chords: PICNIC_A_CHORDS, voices: [{ voice: 'flute', notes: PICNIC_A }] },
    { chords: PICNIC_B_CHORDS, voices: [{ voice: 'strings', notes: PICNIC_B }] },
    { chords: PICNIC_A_CHORDS, voices: [{ voice: 'flute', notes: PICNIC_A }, { voice: 'strings', notes: PICNIC_A, volume: 0.45 }] },
  ],
};
