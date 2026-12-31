/**
 * The background music: the game's own melodies, written in the manner of classical music.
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

// ---- Menus: slow and dreamy ----
const DEW_A = 'B4:2 D5:1 B4 G4:3 A4:1 C5:2 E5:1 C5 A4:4 B4:2 D5:1 G5 E5:3 D5:1 C5 E5 A4 F#4 G4:4';
const DEW_A_CHORDS = 'G:4 Em C D G Em Am:2 D G:4';
const DEW_A_LOW = 'D4:4 B3 E4 F#4 G4 G4 E4:2 C4 B3:4';
const DEW_B = 'G5:3/2 F#5:1/2 E5:2 F#5:3/2 E5:1/2 D5:2 E5:3/2 D5:1/2 C5:2 B4:3 D5:1 C5 E5 A5:2 G5:3 E5:1 E5:2 D5:1 F#5 D5:4';
const DEW_B_CHORDS = 'Em:4 Bm C G Am Em C:2 D D:4';

export const MORNING_DEW: Piece = {
  bpm: 62,
  sections: [
    { chords: DEW_A_CHORDS, voices: [{ voice: 'strings', notes: DEW_A }] },
    { chords: DEW_A_CHORDS, voices: [{ voice: 'flute', notes: DEW_A }, { voice: 'strings', notes: DEW_A_LOW, volume: 0.6 }] },
    { chords: DEW_B_CHORDS, voices: [{ voice: 'strings', notes: DEW_B }] },
    { chords: DEW_A_CHORDS, voices: [{ voice: 'flute', notes: DEW_A, volume: 0.8 }, { voice: 'strings', notes: DEW_A_LOW, volume: 0.7 }] },
  ],
};

// ---- Versus: bright and brisk ----
const CHASE_A =
  'A4:1 D5:3/2 E5:1/2 F#5:1 G5 B5:1/2 G5 F#5:1 D5 E5 G5:1/2 E5 C#5:1 E5 D5:3 A4:1 ' +
  'F#5:3/2 E5:1/2 D5:1 F#5 B5:3/2 A5:1/2 F#5:1 D5 G5 E5 C#5 E5 D5:4';
const CHASE_A_CHORDS = 'D:4 G:2 D Em A D:4 D Bm Em:2 A D:4';
const CHASE_B =
  'B4:1 D5:1/2 F#5 B5:2 A5:1 F#5:1/2 A5 C#5:2 B4:1 D5:1/2 G5 B5:2 A5:3/2 F#5:1/2 D5:2 ' +
  'E5:1/2 F#5 G5:1 E5 B4 D5:1/2 E5 F#5:1 D5 B4 B4 D5 C#5 E5 A5:3 G5:1';
const CHASE_B_CHORDS = 'Bm:4 F#m G D Em Bm G:2 A A:4';

export const GARDEN_CHASE: Piece = {
  bpm: 128,
  flow: 1,
  sections: [
    { chords: CHASE_A_CHORDS, voices: [{ voice: 'strings', notes: CHASE_A }] },
    { chords: CHASE_B_CHORDS, voices: [{ voice: 'flute', notes: CHASE_B }] },
    { chords: CHASE_A_CHORDS, voices: [{ voice: 'strings', notes: CHASE_A }, { voice: 'flute', notes: CHASE_A, volume: 0.4 }] },
  ],
};

const WALTZ_A = 'E5:2 G5:1 C5:1/2 D5 E5:1 C5 A5:2 F5:1 D5:3 G5:2 E5:1 C5:1/2 D5 E5:1 A4 D5 B4 D5 C5:3';
const WALTZ_A_CHORDS = 'C:3 C F G Em Am G C';
const WALTZ_B = 'A5:1 G5:1/2 F5 E5:1 B4 E5 G5 F5 E5:1/2 D5 C5:1 E5:3 A4:1 C5 F5 G5 E5 C5 D5:1/2 E5 D5:1 B4 G4 B4 D5';
const WALTZ_B_CHORDS = 'Am:3 Em F C F C G G';

export const RACCOON_WALTZ: Piece = {
  bpm: 138,
  flow: 1,
  sections: [
    { chords: WALTZ_A_CHORDS, voices: [{ voice: 'flute', notes: WALTZ_A }] },
    { chords: WALTZ_A_CHORDS, voices: [{ voice: 'strings', notes: WALTZ_A }] },
    { chords: WALTZ_B_CHORDS, voices: [{ voice: 'flute', notes: WALTZ_B }] },
    { chords: WALTZ_A_CHORDS, voices: [{ voice: 'strings', notes: WALTZ_A }, { voice: 'flute', notes: WALTZ_A, volume: 0.4 }] },
  ],
};

// ---- Co-op: warm and unhurried ----
const HOME_A =
  'F#4:1 A4 D5:2 D5:1/2 C#5 B4:1 F#5:2 G5:3/2 F#5:1/2 D5:1 B4 C#5:3 E5:1 ' +
  'F#5:3/2 E5:1/2 D5:1 A4 B4:1/2 C#5 D5:1 F#5:2 G5:1 D5 E5 C#5 D5:4';
const HOME_A_CHORDS = 'D:4 Bm G A D Bm G:2 A D:4';
const HOME_B =
  'B4:1 D5 G5:2 F#5:1/2 E5 D5:1 A4:2 G4:1 B4 E5:2 E5:1/2 D5 C#5:1 A4:2 ' +
  'B4:1/2 C#5 D5:1 G5:2 F#5:1 C#5 A4:2 B4:1 E5 C#5 E5 D5:4';
const HOME_B_CHORDS = 'G:4 D Em A G F#m Em:2 A D:4';

export const HOME_TOGETHER: Piece = {
  bpm: 80,
  sections: [
    { chords: HOME_A_CHORDS, voices: [{ voice: 'flute', notes: HOME_A }] },
    { chords: HOME_B_CHORDS, voices: [{ voice: 'strings', notes: HOME_B }] },
    { chords: HOME_A_CHORDS, voices: [{ voice: 'strings', notes: HOME_A }] },
  ],
};

const SHEETS_A =
  'D5:2 B4:1 A4 B4:1/2 A4 F#4:1 G4 B4 E5 E5:2 C5:1 B4 D5 G5 G5 F#5:1/2 E5 B4:1 D5:1/2 C5 A4:1 F#4 A4:3 ' +
  'D5:2 B4:1 A4 B4:1/2 A4 F#4:1 G4 B4 E5 E5:2 C5:1 C5 E5:1/2 D5 C5:1 A4 C5 F#4 G4:6';
const SHEETS_A_CHORDS = 'G:3 D Em C G Em D D G D Em C Am D G:6';
const SHEETS_B = 'G5:2 E5:1 D5:2 B4:1 C5 B4:1/2 C5 E5:1 B4:3 E5:1 G5 C5 B4 D5 G4 A4:1/2 B4 C5:1 A4 G4:3';
const SHEETS_B_CHORDS = 'C:3 G Am Em C G D G';

export const SHEETS_IN_THE_BREEZE: Piece = {
  bpm: 100,
  sections: [
    { chords: SHEETS_A_CHORDS, voices: [{ voice: 'strings', notes: SHEETS_A }] },
    { chords: SHEETS_B_CHORDS, voices: [{ voice: 'flute', notes: SHEETS_B }] },
    { chords: SHEETS_B_CHORDS, voices: [{ voice: 'strings', notes: SHEETS_B }] },
  ],
};
