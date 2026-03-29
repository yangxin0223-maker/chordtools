const SHARP_NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export const CHORD_PATTERNS = [
  { id: "maj7", symbol: "maj7", required: [0, 4, 7, 11], priority: 126 },
  { id: "7", symbol: "7", required: [0, 4, 7, 10], priority: 123 },
  { id: "m7", symbol: "m7", required: [0, 3, 7, 10], priority: 121 },
  { id: "m7b5", symbol: "m7b5", required: [0, 3, 6, 10], priority: 120 },
  { id: "dim7", symbol: "dim7", required: [0, 3, 6, 9], priority: 118 },
  { id: "9", symbol: "9", required: [0, 2, 4, 7, 10], priority: 116 },
  { id: "11", symbol: "11", required: [0, 2, 4, 5, 7, 10], priority: 114 },
  { id: "13", symbol: "13", required: [0, 2, 4, 5, 7, 9, 10], priority: 112 },
  { id: "aug", symbol: "aug", required: [0, 4, 8], priority: 108 },
  { id: "dim", symbol: "dim", required: [0, 3, 6], priority: 106 },
  { id: "min", symbol: "m", required: [0, 3, 7], priority: 104 },
  { id: "maj", symbol: "", required: [0, 4, 7], priority: 102 },
];

function normalizePitchClass(value) {
  return ((value % 12) + 12) % 12;
}

function uniqueSorted(values) {
  return [...new Set(values)].sort((a, b) => a - b);
}

function arraysEqual(a, b) {
  if (a.length !== b.length) {
    return false;
  }

  return a.every((value, index) => value === b[index]);
}

export function pitchClassToName(pitchClass) {
  return SHARP_NOTES[normalizePitchClass(pitchClass)];
}

export function midiToNoteName(midi) {
  const pitchClass = normalizePitchClass(midi);
  const octave = Math.floor(midi / 12) - 1;
  return `${pitchClassToName(pitchClass)}${octave}`;
}

export function compactNoteSet(midis) {
  return uniqueSorted(midis.map((midi) => normalizePitchClass(midi))).map(pitchClassToName);
}

function buildCandidate(pattern, rootPc, bassPc, intervals) {
  if (!arraysEqual(intervals, pattern.required)) {
    return null;
  }

  const rootName = pitchClassToName(rootPc);
  const bassName = pitchClassToName(bassPc);
  const slash = bassPc === rootPc ? "" : `/${bassName}`;
  const inversionPenalty = bassPc === rootPc ? 6 : 0;
  const complexityBoost = pattern.required.length * 1.5;
  const score = pattern.priority + inversionPenalty + complexityBoost;

  return {
    id: `${rootName}${pattern.symbol}${slash}`,
    rootPc,
    bassPc,
    symbol: pattern.symbol,
    slash,
    score,
    patternId: pattern.id,
    displayName: `${rootName}${pattern.symbol}${slash}`,
    normalizedName: `${rootName}${pattern.symbol}`,
    notes: intervals.map((interval) => pitchClassToName(rootPc + interval)),
  };
}

export function analyzeChord(selectedMidis) {
  const orderedMidis = [...selectedMidis].sort((a, b) => a - b);
  if (orderedMidis.length === 0) {
    return {
      chord: null,
      alternatives: [],
      selectedNoteNames: [],
      pitchClassNames: [],
      bassName: null,
    };
  }

  const pitchClasses = uniqueSorted(orderedMidis.map((midi) => normalizePitchClass(midi)));
  const bassPc = normalizePitchClass(orderedMidis[0]);
  const candidates = [];

  for (const rootPc of pitchClasses) {
    const intervals = pitchClasses
      .map((pitchClass) => normalizePitchClass(pitchClass - rootPc))
      .sort((a, b) => a - b);

    for (const pattern of CHORD_PATTERNS) {
      const candidate = buildCandidate(pattern, rootPc, bassPc, intervals);
      if (candidate) {
        candidates.push(candidate);
      }
    }
  }

  candidates.sort((left, right) => right.score - left.score);

  const top = candidates[0] ?? null;
  const alternatives = candidates
    .slice(1)
    .filter((candidate) => candidate.normalizedName !== top?.normalizedName)
    .slice(0, 3);

  return {
    chord: top,
    alternatives,
    selectedNoteNames: orderedMidis.map(midiToNoteName),
    pitchClassNames: pitchClasses.map(pitchClassToName),
    bassName: pitchClassToName(bassPc),
  };
}

export function buildRandomChordSelection() {
  const availablePatterns = CHORD_PATTERNS.filter((pattern) => pattern.required.length <= 5);
  const pattern = availablePatterns[Math.floor(Math.random() * availablePatterns.length)];
  const rootPc = Math.floor(Math.random() * 12);
  const baseMidi = 48 + rootPc;
  const notes = pattern.required.map((interval, index) => {
    const octaveLift = index >= 2 ? 12 : 0;
    return baseMidi + interval + octaveLift;
  });

  const inversionCount = Math.floor(Math.random() * Math.min(notes.length, 3));
  for (let index = 0; index < inversionCount; index += 1) {
    notes[index] += 12;
  }

  return notes.sort((a, b) => a - b);
}

export function createKeyboardRange() {
  const startMidi = 48;
  const endMidi = 72;
  const keys = [];
  let whiteIndex = 0;
  const whitePitchClasses = new Set([0, 2, 4, 5, 7, 9, 11]);

  for (let midi = startMidi; midi <= endMidi; midi += 1) {
    const pitchClass = normalizePitchClass(midi);
    const isWhite = whitePitchClasses.has(pitchClass);

    if (isWhite) {
      keys.push({
        midi,
        noteName: midiToNoteName(midi),
        shortName: pitchClassToName(pitchClass),
        isWhite: true,
        whiteIndex,
      });
      whiteIndex += 1;
      continue;
    }

    keys.push({
      midi,
      noteName: midiToNoteName(midi),
      shortName: pitchClassToName(pitchClass),
      isWhite: false,
      leftSlot: whiteIndex,
    });
  }

  return keys;
}
