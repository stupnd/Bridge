/**
 * Search on Learn: find how to sign something. Looks through Bridge's words, the alphabet and the
 * wearer's own signs; for anything else, links to ASL dictionaries and offers to add it to their
 * vocabulary.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { ExternalLink, Plus, Search, X } from "lucide-react";
import HandDiagram from "./HandDiagram";
import { buttonClass } from "./common";
import { WORDS } from "../lib/aslWords";
import { ALPHABET, targetBends } from "../lib/asl";
import { loadCustomWords, toLabel } from "../lib/customWords";

type Result =
  | { kind: "word"; label: string; english: string; detail: string; bends: number[] }
  | { kind: "letter"; label: string; detail: string; bends: number[]; muted: boolean[] }
  | { kind: "mine"; label: string; english: string; detail: string };

/** Dictionaries with a video of each sign. The search opens in a new tab. */
const LOOKUPS = [
  { name: "Signing Savvy", url: (q: string) => `https://www.signingsavvy.com/search/${encodeURIComponent(q.toLowerCase())}` },
  { name: "Lifeprint (ASL University)", url: (q: string) => `https://www.google.com/search?q=${encodeURIComponent(`site:lifeprint.com ${q}`)}` },
  { name: "Video search", url: (q: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(`ASL sign for ${q}`)}` },
];

export default function SignSearch({ onWord, onLetter }: { onWord: (label: string) => void; onLetter: (letter: string) => void }) {
  const [query, setQuery] = useState("");
  const q = query.trim();
  const mine = useMemo(loadCustomWords, []);

  const results = useMemo<Result[]>(() => {
    if (!q) return [];
    const up = q.toUpperCase();
    const lo = q.toLowerCase();
    const has = (...xs: string[]) => xs.some((x) => x.toLowerCase().includes(lo));
    const out: Result[] = [];
    // One character is a letter search; matching it inside words would list nearly everything.
    if (q.length > 1) {
      for (const w of WORDS)
        if (has(w.label, w.english)) out.push({ kind: "word", label: w.label, english: w.english, detail: `${w.shape}. ${w.move ?? "Hold still"}.`, bends: w.bends });
      for (const w of mine)
        if (has(w.label, w.english)) out.push({ kind: "mine", label: w.label, english: w.english, detail: w.how || "Your own sign" });
    }
    // A single letter, or "letter b".
    const letter = /^(?:letter\s+)?([a-z])$/i.exec(q)?.[1]?.toUpperCase();
    const l = ALPHABET.find((a) => a.letter === (letter ?? up));
    if (l) out.push({ kind: "letter", label: l.letter, detail: l.shape, bends: targetBends(l.fingers), muted: l.fingers.map((f) => f === null) });
    return out;
  }, [q, mine]);

  const exact = results.some((r) => r.label === toLabel(q));

  return (
    <section className="mb-8" aria-label="Search signs">
      <label htmlFor="sign-search" className="sr-only">
        Search for a sign
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-muted" aria-hidden />
        <input
          id="sign-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search how to sign a word or letter, e.g. water, thank you, B"
          autoComplete="off"
          className="block min-h-12 w-full rounded-[var(--radius-card)] border border-hairline bg-surface pl-11 pr-11 text-base text-ink placeholder:text-ink-faint focus-visible:border-ink focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {q && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-[var(--radius-control)] text-ink-muted hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>

      {q && (
        <div className="mt-3 rounded-[var(--radius-card)] border border-hairline bg-surface p-2" aria-live="polite">
          {results.length > 0 && (
            <ul className="divide-y divide-hairline">
              {results.map((r) => (
                <li key={`${r.kind}-${r.label}`} className="flex items-center gap-3 px-2 py-3">
                  {r.kind === "mine" ? (
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-wash text-xs font-bold text-ink-muted">Yours</span>
                  ) : (
                    <HandDiagram bends={r.bends} muted={r.kind === "letter" ? r.muted : undefined} className="w-12 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink">
                      {r.kind === "letter" ? `Letter ${r.label}` : r.label}
                      {r.kind !== "letter" && <span className="font-normal text-ink-muted"> · “{r.english}”</span>}
                    </p>
                    <p className="text-sm text-ink-muted">{r.detail}</p>
                  </div>
                  {r.kind === "word" && (
                    <button type="button" className={buttonClass("secondary", "sm")} onClick={() => onWord(r.label)}>
                      Learn it
                    </button>
                  )}
                  {r.kind === "letter" && (
                    <button type="button" className={buttonClass("secondary", "sm")} onClick={() => onLetter(r.label)}>
                      Practice
                    </button>
                  )}
                  {r.kind === "mine" && (
                    <Link to="/app/vocab" className={buttonClass("secondary", "sm")}>
                      Open
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}

          {!exact && (
            <div className={`px-2 py-3 ${results.length ? "border-t border-hairline" : ""}`}>
              <p className="font-semibold text-ink">
                {results.length ? `Looking for something else?` : `“${q}” isn't one of Bridge's signs yet.`}
              </p>
              <p className="mt-0.5 text-sm text-ink-muted">See how it's signed in an ASL dictionary, then add it so the glove learns it.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {LOOKUPS.map((d) => (
                  <a key={d.name} href={d.url(q)} target="_blank" rel="noreferrer" className={buttonClass("secondary", "sm")}>
                    {d.name} <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  </a>
                ))}
                <Link to={`/app/vocab?add=${encodeURIComponent(toLabel(q))}`} className={buttonClass("primary", "sm")}>
                  <Plus className="h-4 w-4" aria-hidden /> Add “{toLabel(q)}” to my vocab
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
