# Bridge: What I Built (Stuti Pandya)

Notes for building presentation slides. Each section is roughly one slide or a group of slides. Short lines are for slides; longer explanations are speaker notes.

---

## 1. My role in one line

> I built the **full-stack web app** and the **glove-to-browser link**: ESP32 firmware, Bluetooth streaming, calibration, data collection tools and real-time sign recognition in the browser. I also connected the glove, the web app and the Raspberry Pi into one working system.

**Team split, for credit:**
| Person | Main area |
|---|---|
| **Me (Stuti)** | Web app (React + Supabase + Vercel), ESP32 firmware/BLE, calibration, in-browser recognition, data collection tooling, Pi display/speech fix |
| Krisha | ML training pipeline (`ml/train.py`, ONNX models), retraining, data-quality reports, first Pi recognizer |
| Cake | Raspberry Pi Bluetooth receiver, link from recognition to text-to-speech |
| Aidan | Body unit prototypes |

---

## 2. Timeline of my work

| When | What I did |
|---|---|
| **Feb 2026** | Started the project: sensor dashboard, then the React frontend (routing, Login, Dashboard, Learn, Profile) |
| **Feb–Mar 2026** | ESP32 BLE firmware for the flex sensors; Sensor page; first connection from the glove to the browser |
| **Mar–Apr 2026** | Flex-sensor calibration UI (save/load calibration), Supabase auth, protected routes, shared `SensorContext` for glove state |
| **Apr 2026** | Firmware refactored to flex (finger) sensors only to stabilize the first prototype |
| **Sep 2026** | Brought back the 9-axis IMU (ICM-20948): test sketch with I2C scan; GitHub Action that logs every commit |
| **Oct 2026** | Big release: 9-axis streaming, learned letter recognition, Lab page, prediction smoothing, deployment cleanup, team dataset in Supabase |
| **Nov 2026** | Full frontend redesign (landing page, theme); ran data collection sessions (Nov 13, Nov 27) |
| **Dec 1–2, 2026** | Two-glove support, flex-dropout bridging in firmware, letters/words models, per-wearer "Teach your signs", Pi display mode, fixed Pi speech, glove found by service UUID |
| **Dec 4, 2026** | Live 3D hand (client view at `/app`, dev pages moved to `/admin`), motion + location calibration, Replay page with camera clips and a sign animator, signs turned into English sentences with a better voice, dark mode, 9 new words and a retrained words model, recording sessions on Dec 2 and Dec 4 |

---

## 3. Hardware and firmware (ESP32 glove)

**Slide points:**
- Arduino Nano ESP32 reads **5 flex sensors + a 9-axis IMU (ICM-20948)**
- Sends everything in **one 56-byte BLE packet at about 50 Hz**
- Firmware recovers by itself when a sensor fails

**Details / speaker notes:**
- **BLE streaming:** I wrote the BLE service the web app and the Pi both connect to. Flex and IMU data go in one packet so the two stay in sync.
- **ADC noise fix:** moved the pinky sensor to pin **D2 (ADC1)**. ADC2 pins are noisy or unusable while the ESP32 radio is on, so the pinky reading was unreliable.
- **IMU robustness:** auto-detects the IMU's I2C address (AD0 = 0 or 1) and reconnects if it drops out.
- **IMU on its own task:** the 9-axis read runs in a separate FreeRTOS task, so a flaky IMU can't stall the BLE stream.
- **Flex dropout bridging:** short dropouts (reading goes to 0 from a loose wire) are filled with the last good value.
- **Finding the glove:** the browser looks for the glove by **service UUID** as well as by name. The name doesn't always fit in the BLE advertisement next to the UUID.
- **Toolchain issue I solved:** the glove has to be built with the `arduino:esp32` core, not `esp32:esp32`. With the wrong core, BLE hangs. I worked out the recovery steps for a bricked board.
- **Test tools:** a 9-axis test sketch (I2C bus scan, tab-aligned output), an I2C wiring check sketch, a two-hand IMU sketch and a browser visualizer for IMU data.

---

## 4. The web app

**Stack:** React + TypeScript + Vite, Web Bluetooth, Supabase (auth + Postgres), hosted on Vercel, ONNX Runtime Web for the ML models.

