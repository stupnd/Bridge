# Script: the Bridge web app and our GitHub Actions

About 3 minutes spoken. **Bold** lines are cues for what to show on screen. The talking points and Q&A at the end are for questions, not for reading out.

---

## 1. What the app is for (≈30 s)

**Show: sign-in page, then Live.**

"Bridge is a glove that translates American Sign Language. The web app is where a person actually uses it. You sign in, put on the glove, and the app opens on **Live**: a 3D hand that copies your hand in real time, the sign it's reading, and the translation as English sentences, read out loud.

So if I sign ME, WANT, EAT, the screen shows 'I want food.' and the computer says it."

## 2. A tour for a normal user (≈45 s)

**Show: Live → Learn → Expand vocab → Account.**

"There are four things a user sees.

**Live** is the translator. If the glove isn't connected or calibrated, it walks you through it right there. Calibration is ten seconds: open hand, then a fist, so every finger reads zero to a hundred percent for *your* hand.

**Learn** teaches the 19 words the glove understands, plus the alphabet. Each word shows the handshape, where you sign it and how it moves. The hand diagrams come from our own recordings, so they show what the model actually learned. You can practice a word with the glove on. A bar shows how sure the model is, and it tells you which fingers are off. There's also a search. If you look up a sign we don't have, like 'water', it links to ASL dictionaries and lets you add it.

**Expand vocab** is where you add it. You name the sign, record two takes, and Live recognizes it from then on.

**Account** has your progress and your glove, and a switch for **admin mode**."

## 3. Admin mode (≈20 s)

**Show: turn on admin mode; the menu grows.**

"Admin mode is for our team. It adds the pages we built and tested with: **Translate** with the model's confidence for every sign, **Glove** diagnostics for each sensor, **Display** for the Raspberry Pi, and the data tools **Collect**, **Lab** and **Replay**. Collect is how we recorded our dataset. Replay plays any recording back on the 3D hand."

## 4. How it works, briefly (≈45 s)

**Show: the architecture diagram, 'Live translation in the browser' path.**

"Under the hood, the glove streams a 56-byte packet about 50 times a second over Bluetooth: five finger bends plus motion. The app connects to it straight from the browser with Web Bluetooth, with no app to install.

The sign model runs *in the browser* too, using ONNX Runtime. It looks at the last 2.5 seconds of movement four times a second, and only accepts a sign after three readings in a row agree. That's what stops it from typing random words while your hand moves between signs.

The 3D hand is built with three.js. A motion filter turns the raw sensor into hand orientation, and smoothing keeps it steady without lagging.

The same model also runs on the Raspberry Pi, which speaks each word through a speaker. Display mode hands the glove over to the Pi. Sign-in and our recordings are in Supabase."

## 5. GitHub Actions (≈35 s)

**Show: the repo's Actions tab, then COMMIT_LOG.md.**

"We have two GitHub Actions.

The first, **Frontend**, is our safety check. Every pull request or push to main that touches the web app installs it fresh, type-checks it and builds it. It takes about 30 seconds. If someone breaks the build, we see a red X before it reaches the demo, not during it.

The second is a bot that keeps our **commit log**. Every push to main adds an entry to COMMIT_LOG.md with who made the change, when, a link to the commit, the message, and every file with lines added and removed. Then it commits that itself as github-actions[bot]. For a team, it's an automatic record of who did what, without anyone having to remember to write it down."

## 6. Close (≈10 s)

"So: one glove, one sign-in, and a translator that runs entirely in the browser, with a bot keeping track of every change we made to it."

---

## Technical points you can touch on

**Web app**
- React + TypeScript, built with Vite; page routing with React Router. Every page needs a Supabase sign-in.
- **Web Bluetooth** connects to the glove (`BridgeGlove`) from Chrome or Edge. It reconnects automatically after a drop and flags a finger sensor that reads 0.
- **Glove data:** 9 motion values (acceleration, rotation, magnetic field) and 5 flex readings, 56 bytes every 20 ms.
- **Calibration** maps each finger's raw reading to 0–100% between your open hand and your fist.
- **Recognition in the browser:**
  - The team's words model (extra trees, 19 words plus a REST class) runs through ONNX Runtime Web.
  - It reads a 2.5 s window every 250 ms and needs 3 agreeing runs. A sign must reach 35% confidence (40% for ME, 50% for NO), then there's a 1.5 s rest before the next word.
- **Sentences:** words are grouped at 3.5 s pauses and turned from ASL order into English (ME WANT EAT → "I want food.").
- **Your own signs:** two takes per sign, matched by nearest neighbour in the browser. They're saved in that browser.
- **3D hand:** three.js through react-three-fiber. A Mahony filter turns the motion sensor into orientation, with adaptive smoothing (slow for small jitters, fast for real moves). Fingers use the same colours as the Learn diagrams.
- **Admin mode** is a per-browser switch that hides the team pages. It's not access control.

**GitHub Actions**
- **Frontend** (`.github/workflows/frontend.yml`):
  - Runs on pull requests and pushes to main that change `frontend/`.
  - On Node 20 it runs `npm ci`, then `npm run check` (TypeScript, `tsc --noEmit`), then `npm run build` (Vite).
  - Supabase settings are placeholders, because the build only needs them to exist and no secrets are stored in CI.
  - npm downloads are cached, so a run takes about 30–35 s.
- **Commit Log** (`.github/workflows/commit-log.yml` + `.github/scripts/commit-log.sh`):
  - Runs on every push to main and logs every commit in the push, not just the last one.
  - Each entry has the author, date, commit link, message, and every file changed with +/− lines. Merge commits list what the merge brought in.
  - The bot commits as `github-actions[bot]` with `[skip ci]`.
  - It doesn't trigger itself: it skips pushes made by the bot and pushes that only change `COMMIT_LOG.md`.
  - If someone pushes while it's running, it rebases and retries once.
  - It has only the permission it needs: `contents: write`.
- The same script can rebuild the log from the full history (`commit-log.sh --all`).

**Numbers if asked**
- Dataset: 579 recordings, about 54,000 frames, 15 sessions.
- Tested on recording sessions the model never saw: words 81% right, 2% wrong, 17% no answer (`ml/evaluate.py`).

---

## Likely questions

- **Why run the model in the browser?** There's no server to pay for or wait on, so there's no network delay in recognition, and the glove data never leaves your computer.
- **Why does it need calibration?** Every hand and every time you put the glove on reads differently. Calibrating to your open hand and fist puts everyone on the same 0–100% scale.
- **What if it doesn't know my sign?** Search finds it in an ASL dictionary, and Expand vocab teaches it to the glove with two takes.
- **What does CI actually catch?** Type errors and build failures, for example a renamed file that something still imports. It doesn't test recognition accuracy; that's `ml/evaluate.py`.
- **Why a commit log bot instead of just git history?** It's one readable page with files and line counts per change. It's easy to point to when someone asks who changed what, and nobody has to remember to update it.
