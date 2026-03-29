# Chord Lens

A local, dependency-free chord analyzer that opens directly from `index.html`.

## Run

Double-click [index.html](G:\Codex\index.html), or run:

```powershell
start index.html
```

## Features

- Play notes on a virtual piano keyboard with realistic white/black key proportions.
- Select multiple notes at once and see the active pitch collection update instantly.
- Analyze common triads, seventh chords, extensions, and slash chords.
- Randomize a test voicing or clear the current selection.

## Structure

- [index.html](G:\Codex\index.html): local page shell
- [styles.css](G:\Codex\styles.css): keyboard proportions and visual styling
- [src/main.js](G:\Codex\src\main.js): local app entry and DOM rendering
- [src/chord-analyzer.js](G:\Codex\src\chord-analyzer.js): chord recognition logic