**Pages I built:**
| Page | What it does |
|---|---|
| **Landing / Login** | Public landing page, Supabase auth, protected routes |
| **Glove** | Connect over Bluetooth, live finger bars, hand diagram, sensor status, one- or two-hand setup |
| **Calibration** | Per-user, per-finger flex calibration (open hand / closed fist), saved to Supabase |
| **Translate** | Live sign recognition: Letters / Words switch, confidence, text-to-speech toggle |
| **Learn** | Practice mode with hints and progress tracking |
| **Collect** | Frame-by-frame recording sessions for building the dataset, uploads to the team dataset |
| **Lab** | Developer tool: virtual glove sliders, prediction breakdown, editable training data, robustness test |
| **Display** | Connects to the Raspberry Pi and shows the signs it recognizes |
| **Live (client view, `/app`)** | The live 3D hand, the recognized signs and the glove connection, nothing technical. No sign-in needed |
| **Replay** | Plays a recorded take from the team dataset through the 3D hand, next to its camera clip; play-all, best take, sign editor |
| **Profile** | User settings |

**Client / admin split:** the public view (`/app`) shows only the 3D hand and what it's signing. Everything technical (Glove, Collect, Lab, Replay, Display) moved under `/admin`. The Bluetooth connection is kept when switching between them.

**Dark mode:** Auto / Light / Dark switch.

**Slide point:** *One web app does everything: set up the glove, calibrate, collect data, translate and practise.*

---

## 4b. The live 3D hand (Dec 4)

**Slide points:**
- A 3D hand (three.js) that moves like the wearer's hand in real time
- Finger curl from the flex sensors; rotation and movement from the 9-axis IMU
- Two views: **body** (hand on a simple figure, so moves like the circle for SORRY read) and **hand** (close-up for fingerspelling)

**Details / speaker notes:**
- Arm IK places the hand at the right spot in front of the body.
- **Motion calibration:** two held poses (hand flat palm down, then hand up facing the screen) tell the app how the IMU sits on this glove, so twists and tilts turn the right way.
- **Location calibration:** hold the hand at five spots (in front, mouth, forehead, chest, side) so the hand knows where it is from how it's turned.
- With no glove connected, the hand idles in a relaxed pose so the page never looks broken.
- Loaded lazily, so only pages that show the hand pay for three.js.

---

## 4c. Replay and the sign animator (Dec 4)

