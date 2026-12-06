"""
Test the sign model on people or sessions it never saw (no glove needed).

Holds out one person (or one session) at a time: trains the same kind of model as the
shipped one on everyone else's recordings, then streams the held-out person's recordings
packet by packet through the live recognizer (live_sim.SimRecognizer: the Pi's window,
a run every 250 ms, 3 agreeing runs in a row) at the shipped confidence threshold.

This is the closest thing to "a new person puts the glove on at the demo". train.py's
held-out score splits by recording, so the same person and session are in training and
the score comes out near 100%.

Run:
  python ml/evaluate.py                    # words, one person held out at a time
  python ml/evaluate.py --set letters
  python ml/evaluate.py --by session       # one session held out at a time
  python ml/evaluate.py --sign HUNGRY      # every HUNGRY take, and what it was read as

A sign recorded by only one person can't be tested by person (the model would never have
seen it); those are listed as untestable rather than counted as wrong.
"""
import argparse
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import train  # noqa: E402
from features import FRAME_COLUMNS  # noqa: E402
from live_sim import SimRecognizer, outcome  # noqa: E402

RESULTS = ("correct", "correct + extra", "nothing", "wrong")


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--set", choices=["words", "letters"], default="words")
    parser.add_argument("--by", choices=["person", "session"], default="person",
                        help="what to hold out: a person (a new wearer) or a session (a new glove fitting)")
    parser.add_argument("--sign", help="also list every take of this sign and what it was read as")
    args = parser.parse_args()

    meta = json.loads((train.MODEL_DIR / f"model_meta_{args.set}.json").read_text())
    model_name, threshold = meta["model"], meta["min_probability"]
    window_ms = train.WINDOW_MS_BY_SET.get(args.set, train.WINDOW_MS)

    sessions, samples, frames, _ = train.load()
    samples = samples[samples.target.eq(train.REST_LABEL) | samples.target.map(train.SIGN_SETS[args.set])]
    # The same person was entered as "Krisha" and "krisha".
    samples = samples.assign(person=samples.participant_id.str.lower())
    key = "person" if args.by == "person" else "session_id"
    samples = samples.reset_index(drop=True)

    calib = sessions.set_index(["session_id", "hand"])
    by_sample = {k: g.sort_values("frame_idx")[FRAME_COLUMNS].to_numpy()
                 for k, g in frames.groupby(["sample_id", "hand"])}

    print(f"{args.set}: {model_name}, threshold {threshold}, window {window_ms} ms, "
          f"{len(samples)} recordings, {samples.target.nunique()} labels")
    print(f"Holding out one {args.by} at a time.\n")

    per_label = defaultdict(Counter)        # label -> outcome counts
    read_as = defaultdict(Counter)          # label -> what was emitted instead
    untestable = defaultdict(int)           # label -> recordings that couldn't be tested
    takes = []                              # (group, label, rep, emitted) for --sign
    totals = Counter()

    for held, test in samples.groupby(key):
        train_rows = samples[samples[key] != held]
        known = set(train_rows.target)
        Xtr, ytr, *_ = train.build_windows(sessions, train_rows, frames)
        model = train.model_candidates()[model_name].fit(Xtr, ytr)
        sim = SimRecognizer(model.predict_proba, model.classes_, window_ms, train.MIN_FRAMES,
                            train.REST_LABEL, min_probability=threshold)
        group = Counter()
        for s in test.itertuples():
            if s.target not in known:
                untestable[s.target] += 1
                continue
            c = calib.loc[(s.session_id, s.hand)]
            emitted, _ = sim.run(by_sample[(s.sample_id, s.hand)],
                                 [c[f"open_f{i}"] for i in range(1, 6)],
                                 [c[f"closed_f{i}"] for i in range(1, 6)])
            result = outcome(s.target, emitted, train.REST_LABEL)
            group[result] += 1
            per_label[s.target][result] += 1
            for e in emitted:
                if e != s.target:
                    read_as[s.target][e] += 1
            if args.sign and s.target == args.sign.upper():
                takes.append((held, s.rep, emitted))
        totals.update(group)
        n = sum(group.values())
        name = held if args.by == "person" else f"{held[:8]} ({test.person.iloc[0]})"
        if n:
            print(f"  {name:22s} {n:4d} tested   right {group['correct'] / n:5.0%}   "
                  f"wrong {group['wrong'] / n:5.0%}   silent {group['nothing'] / n:5.0%}")
        else:
            print(f"  {name:22s}    0 tested   (every sign they recorded was recorded by them only)")

    n = sum(totals.values())
    print(f"\nOverall: {n} recordings   right {totals['correct'] / n:.0%}   "
          f"right + extra {totals['correct + extra'] / n:.0%}   wrong {totals['wrong'] / n:.0%}   "
          f"silent {totals['nothing'] / n:.0%}")

    print("\nPer sign (worst first):")
    rows = sorted(per_label.items(), key=lambda kv: kv[1]["correct"] / sum(kv[1].values()))
    for label, c in rows:
        t = sum(c.values())
        confused = ", ".join(f"{k} ×{v}" for k, v in read_as[label].most_common(3))
        silent = f"   silent {c['nothing']}" if c["nothing"] else ""
        mixed = f"   read as: {confused}" if confused else ""
        print(f"  {label:12s} {c['correct']:3d}/{t:<3d} right{silent}{mixed}")

    if untestable:
        print(f"\nNot testable by {args.by} (only one {args.by} recorded them): "
              + ", ".join(f"{k} ({v})" for k, v in sorted(untestable.items())))

    if args.sign:
        print(f"\n{args.sign.upper()} takes:")
        if not takes:
            print(f"  none tested (recorded by one {args.by} only, or not in the {args.set} set)")
        for held, rep, emitted in takes:
            print(f"  {held!s:22s} rep {rep:<3}  -> {' '.join(emitted) or '(nothing)'}")


if __name__ == "__main__":
    main()
