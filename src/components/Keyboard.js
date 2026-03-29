import React from "https://esm.sh/react@18";
import htm from "https://esm.sh/htm@3.1.1";

const html = htm.bind(React.createElement);

function PianoKey({ note, active, onToggle }) {
  const keyClass = note.isWhite
    ? `key-white ${active ? "is-active" : ""}`
    : `key-black ${active ? "is-active" : ""}`;

  const style = note.isWhite
    ? {}
    : { left: `calc(var(--white-key-width) * ${note.leftSlot} - (var(--black-key-width) / 2))` };

  return html`
    <button
      type="button"
      className=${keyClass}
      style=${style}
      title=${`Select ${note.noteName}`}
      aria-pressed=${active}
      onClick=${() => onToggle(note.midi)}
    >
      <span className="key-label">${note.shortName}</span>
    </button>
  `;
}

export function Keyboard({ keys, selectedMidis, onToggle }) {
  const whiteKeys = keys.filter((note) => note.isWhite);
  const blackKeys = keys.filter((note) => !note.isWhite);

  return html`
    <section className="glass-panel rounded-[28px] p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.28em] text-zinc-500">Keyboard</p>
          <h2 className="mt-1 text-lg font-semibold text-white">Virtual Piano</h2>
        </div>
        <p className="text-right text-sm text-zinc-400">
          Toggle notes freely and test inversions or open voicings.
        </p>
      </div>

      <div className="piano-scroll">
        <div
          className="piano-keyboard"
          style=${{ width: `calc(var(--white-key-width) * ${whiteKeys.length} + 36px)` }}
        >
          <div className="white-keybed">
            ${whiteKeys.map(
              (note) => html`
                <${PianoKey}
                  key=${note.midi}
                  note=${note}
                  active=${selectedMidis.includes(note.midi)}
                  onToggle=${onToggle}
                />
              `
            )}
          </div>

          ${blackKeys.map(
            (note) => html`
              <${PianoKey}
                key=${note.midi}
                note=${note}
                active=${selectedMidis.includes(note.midi)}
                onToggle=${onToggle}
              />
            `
          )}
        </div>
      </div>
    </section>
  `;
}