- **Replay page:** feeds a recorded take from Supabase through the same path as live packets, so the 3D hand shows exactly what the glove recorded.
- Uses each session's own calibration (every session's glove fit was different). Falls back to a dataset range (1st/99th percentile, so glitch frames don't stretch it).
- **IMU mounting per session:** the glove was remounted between sessions, so the app works out how the IMU sat in each session from the recordings themselves.
- **Camera clips:** a take can be filmed so the glove data can be checked against what the hand really did. Clips stay on the local machine (they show faces) and are never uploaded.
- **Sign animator:** pose the virtual hand step by step to show what a sign should look like (e.g. DRINK, EAT), next to what the glove recorded.

---

## 5. Calibration

**Problem:** every hand and glove fit is different, and raw flex values differ a lot between people and sessions.

**What I built:**
- A guided calibration flow in which the user opens their hand flat and then makes a fist. Each finger's range is recorded.
- Readings are normalized to a **0–1 bend per finger**, so models see the same scale for any wearer.
- Calibration is stored per user in Supabase. With two gloves, each glove has its own calibration (a Supabase migration I added).
- Models are trained with **per-finger calibration jitter** so they tolerate small calibration differences.

---

## 6. Sign recognition in the browser

**How it changed:**
1. **Hard-coded finger rules** at first. They were brittle.
2. **Nearest-neighbour model trained on recorded samples:** recognized all **24 static letters**.
3. **Smoothing:** a vote over the last **300 ms** stops the letter from flickering.
4. **"Unsure" detection:** when the two closest letters are too alike, the app shows *"E or S?"* instead of guessing wrong. The threshold can be tuned in the Lab.
5. **ONNX models (trained by Krisha) running in the browser:** separate **Letters** and **Words** models. A smaller vocabulary means fewer mix-ups.
6. **Motion letters J and Z:** letters use a 1.25 s window. J/Z replace the start shape typed just before them.
7. **Better word detection (Dec 4):** tilt-range features and motion-dropout repair, done the same way in training, the web app and the Pi. New words: ME, WANT, HUNGRY, HELLO, THANK YOU, SEE YOU, LATER, CALL YOU, SLEEP (NEED and DON'T KNOW left out, too few good takes). Per-sign confidence bars (NO 0.5, ME 0.4) and a 1.5 s break between words.
8. **Signs → English sentences:** ASL order is turned into plain English with a small rule set for the signs the glove knows (`ME WANT EAT` → "I want food.", `WHERE BATHROOM` → "Where is the bathroom?"), then spoken with a better voice.
9. *Tried and reverted (Dec 4):* a faster word reader (1 s break, read after 1.2 s) went from 63% to 98% of back-to-back signs typed first try in held-out tests, but it also removed sentences, so it was rolled back for now.

**Key finding (good slide):**
> The shared team model reached only **~10% accuracy for a new wearer/session**.
> With **2 takes per sign from the wearer**, a per-wearer kNN model trained **in the browser** reached **86–100%**.

- This is the **"Teach your signs"** feature: optional, quick and fully in the browser.
- Lesson: sensor gloves vary a lot by wearer and by how the glove sits, so a little personal calibration data helps more than a lot of other people's data.

---

## 7. Data collection and the team dataset

- **Collect page:** frame-by-frame recording for every sign type, CSV export, IndexedDB autosave so nothing is lost if the tab closes.
- **Team dataset in Supabase:** tables `team_members`, `recording_sessions` and `recordings` with **row-level security**:
  - signed-out visitors see nothing
  - team members can read everything and write only their own rows
- Uploads that fail are retried automatically.
- The Lab can train on the whole team's recordings.
- Flex sensors reading 0 (loose connection) are flagged **during** recording (Krisha added the Collect-page check; I added lost-contact flags on the glove status and bridging in firmware).
- I ran collection sessions on **Nov 13**, **Nov 27**, **Dec 2** and **Dec 4**. The processed dataset now has **579 recordings, 53,643 frames, 15 sessions** (it was 189 / 12,913 / 5 after Nov 27).

---

## 8. Two gloves (two-handed signs)

- Firmware build option `GLOVE_HAND` names the glove **BridgeGlove-L** or **BridgeGlove-R**
- Web app: one-hand / two-hand setup with a **dominant hand**, with a connection and a calibration for each glove
- Two-hand Collect sessions record both hands in every frame
- *Later went back to a single glove for the demo to keep it reliable. The two-glove code path is still there.*

---

## 9. Raspberry Pi integration

- **Display mode:** the web app hands the glove over to the Pi. The browser shows only the signs the Pi sends back.
- Deployed the **words model** on the Pi and set it up to send recognized signs to the web app.
- Same word-model features and motion-dropout repair on the Pi as in the browser, so both give the same answers.
- **Bug I fixed:** the Pi never spoke or sent anything. An extra confirm timer was reset by every empty packet. The recognizer already confirms a sign after **3 agreeing runs**, so I used its output directly. Signs then flowed to the Display page and to text-to-speech.
- Fixed model filename mismatches so the Pi loads the right letters/words model.

**Full pipeline (diagram slide):**
```
Flex sensors + IMU → ESP32 (BLE, 50 Hz) → Browser (calibrate → features → ONNX / kNN → text + speech)
                                         ↘ Raspberry Pi (recognize → speak → send to Display page)
```

---

## 10. Engineering and DevOps

- **Deployment cleanup:** removed **46 unused components and 40 unused packages**, upgraded Vite, `npm audit` clean
- Secrets moved out of the source into env vars (`.env.example`)
- **CI check** that type-checks and builds the frontend on every push
- **GitHub Action** that logs every commit to `COMMIT_LOG.md` (author, date, files changed)
- Vercel SPA rewrite, favicon, page title
- Typed Supabase client generated from the schema

---

## 11. Challenges I hit and how I solved them

| Challenge | Fix |
|---|---|
| Pinky reading noisy when BLE was on | Moved it to an ADC1 pin (D2) |
| BLE hung on the Nano ESP32 | Build with the `arduino:esp32` core; documented recovery steps |
| Flaky IMU froze the whole stream | IMU read on its own task; auto-reconnect |
| Loose flex wires gave zeros | Bridge short dropouts in firmware; flag them in the UI |
| Glove not found by name | Match the BLE service UUID too |
| Letters flickering | 300 ms voting window |
| Wrong guesses on similar letters (E/S) | "Unsure" output instead of a guess |
| Team model ~10% on new wearers | Per-wearer "Teach your signs": 86–100% |
| Pi never spoke | Removed the redundant confirm timer |

---

## 12. What I learned / takeaways

- Hardware data is messy. Most of the work was making the data **reliable** (calibration, dropouts, noise), not the model itself.
- **Personal data beats more data** for wearable sensors.
- A good **developer tool (the Lab page)** made debugging recognition much faster.
- End-to-end integration (glove ↔ browser ↔ Pi) is where many bugs hide, such as timing and naming mismatches.

## 13. Future work

- Bring back two-handed signs with both gloves
- Use the IMU more for motion-based words
- Bigger vocabulary toward full phrase translation (fingerspelling was phase 1)
- Make "Teach your signs" part of onboarding

---

### Numbers to put on slides
- **5** flex sensors + **9-axis** IMU, **56-byte** packet, **~50 Hz**
- **24** static letters, with J/Z as motion letters
- **300 ms** smoothing window, **1.25 s** letter window, **3** agreeing runs to confirm on the Pi
- **579** recordings / **53,643** frames / **15** sessions (as of Dec 4)
- **19** words + REST in the words model; **5** spots in location calibration
- **~10% → 86–100%** with 2 personal takes per sign
- **46** components and **40** packages removed in the cleanup

---
---

# ⭐ 3-MINUTE FINAL VERSION (use this one)

**4 slides, ~45 s each, about 400 words spoken.** Nothing else fits in 3 minutes. Everything below this section is backup for Q&A.

The rule: **one idea per slide, one big visual, very little text.** Leave out the timeline, page lists and DevOps. Bring them up only if asked.

---

### Slide 1: The Glove & the Link (0:00–0:45)
- **On slide:** "Glove → Bluetooth → App" · 5 flex sensors + 9-axis IMU · 50 Hz
- **Visual:** ⭐ labelled photo of the glove + a small pipeline strip across the bottom
- **Script:**
  > "I built the glove's firmware and the whole web app. The glove has five flex sensors and a 9-axis motion sensor on an ESP32. It streams everything over Bluetooth at about 50 times a second. Most of the hardware work was making that stream reliable: moving a sensor off a noisy pin, keeping a flaky IMU from freezing the stream, and filling in readings when a wire comes loose."

### Slide 2: One App for Everything (0:45–1:30)
- **On slide:** Connect · Calibrate · Translate · Learn
- **Visual:** ⭐ 3–4 screenshots in a row: Glove page, Calibration, Translate (and Learn if it fits)
- **Script:**
  > "The web app runs in the browser with no install. You connect the glove over Bluetooth and see every finger live. Then you calibrate it to your hand: open hand, then a fist, so every finger is measured on the same 0-to-1 scale no matter who's wearing it. From there, Translate shows what you're signing as text and can speak it aloud, and Learn lets you practise."

### Slide 3: Building the Dataset (1:30–2:20)
- **On slide:** Collect page · Team dataset in Supabase · **~54,000 frames, 579 recordings, 15 sessions**
- **Visual:** ⭐ Collect page screenshot mid-recording + small Supabase table view
- **Script:**
  > "A model is only as good as its data, so I built the tools we used to collect it. The Collect page records signs frame by frame. It autosaves so nothing is lost, and it can film each take, so we can replay the glove data on a 3D hand next to what the hand really did. Every recording uploads to a shared team dataset in Supabase, where each member can add only their own data. Altogether we collected about 54,000 frames across 15 sessions, and that's the data Krisha will talk about training on."
- *This is a handoff to Krisha. If she presents right after you, end the slide on her name.*

### Slide 4: Connecting the Raspberry Pi (2:20–3:00)
- **On slide:** "Glove → Raspberry Pi → Speech + Display"
- **Visual:** ⭐ photo of the glove + Pi setup, and a Display page screenshot showing signs from the Pi
- **Script:**
  > "Finally, I connected the app to the Raspberry Pi, so the system works without a laptop doing the recognition. In Display mode, the app hands the glove over to the Pi. The Pi speaks each sign out loud and sends it back to show on screen. Getting this working meant tracking down a timing bug: the Pi was recognizing signs but never sending or speaking them, because a timer kept resetting on every empty packet. Once that was fixed, the whole chain worked, from the glove to the Pi to speech. Thank you."
- *No demo here. The demo is a separate part of the presentation.*

---

**Tips for 3 minutes:**
- Practise with a timer. 400 words is about 3 minutes at a normal pace. If you run over, cut the last sentence of slide 1 and the Learn line on slide 2.
- **Model topics belong to Krisha:** training, accuracy, the ~10% → 86–100% result, "Teach your signs", the "unsure" logic. Don't put them on your slides. If asked in Q&A, say "Krisha covered the model" or give a one-line answer.
- The demo is separate, so slide 4 is all talking. If you're short on time, end slide 4 at "…the whole chain worked."
- The ~54,000 frames number is the one to say slowly. It shows how much your tools enabled.
- Keep the long slide plan below as backup slides for Q&A.

**Must-have visuals for the 3-minute version:**
- [ ] Labelled glove photo
- [ ] Glove page, Calibration and Translate screenshots (live glove)
- [ ] Collect page mid-recording + Supabase table view
- [ ] Glove + Raspberry Pi photo, Display page screenshot

---

# Slide Plan (long version, for backup / Q&A)

About **14 slides, ~10–12 minutes** for my part. If time is short, cut the slides marked *(optional)*. ⭐ = must-have visual.

### Slide 1: Title / My Role
- **Title:** "Bridge: Glove, Bluetooth & Web App"
- **On slide:** my name, the one-line role summary (section 1)
- **Visual:** ⭐ hero photo of the glove on a hand
- **Say:** what I owned and how it fits with the rest of the team

### Slide 2: The System at a Glance
- **On slide:** pipeline: Flex + IMU → ESP32 → BLE → Browser / Raspberry Pi → text + speech
- **Visual:** ⭐ system pipeline diagram (redrawn properly) + photo of glove, Pi and laptop together
- **Say:** "Everything I'll show today sits on this path. I built the glove firmware, the Bluetooth link and the whole web app."

### Slide 3: The Glove Hardware
- **On slide:** 5 flex sensors, 9-axis IMU (ICM-20948), Arduino Nano ESP32
- **Visual:** ⭐ labelled close-up of the electronics (arrows to each part)
- **Say:** what each sensor measures (finger bend vs. hand orientation/motion)

### Slide 4: Firmware & Bluetooth
- **On slide:** 56-byte packet, ~50 Hz, flex + IMU in sync; IMU on its own task; dropout bridging; found by service UUID
- **Visual:** packet layout graphic (boxes: 5 flex | accel | gyro | mag) *or* IMU visualizer screenshot (`ESP32/9-axis-test/deep.html`)
- **Say:** reliability first, so one bad sensor can't freeze the stream

### Slide 5: Hardware Problems I Solved *(optional, can merge into 4)*
- **On slide:** pinky noise → ADC1 pin D2 · BLE hangs → `arduino:esp32` core · flaky IMU → auto-reconnect · loose wires → bridge zeros
- **Visual:** photo of the wiring/pinky pin, or a before/after noisy-signal plot
- **Say:** most hardware time went into making the data trustworthy

### Slide 6: The Web App
- **On slide:** React + TypeScript, Web Bluetooth, Supabase, Vercel, ONNX Runtime Web; list of pages
- **Visual:** ⭐ landing page screenshot + a grid of 3–4 small page screenshots
- **Say:** one app does setup, calibration, data collection, translation and practice

### Slide 7: Connecting & Calibrating
- **On slide:** open hand → fist → each finger normalized to 0–1; saved per user; per-glove calibration
- **Visual:** ⭐ Glove page (connected, live finger bars, hand diagram) + ⭐ Calibration flow screenshot
- **Say:** why calibration matters: every hand and glove fit is different

### Slide 8: Live Translation
- **On slide:** Letters / Words modes, 300 ms smoothing, J/Z motion letters, text-to-speech
- **Visual:** ⭐ split photo: hand making a letter | Translate page showing it
- **Say:** walk through what happens between a hand shape and a letter on screen

### Slide 9: Knowing When It's Unsure
- **On slide:** "E or S?" instead of a wrong guess; threshold tunable
- **Visual:** ⭐ screenshot of an "unsure" result
- **Say:** a wrong answer is worse than admitting uncertainty

### Slide 10: Key Finding: Personal Data Wins
- **On slide:** big numbers: **~10% → 86–100%** with just **2 takes per sign**
- **Visual:** ⭐ bar chart (team model vs. personal kNN) + "Teach your signs" screenshot
- **Say:** the shared model didn't generalize to new wearers. A tiny bit of the wearer's own data, trained in the browser in seconds, fixed it. **Spend the most time on this slide.**

### Slide 11: Data Collection & Team Dataset
- **On slide:** Collect page, autosave, upload retries, loose-sensor warnings; Supabase with row-level security; 189 recordings / 12,913 frames / 5 sessions
- **Visual:** Collect page screenshot + Supabase table view
- **Say:** built the tooling the whole team used to build the dataset

### Slide 12: Lab Page (Developer Tool) *(optional)*
- **On slide:** virtual glove sliders, prediction breakdown, editable training data, robustness test
- **Visual:** Lab page screenshot
- **Say:** made debugging recognition much faster without wearing the glove

### Slide 13: Raspberry Pi Integration
- **On slide:** Display mode hands the glove to the Pi; Pi recognizes → speaks → sends to web app; fixed the "Pi never speaks" bug
- **Visual:** Display page screenshot + photo of the Pi setup
- **Say:** the bug story (a confirm timer reset by every empty packet) shows that integration is where bugs hide

### Slide 14: Demo
- **Visual:** ⭐ 10–15 s video: fingerspelling a word → letters on screen → spoken aloud
- **Say:** little to say, let the video run (have a backup recording if doing it live)

### Slide 15: Lessons & Future Work
- **On slide:** hardware data is messy · personal data beats more data · good dev tools pay off · next: two-handed signs, more IMU use, phrases
- **Visual:** none, or a small photo of both gloves
- **Say:** wrap up, then hand off to the next speaker / questions

### Backup slides (after Q&A, only if asked)
- Engineering/DevOps cleanup (section 10)
- Full challenges table (section 11)
- Timeline (section 2)
- Two-glove support (section 8)

---

# Photo & Screenshot Checklist

### Photos (take with the real hardware)
- [ ] ⭐ Glove on a hand, clean background (Slide 1)
- [ ] ⭐ Close-up of electronics for labelling (Slide 3)
- [ ] ⭐ Glove + Raspberry Pi + laptop together (Slide 2 / 13)
- [ ] Wiring / pinky on pin D2 (Slide 5)
- [ ] Left + right gloves side by side (Slide 15 / backup)
- [ ] ⭐ Hand making a letter, for the split shot (Slide 8)

### App screenshots (glove connected, live data)
- [ ] ⭐ Landing page (Slide 6)
- [ ] ⭐ Glove page: connected, finger bars, hand diagram (Slide 7)
- [ ] ⭐ Calibration flow mid-step (Slide 7)
- [ ] ⭐ Translate page recognizing a letter (Slide 8)
- [ ] ⭐ "Unsure" result, e.g. "E or S?" (Slide 9)
- [ ] ⭐ "Teach your signs" (Slide 10)
- [ ] Collect page during a session (Slide 11)
- [ ] Lab page (Slide 12)
- [ ] Display page showing signs from the Pi (Slide 13)
- [ ] Live 3D hand (`/app`), body and hand views, with the glove on
- [ ] Replay page with a camera clip playing next to the 3D hand

### Diagrams / charts (make these)
- [ ] ⭐ System pipeline diagram (Slide 2)
- [ ] BLE packet layout (Slide 4)
- [ ] ⭐ Accuracy bar chart: ~10% vs 86–100% (Slide 10)
- [ ] IMU visualizer screenshot, `ESP32/9-axis-test/deep.html` (Slide 4)
- [ ] Supabase table view (Slide 11)

### Video
- [ ] ⭐ 10–15 s demo: fingerspelling → on screen → spoken (Slide 14), plus a backup copy

**Note:** older screenshots (landing, login, Collect, Lab) are in `.bunshin/captures/`. Check they match the current design before using them. Translate/Glove/Calibration need fresh shots with a live glove.
