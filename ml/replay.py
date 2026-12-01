"""
Replay recorded glove data through the exported model (no glove needed).

Streams every recording that training used (same cleaning as ml/train.py) packet by
packet into ml/sign_model.SignRecognizer, the code that runs on the Pi, loading
ml/models/ exactly as the Pi does. Each recording uses its own session's
calibration. REST recordings count as correct when nothing is emitted.

Note: these recordings were also used to train the model, so this checks the
pipeline end to end, not accuracy on new data. The held-out version of this test
is in ml/report.md ("Live simulation on held-out recordings").

Run:  python ml/replay.py
"""
import sys
from collections import Counter
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
from features import FRAME_COLUMNS  # noqa: E402
from live_sim import outcome, play  # noqa: E402
from sign_model import SignRecognizer  # noqa: E402
import train  # noqa: E402


def main():
    sessions, samples, frames, _ = train.load()
    calib = sessions.set_index(["session_id", "hand"])
    by_sample = {k: g.sort_values("frame_idx")[FRAME_COLUMNS].to_numpy()
                 for k, g in frames.groupby(["sample_id", "hand"])}

    rec = SignRecognizer()
    print(f"Model labels: {rec.labels}, min_probability {rec.min_probability}")
    results = Counter()
    for s in samples.itertuples():
        c = calib.loc[(s.session_id, s.hand)]
        rec.open = [c[f"open_f{i}"] for i in range(1, 6)]
        rec.closed = [c[f"closed_f{i}"] for i in range(1, 6)]
        rec.reset()
        emitted = play(rec, by_sample[(s.sample_id, s.hand)])
        result = outcome(s.target, emitted, rec.rest_label)
        results[(s.target, result)] += 1
        if result != "correct":
            print(f"  {s.target} rep {s.rep} ({s.session_id[:8]}): emitted {emitted or 'nothing'}")

    table = pd.Series(results).unstack(fill_value=0)
    print(table.to_string())
    total = sum(results.values())
    correct = sum(v for (_, r), v in results.items() if r == "correct")
    print(f"Exactly right (REST: silent): {correct}/{total}")


if __name__ == "__main__":
    main()
