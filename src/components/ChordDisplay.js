import React from "https://esm.sh/react@18";
import htm from "https://esm.sh/htm@3.1.1";

const html = htm.bind(React.createElement);

function NoteChips({ title, notes, subtle = false }) {
  return html`
    <div>
      <p className="mb-2 text-xs uppercase tracking-[0.24em] text-zinc-500">${title}</p>
      <div className="chip-list">
        ${notes.length > 0
          ? notes.map(
              (note) => html`
                <span
                  key=${note}
                  className=${`chip rounded-full px-3 py-1.5 text-sm ${
                    subtle ? "text-zinc-300" : "text-white"
                  }`}
                >
                  ${note}
                </span>
              `
            )
          : html`<span className="text-sm text-zinc-500">No notes selected.</span>`}
      </div>
    </div>
  `;
}

export function ChordDisplay({ analysis, onClear, onRandomize }) {
  const chordName = analysis.chord?.displayName ?? "Waiting...";
  const aliasName = analysis.alternatives[0]?.displayName ?? null;
  const formula = analysis.pitchClassNames.join(" ");

  return html`
    <section className="glass-panel rounded-[32px] p-6 sm:p-7 shadow-panel">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-3">
          <p className="text-xs uppercase tracking-[0.32em] text-zinc-500">Chord Analyzer</p>
          <div>
            <p className="text-sm text-zinc-400">Primary Name</p>
            <h1
              className="mt-2 text-4xl font-semibold tracking-tight text-white sm:text-6xl"
            >
              ${chordName}
            </h1>
          </div>

          <div className="space-y-2 text-sm text-zinc-400">
            <p>
              ${analysis.chord
                ? `Root ${analysis.chord.normalizedName}, bass ${analysis.bassName}`
                : "Pick 3 to 7 notes and the analyzer will name the chord in real time."}
            </p>
            <p>${formula ? `Pitch classes: ${formula}` : "Pitch classes: -"}</p>
            ${aliasName ? html`<p className="text-blue-400">Alias: ${aliasName}</p>` : null}
          </div>
        </div>

        <div className="flex flex-wrap gap-3 lg:justify-end">
          <button
            type="button"
            className="rounded-full border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm text-zinc-200 transition hover:border-zinc-500"
            onClick=${onClear}
          >
            Clear
          </button>
          <button
            type="button"
            className="rounded-full border border-blue-500/40 bg-blue-500/12 px-4 py-2 text-sm text-blue-200 transition hover:border-blue-400 hover:bg-blue-500/18"
            onClick=${onRandomize}
          >
            Random Test
          </button>
        </div>
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <${NoteChips} title="Selected Notes" notes=${analysis.selectedNoteNames} />
        <${NoteChips} title="Unique Pitch Classes" notes=${analysis.pitchClassNames} subtle=${true} />
      </div>
    </section>
  `;
}
