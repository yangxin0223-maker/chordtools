(function () {
  const SHARP_NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const CHORD_PATTERNS = [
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
  const PHYSICAL_KEY_MAP = {
    a: 48,
    w: 49,
    s: 50,
    e: 51,
    d: 52,
    f: 53,
    t: 54,
    g: 55,
    y: 56,
    h: 57,
    u: 58,
    j: 59,
    k: 60,
    o: 61,
    l: 62,
    p: 63,
    ";": 64,
    "'": 65,
  };

  const root = document.getElementById("root");
  const state = {
    selectedMidis: [48, 52, 55, 59],
  };
  let audioContext = null;

  function normalizePitchClass(value) {
    return ((value % 12) + 12) % 12;
  }

  function uniqueSorted(values) {
    return Array.from(new Set(values)).sort(function (a, b) {
      return a - b;
    });
  }

  function arraysEqual(a, b) {
    if (a.length !== b.length) {
      return false;
    }

    for (let index = 0; index < a.length; index += 1) {
      if (a[index] !== b[index]) {
        return false;
      }
    }

    return true;
  }

  function pitchClassToName(pitchClass) {
    return SHARP_NOTES[normalizePitchClass(pitchClass)];
  }

  function midiToNoteName(midi) {
    const pitchClass = normalizePitchClass(midi);
    const octave = Math.floor(midi / 12) - 1;
    return pitchClassToName(pitchClass) + octave;
  }

  function midiToFrequency(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function ensureAudioContext() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      return null;
    }

    if (!audioContext) {
      audioContext = new AudioContextClass();
    }

    if (audioContext.state === "suspended") {
      audioContext.resume();
    }

    return audioContext;
  }

  function triggerNote(midi, duration, velocity, delaySeconds) {
    const context = ensureAudioContext();
    if (!context) {
      return;
    }

    const startAt = Math.max(context.currentTime + (delaySeconds || 0), context.currentTime);
    const stopAt = startAt + duration;
    const frequency = midiToFrequency(midi);
    const voiceGain = context.createGain();
    const filter = context.createBiquadFilter();
    const partials = [
      { type: "triangle", ratio: 1, gain: 0.82 },
      { type: "sine", ratio: 2, gain: 0.22 },
      { type: "sine", ratio: 3, gain: 0.12 },
      { type: "sine", ratio: 4, gain: 0.08 },
    ];

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(3600, startAt);
    filter.Q.setValueAtTime(0.9, startAt);

    voiceGain.gain.setValueAtTime(0.0001, startAt);
    voiceGain.gain.linearRampToValueAtTime(velocity, startAt + 0.01);
    voiceGain.gain.exponentialRampToValueAtTime(Math.max(velocity * 0.4, 0.0001), startAt + 0.18);
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, stopAt);

    filter.connect(voiceGain);
    voiceGain.connect(context.destination);

    partials.forEach(function (partial) {
      const oscillator = context.createOscillator();
      const partialGain = context.createGain();

      oscillator.type = partial.type;
      oscillator.frequency.setValueAtTime(frequency * partial.ratio, startAt);
      partialGain.gain.setValueAtTime(partial.gain, startAt);

      oscillator.connect(partialGain);
      partialGain.connect(filter);
      oscillator.start(startAt);
      oscillator.stop(stopAt + 0.05);
    });
  }

  function previewSingleNote(midi) {
    triggerNote(midi, 1.1, 0.18, 0);
  }

  function previewChord(midis) {
    if (!midis || midis.length === 0) {
      return;
    }

    const velocity = Math.min(0.18, 0.34 / Math.sqrt(midis.length));
    midis.forEach(function (midi, index) {
      triggerNote(midi, 1.6, velocity, index * 0.01);
    });
  }

  function hasInterval(intervals, value) {
    return intervals.indexOf(value) !== -1;
  }

  function removeValue(list, value) {
    return list.filter(function (item) {
      return item !== value;
    });
  }

  function intervalToTag(interval) {
    const tags = {
      1: "b9",
      2: "9",
      3: "#9",
      4: "3",
      5: "11",
      6: "b5",
      7: "5",
      8: "#5",
      9: "13",
      10: "b7",
      11: "7",
    };
    return tags[interval] || String(interval);
  }

  function buildFlexibleCandidate(rootPc, bassPc, intervals) {
    const rootName = pitchClassToName(rootPc);
    const bassName = pitchClassToName(bassPc);
    let working = intervals.slice();
    let symbol = "";
    let score = 40;
    let hasThird = false;
    let hasFifth = false;

    const hasMin3 = hasInterval(working, 3);
    const hasMaj3 = hasInterval(working, 4);
    const hasPerf5 = hasInterval(working, 7);
    const hasDim5 = hasInterval(working, 6);
    const hasAug5 = hasInterval(working, 8);
    const hasSus2 = hasInterval(working, 2);
    const hasSus4 = hasInterval(working, 5);

    if (hasMaj3 && hasAug5) {
      symbol = "aug";
      working = removeValue(removeValue(working, 4), 8);
      hasThird = true;
      hasFifth = true;
      score += 32;
    } else if (hasMin3 && hasDim5) {
      symbol = "dim";
      working = removeValue(removeValue(working, 3), 6);
      hasThird = true;
      hasFifth = true;
      score += 32;
    } else if (hasMaj3 && hasPerf5) {
      symbol = "";
      working = removeValue(removeValue(working, 4), 7);
      hasThird = true;
      hasFifth = true;
      score += 34;
    } else if (hasMin3 && hasPerf5) {
      symbol = "m";
      working = removeValue(removeValue(working, 3), 7);
      hasThird = true;
      hasFifth = true;
      score += 34;
    } else if (!hasMaj3 && !hasMin3 && hasSus4 && hasPerf5) {
      symbol = "sus4";
      working = removeValue(removeValue(working, 5), 7);
      hasFifth = true;
      score += 27;
    } else if (!hasMaj3 && !hasMin3 && hasSus2 && hasPerf5) {
      symbol = "sus2";
      working = removeValue(removeValue(working, 2), 7);
      hasFifth = true;
      score += 26;
    } else if (hasMaj3) {
      symbol = hasDim5 ? "(b5)" : hasAug5 ? "(#5)" : "";
      working = removeValue(working, 4);
      if (hasDim5) {
        working = removeValue(working, 6);
      }
      if (hasAug5) {
        working = removeValue(working, 8);
      }
      hasThird = true;
      hasFifth = hasDim5 || hasAug5;
      score += 20;
    } else if (hasMin3) {
      symbol = "m" + (hasDim5 ? "(b5)" : hasAug5 ? "(#5)" : "");
      working = removeValue(working, 3);
      if (hasDim5) {
        working = removeValue(working, 6);
      }
      if (hasAug5) {
        working = removeValue(working, 8);
      }
      hasThird = true;
      hasFifth = hasDim5 || hasAug5;
      score += 20;
    } else if (hasPerf5) {
      symbol = "5";
      working = removeValue(working, 7);
      hasFifth = true;
      score += 12;
    } else {
      symbol = "(cluster)";
      score += 2;
    }

    let extension = "";
    let modifiers = [];

    if (hasInterval(working, 11)) {
      if (symbol === "dim") {
        modifiers.push("maj7");
      } else if (symbol === "") {
        extension = "maj7";
      } else {
        extension = extension || "maj7";
      }
      working = removeValue(working, 11);
      score += 18;
    } else if (hasInterval(working, 10)) {
      if (symbol === "dim" && hasInterval(intervals, 6)) {
        extension = "m7";
      } else if (symbol === "m") {
        extension = "7";
      } else if (symbol === "sus2" || symbol === "sus4") {
        extension = "7";
      } else if (symbol === "") {
        extension = "7";
      } else if (symbol === "m(b5)") {
        extension = "7";
      } else {
        extension = extension || "7";
      }
      working = removeValue(working, 10);
      score += 16;
    } else if (hasInterval(working, 9)) {
      if (symbol === "dim" && hasInterval(intervals, 6)) {
        extension = "7";
      } else {
        modifiers.push("add13");
      }
      working = removeValue(working, 9);
      score += 10;
    }

    if (hasInterval(working, 2)) {
      if (extension === "7") {
        extension = "9";
      } else {
        modifiers.push("add9");
      }
      working = removeValue(working, 2);
      score += 12;
    }

    if (hasInterval(working, 5)) {
      if (extension === "9") {
        extension = "11";
      } else if (extension === "7" && !hasThird) {
        modifiers.push("sus4");
      } else if (symbol !== "sus4") {
        modifiers.push("add11");
      }
      working = removeValue(working, 5);
      score += 8;
    }

    if (hasInterval(working, 9)) {
      if (extension === "11" || extension === "9" || extension === "7") {
        extension = "13";
      } else {
        modifiers.push("add13");
      }
      working = removeValue(working, 9);
      score += 8;
    }

    if (hasInterval(working, 1)) {
      modifiers.push("b9");
      working = removeValue(working, 1);
      score += 4;
    }
    if (hasInterval(working, 3) && !hasThird) {
      modifiers.push("m3");
      working = removeValue(working, 3);
      score += 2;
    }
    if (hasInterval(working, 4) && !hasThird) {
      modifiers.push("3");
      working = removeValue(working, 4);
      score += 2;
    }
    if (hasInterval(working, 6) && !(symbol === "dim" || symbol.indexOf("b5") !== -1)) {
      modifiers.push("b5");
      working = removeValue(working, 6);
      score += 4;
    }
    if (hasInterval(working, 8) && !(symbol === "aug" || symbol.indexOf("#5") !== -1)) {
      modifiers.push("#5");
      working = removeValue(working, 8);
      score += 4;
    }

    const leftovers = working.filter(function (interval) {
      return interval !== 0 && interval !== 7;
    });
    if (leftovers.length > 0) {
      modifiers = modifiers.concat(
        leftovers.map(function (interval) {
          return intervalToTag(interval);
        })
      );
      score -= leftovers.length * 2;
    }

    let displayName = rootName + symbol + extension;
    if (modifiers.length > 0) {
      displayName += "(" + modifiers.join(",") + ")";
    }
    if (bassPc !== rootPc) {
      displayName += "/" + bassName;
      score -= 2;
    } else {
      score += 6;
    }

    if (!hasThird) {
      score -= 8;
    }
    if (!hasFifth) {
      score -= 4;
    }

    return {
      rootPc: rootPc,
      bassPc: bassPc,
      score: score,
      displayName: displayName,
      normalizedName: rootName + symbol + extension,
      notes: intervals.map(function (interval) {
        return pitchClassToName(rootPc + interval);
      }),
    };
  }

  function buildCandidate(pattern, rootPc, bassPc, intervals) {
    if (!arraysEqual(intervals, pattern.required)) {
      return null;
    }

    const rootName = pitchClassToName(rootPc);
    const bassName = pitchClassToName(bassPc);
    const slash = bassPc === rootPc ? "" : "/" + bassName;
    const inversionBoost = bassPc === rootPc ? 6 : 0;
    const complexityBoost = pattern.required.length * 1.5;

    return {
      rootPc: rootPc,
      bassPc: bassPc,
      score: pattern.priority + inversionBoost + complexityBoost,
      displayName: rootName + pattern.symbol + slash,
      normalizedName: rootName + pattern.symbol,
      notes: intervals.map(function (interval) {
        return pitchClassToName(rootPc + interval);
      }),
    };
  }

  function analyzeChord(selectedMidis) {
    const orderedMidis = selectedMidis.slice().sort(function (a, b) {
      return a - b;
    });

    if (orderedMidis.length === 0) {
      return {
        chord: null,
        alternatives: [],
        selectedNoteNames: [],
        pitchClassNames: [],
        bassName: null,
      };
    }

    const pitchClasses = uniqueSorted(
      orderedMidis.map(function (midi) {
        return normalizePitchClass(midi);
      })
    );
    const bassPc = normalizePitchClass(orderedMidis[0]);
    const candidates = [];

    pitchClasses.forEach(function (rootPc) {
      const intervals = pitchClasses
        .map(function (pitchClass) {
          return normalizePitchClass(pitchClass - rootPc);
        })
        .sort(function (a, b) {
          return a - b;
        });

      CHORD_PATTERNS.forEach(function (pattern) {
        const candidate = buildCandidate(pattern, rootPc, bassPc, intervals);
        if (candidate) {
          candidates.push(candidate);
        }
      });

      candidates.push(buildFlexibleCandidate(rootPc, bassPc, intervals));
    });

    candidates.sort(function (left, right) {
      return right.score - left.score;
    });

    const top = candidates[0] || null;
    const alternatives = candidates
      .slice(1)
      .filter(function (candidate) {
        return !top || candidate.normalizedName !== top.normalizedName;
      })
      .slice(0, 3);

    return {
      chord: top,
      alternatives: alternatives,
      selectedNoteNames: orderedMidis.map(midiToNoteName),
      pitchClassNames: pitchClasses.map(pitchClassToName),
      bassName: pitchClassToName(bassPc),
    };
  }

  function buildRandomChordSelection() {
    const availablePatterns = CHORD_PATTERNS.filter(function (pattern) {
      return pattern.required.length <= 5;
    });
    const pattern = availablePatterns[Math.floor(Math.random() * availablePatterns.length)];
    const rootPc = Math.floor(Math.random() * 12);
    const baseMidi = 48 + rootPc;
    const notes = pattern.required.map(function (interval, index) {
      const octaveLift = index >= 2 ? 12 : 0;
      return baseMidi + interval + octaveLift;
    });

    const inversionCount = Math.floor(Math.random() * Math.min(notes.length, 3));
    for (let index = 0; index < inversionCount; index += 1) {
      notes[index] += 12;
    }

    return notes.sort(function (a, b) {
      return a - b;
    });
  }

  function createKeyboardRange() {
    const startMidi = 48;
    const endMidi = 72;
    const keys = [];
    let whiteIndex = 0;
    const whitePitchClasses = { 0: true, 2: true, 4: true, 5: true, 7: true, 9: true, 11: true };

    for (let midi = startMidi; midi <= endMidi; midi += 1) {
      const pitchClass = normalizePitchClass(midi);
      const isWhite = Boolean(whitePitchClasses[pitchClass]);

      if (isWhite) {
        keys.push({
          midi: midi,
          noteName: midiToNoteName(midi),
          shortName: pitchClassToName(pitchClass),
          isWhite: true,
          whiteIndex: whiteIndex,
        });
        whiteIndex += 1;
      } else {
        keys.push({
          midi: midi,
          noteName: midiToNoteName(midi),
          shortName: pitchClassToName(pitchClass),
          isWhite: false,
          leftSlot: whiteIndex,
        });
      }
    }

    return keys;
  }

  const KEYBOARD_KEYS = createKeyboardRange();

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderChips(items, subtle) {
    if (items.length === 0) {
      return '<span class="placeholder">No notes selected.</span>';
    }

    return items
      .map(function (item) {
        return '<span class="chip' + (subtle ? " subtle" : "") + '">' + escapeHtml(item) + "</span>";
      })
      .join("");
  }

  function buildKeyboardHtml() {
    const whiteKeys = KEYBOARD_KEYS.filter(function (note) {
      return note.isWhite;
    });
    const blackKeys = KEYBOARD_KEYS.filter(function (note) {
      return !note.isWhite;
    });

    const whiteHtml = whiteKeys
      .map(function (note) {
        const isActive = state.selectedMidis.indexOf(note.midi) !== -1;
        return (
          '<button type="button" class="key-white' +
          (isActive ? " is-active" : "") +
          '" data-midi="' +
          note.midi +
          '" title="Select ' +
          escapeHtml(note.noteName) +
          '" aria-pressed="' +
          String(isActive) +
          '"><span class="key-label">' +
          escapeHtml(note.shortName) +
          "</span></button>"
        );
      })
      .join("");

    const blackHtml = blackKeys
      .map(function (note) {
        const isActive = state.selectedMidis.indexOf(note.midi) !== -1;
        return (
          '<button type="button" class="key-black' +
          (isActive ? " is-active" : "") +
          '" data-midi="' +
          note.midi +
          '" title="Select ' +
          escapeHtml(note.noteName) +
          '" aria-pressed="' +
          String(isActive) +
          '" style="left: calc(var(--keyboard-pad-x) + (var(--white-key-width) * ' +
          note.leftSlot +
          ') - (var(--black-key-width) / 2));"><span class="key-label">' +
          escapeHtml(note.shortName) +
          "</span></button>"
        );
      })
      .join("");

    return (
      '<section class="glass-panel keyboard-panel">' +
      '<div class="keyboard-header"><div><p class="eyebrow">Keyboard</p><h2 class="keyboard-title">Virtual Piano</h2></div>' +
      '<p class="keyboard-copy">Click to latch notes, hear each key, or hold mapped keyboard keys together to audition a voicing.</p></div>' +
      '<div class="piano-scroll"><div class="piano-keyboard" style="width: calc(var(--white-key-width) * ' +
      whiteKeys.length +
      ' + 36px);"><div class="white-keybed">' +
      whiteHtml +
      "</div>" +
      blackHtml +
      "</div></div></section>"
    );
  }

  function renderApp() {
    const analysis = analyzeChord(state.selectedMidis);
    const chordName = analysis.chord ? analysis.chord.displayName : "Waiting...";
    const aliasName = analysis.alternatives[0] ? analysis.alternatives[0].displayName : "";
    const formula = analysis.pitchClassNames.join(" ");
    const noteNames = analysis.chord ? analysis.chord.notes.join("") : "";

    root.innerHTML =
      '<main class="app-shell"><div class="page">' +
      '<section class="glass-panel hero"><div class="hero-grid"><div>' +
      '<p class="eyebrow">Yangxin Music Lab</p><h1 class="hero-title">Yang Xin Chord Tool</h1>' +
      '<p class="hero-copy">Play notes on a realistically proportioned piano, hear each key instantly, and preview the color of the full chord with one click.</p>' +
      '</div><div class="info-card"><div><p class="eyebrow">Input</p><p>Mouse click supports persistent multi-select. Computer keys also work together: <strong>A W S E D F T G Y H U J K O L P ; \'</strong></p></div>' +
      '<div><p class="eyebrow">Recognition</p><p>Supports major, minor, diminished, augmented, maj7, 7, m7, m7b5, dim7, 9, 11, 13, slash chords, and flexible naming for denser note collections.</p></div></div></div></section>' +
      '<section class="glass-panel display-panel"><div class="display-top"><div>' +
      '<p class="section-label">Yang Xin Chord Tool</p><p class="chord-title-caption">Primary Name</p><h2 class="chord-name">' +
      escapeHtml(chordName) +
      '</h2><div class="meta-lines"><p>' +
      escapeHtml(
        analysis.chord
          ? "Root " + analysis.chord.normalizedName + ", bass " + analysis.bassName
          : "Pick 3 to 7 notes and the analyzer will name the chord in real time."
      ) +
      "</p><p>" +
      escapeHtml("Pitch classes: " + (formula || "-")) +
      "</p><p>" +
      escapeHtml("Composition: " + (noteNames || "-")) +
      '</p>' +
      (aliasName ? '<p class="alias">Alias: ' + escapeHtml(aliasName) + "</p>" : "") +
      '</div></div><div class="action-row"><button type="button" class="btn btn-accent" id="play-chord-button">Play Chord</button><button type="button" class="btn" id="clear-button">Clear</button><button type="button" class="btn btn-accent" id="random-button">Random Test</button></div></div>' +
      '<div class="details-grid"><div class="detail-block"><p class="section-label">Selected Notes</p><div class="chip-list">' +
      renderChips(analysis.selectedNoteNames, false) +
      '</div></div><div class="detail-block"><p class="section-label">Unique Pitch Classes</p><div class="chip-list">' +
      renderChips(analysis.pitchClassNames, true) +
      "</div></div></div></section>" +
      buildKeyboardHtml() +
      "</div></main>";

    bindUi();
  }

  function toggleMidi(midi) {
    if (state.selectedMidis.indexOf(midi) !== -1) {
      state.selectedMidis = state.selectedMidis.filter(function (item) {
        return item !== midi;
      });
    } else {
      state.selectedMidis = state.selectedMidis.concat([midi]).sort(function (a, b) {
        return a - b;
      });
    }
    renderApp();
  }

  function addMidi(midi) {
    if (state.selectedMidis.indexOf(midi) !== -1) {
      return;
    }
    state.selectedMidis = state.selectedMidis.concat([midi]).sort(function (a, b) {
      return a - b;
    });
    renderApp();
  }

  function removeMidi(midi) {
    if (state.selectedMidis.indexOf(midi) === -1) {
      return;
    }
    state.selectedMidis = state.selectedMidis.filter(function (item) {
      return item !== midi;
    });
    renderApp();
  }

  function bindUi() {
    const keyButtons = root.querySelectorAll("[data-midi]");
    for (let index = 0; index < keyButtons.length; index += 1) {
      keyButtons[index].addEventListener("click", function () {
        const midi = Number(keyButtons[index].getAttribute("data-midi"));
        previewSingleNote(midi);
        toggleMidi(midi);
      });
    }

    const playChordButton = root.querySelector("#play-chord-button");
    if (playChordButton) {
      playChordButton.addEventListener("click", function () {
        previewChord(state.selectedMidis);
      });
    }

    const clearButton = root.querySelector("#clear-button");
    if (clearButton) {
      clearButton.addEventListener("click", function () {
        state.selectedMidis = [];
        renderApp();
      });
    }

    const randomButton = root.querySelector("#random-button");
    if (randomButton) {
      randomButton.addEventListener("click", function () {
        state.selectedMidis = buildRandomChordSelection();
        renderApp();
      });
    }
  }

  window.addEventListener("keydown", function (event) {
    const midi = PHYSICAL_KEY_MAP[event.key];
    if (midi === undefined || event.repeat) {
      return;
    }
    event.preventDefault();
    previewSingleNote(midi);
    addMidi(midi);
  });

  window.addEventListener("keyup", function (event) {
    const midi = PHYSICAL_KEY_MAP[event.key];
    if (midi === undefined) {
      return;
    }
    removeMidi(midi);
  });

  renderApp();
})();
