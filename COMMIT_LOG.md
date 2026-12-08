# Commit Log

Automatically updated by the `commit-log` GitHub Action on every push to `main`. Newest first.

### 2026-12-08 12:20 — Stuti Pandya · [`3026760`](https://github.com/stupnd/Bridge/commit/30267605294059ab88350d86d5005488047d5349) · pushed by @stupnd

**Retrain word model, drop right-hand models, app updates, add course docs**

Files changed (41):
- `ESP32/9-axis-test/deep.html` (+95 / −0)
- `RaspPi/rasppi-test/models/model_meta_words.json` (+36 / −38)
- `RaspPi/rasppi-test/models/sign_model_words.onnx` (binary)
- `documentation/CEG4912_Project_Report_Group_4.pdf` (binary)
- `documentation/CEG4913_Midterm_Pres_updated copy.pptx` (binary)
- `documentation/CEG4913_Midterm_Pres_updated.pdf` (binary)
- `documentation/CEG_4912_4913_Final_Report_Marking_Scheme.pdf` (binary)
- `documentation/CEG_4912_4913_Final_Report_Template.pdf` (binary)
- `documentation/CEG_4912_Group4_Final_Slide_Deck.pptx` (binary)
- `documentation/Midterm Report - Bridge (2).pdf` (binary)
- `documentation/Midterm Report - Bridge.docx` (binary)
- `documentation/app-and-ci-script.md` (+105 / −0)
- `documentation/bridge-system-guide.html` (+685 / −0)
- `documentation/courseOutline.pdf` (binary)
- `documentation/lecture1_introCourse.pdf` (binary)
- `documentation/lecture2_engPracticeDesign.pdf` (binary)
- `documentation/lecture3_hwSwCoDesign.pdf` (binary)
- `documentation/lecture4_sensorNetworks.pdf` (binary)
- `frontend/src/app/data/sign_model_letters_R.onnx` (binary)
- `frontend/src/app/data/sign_model_meta_letters_R.json` (+0 / −313)
- `frontend/src/app/data/sign_model_meta_words.json` (+36 / −38)
- `frontend/src/app/data/sign_model_meta_words_R.json` (+0 / −287)
- `frontend/src/app/data/sign_model_words.onnx` (binary)
- `frontend/src/app/data/sign_model_words_R.onnx` (binary)
- `frontend/src/app/lib/aslWords.ts` (+1 / −5)
- `frontend/src/app/lib/gloveModel.ts` (+24 / −33)
- `frontend/src/app/lib/personalSigns.ts` (+59 / −15)
- `frontend/src/app/lib/sentence.ts` (+17 / −0)
- `frontend/src/app/lib/useSignReader.ts` (+9 / −37)
- `frontend/src/app/pages/Live.tsx` (+8 / −19)
- `frontend/src/app/pages/Translate.tsx` (+42 / −7)
- `ml/models/model_meta_letters_R.json` (+0 / −313)
- `ml/models/model_meta_words.json` (+36 / −38)
- `ml/models/model_meta_words_R.json` (+0 / −287)
- `ml/models/sign_model_letters_R.onnx` (binary)
- `ml/models/sign_model_words.onnx` (binary)
- `ml/models/sign_model_words_R.onnx` (binary)
- `ml/report_letters_R.md` (+0 / −153)
- `ml/report_words.md` (+37 / −38)
- `ml/report_words_R.md` (+0 / −133)
- `ml/train.py` (+6 / −28)

### 2026-12-07 01:26 — Gauthier-Balemba · [`5affd30`](https://github.com/stupnd/Bridge/commit/5affd3010805058e6b7769b656d5d8dd11e3873b) · pushed by @Gauthier-Balemba

**IMU was supposed to be used, but we didn't need it anymore**

Files changed (1):
- `RaspPi/rasppi-test/modules/IMU.md` (+106 / −0)

### 2026-12-06 21:32 — Stuti Pandya · [`93fedb9`](https://github.com/stupnd/Bridge/commit/93fedb9f5d57463a33b4c9b191e71cfcca90068a) · pushed by @stupnd

**User-facing app with admin mode, Learn words and search, Expand vocab**

- Login only: the site opens on sign-in, then Live; no landing page or client/admin split
- Menu for everyone: Live, Learn, Expand vocab, Account; admin mode (switched on in
  Account) adds Translate, Glove, Display and Tools
- Account: glove card with connect and calibrate again, admin mode switch, words
  progress; training samples card removed
- Learn: the 19 words with handshapes from the team's recordings, live word practice
  with the word model, and a sign search with dictionary links
- Expand vocab: add your own signs and record takes so Live recognizes them
- Calibration offered in place instead of sending users to the Glove page
- 3D hand fingers in the same vivid colours as the Learn diagrams
- Display shows only the word (drops the raw glove packet the Pi sends first)
- ME on its own now shows as "Me." instead of nothing
- Architecture diagram page (documentation/architecture.html)

Files changed (32):
- `documentation/architecture.html` (+251 / −0)
- `frontend/.gitignore` (+7 / −0)
- `frontend/src/app/components/AdminRoute.tsx` (+7 / −0)
- `frontend/src/app/components/Calibration.tsx` (+25 / −0)
- `frontend/src/app/components/ClientLayout.tsx` (+0 / −65)
- `frontend/src/app/components/GloveStatus.tsx` (+4 / −1)
- `frontend/src/app/components/Layout.tsx` (+42 / −27)
- `frontend/src/app/components/LearnWords.tsx` (+236 / −0)
- `frontend/src/app/components/LiveHandPanel.tsx` (+1 / −1)
- `frontend/src/app/components/SignSearch.tsx` (+142 / −0)
- `frontend/src/app/components/YourWords.tsx` (+171 / −0)
- `frontend/src/app/components/common.tsx` (+2 / −2)
- `frontend/src/app/components/hand3d/HandModel.tsx` (+42 / −17)
- `frontend/src/app/components/landing/Pipeline.tsx` (+0 / −112)
- `frontend/src/app/components/landing/SpellingHand.tsx` (+0 / −169)
- `frontend/src/app/components/landing/TryGlove.tsx` (+0 / −106)
- `frontend/src/app/content/landing.ts` (+0 / −159)
- `frontend/src/app/context/PiContext.tsx` (+13 / −1)
- `frontend/src/app/context/SensorContext.tsx` (+2 / −2)
- `frontend/src/app/lib/adminMode.ts` (+38 / −0)
- `frontend/src/app/lib/aslWords.ts` (+135 / −0)
- `frontend/src/app/lib/customWords.ts` (+40 / −0)
- `frontend/src/app/lib/sentence.ts` (+2 / −0)
- `frontend/src/app/lib/useSignReader.ts` (+2 / −2)
- `frontend/src/app/pages/Landing.tsx` (+0 / −263)
- `frontend/src/app/pages/Learn.tsx` (+30 / −11)
- `frontend/src/app/pages/Live.tsx` (+3 / −3)
- `frontend/src/app/pages/Login.tsx` (+5 / −10)
- `frontend/src/app/pages/MyWords.tsx` (+15 / −0)
- `frontend/src/app/pages/Profile.tsx` (+60 / −15)
- `frontend/src/app/pages/Replay.tsx` (+1 / −1)
- `frontend/src/app/routes.tsx` (+25 / −35)

### 2026-12-06 13:08 — Stuti Pandya · [`802e9b0`](https://github.com/stupnd/Bridge/commit/802e9b0a17b948c934b658ff632aec0f747203f4) · pushed by @stupnd

**Lock to one left glove, steadier 3D hand, UI cleanup, offline model test**

- Fix wrong recognitions: the app defaulted to the right hand and ran the mirrored
  model on left-glove data; setup is now fixed to one left glove
- 3D hand: steadier orientation filter, adaptive smoothing, better framing and
  arm, nicer hand model
- Tools menu (Collect, Lab, Replay), scroll to top on page change, no wrapped
  buttons, clearer Translate hints, plain-language motion card
- Simulate glove toggle on the Glove page, kept after a reload
- ml/evaluate.py: test the models on a person or session they never saw
- Update Stuti's contributions doc

Files changed (14):
- `documentation/stuti-contributions.md` (+47 / −7)
- `frontend/src/app/components/ClientLayout.tsx` (+5 / −1)
- `frontend/src/app/components/DataCollector.tsx` (+2 / −6)
- `frontend/src/app/components/Layout.tsx` (+88 / −7)
- `frontend/src/app/components/common.tsx` (+2 / −44)
- `frontend/src/app/components/hand3d/HandModel.tsx` (+69 / −29)
- `frontend/src/app/components/hand3d/LiveHand.tsx` (+121 / −30)
- `frontend/src/app/context/SensorContext.tsx` (+33 / −0)
- `frontend/src/app/lib/gloveSimulator.ts` (+12 / −9)
- `frontend/src/app/lib/handPose.ts` (+22 / −8)
- `frontend/src/app/lib/hands.ts` (+8 / −16)
- `frontend/src/app/pages/Glove.tsx` (+46 / −17)
- `frontend/src/app/pages/Translate.tsx` (+10 / −2)
- `ml/evaluate.py` (+129 / −0)

### 2026-12-04 11:48 — Stuti Pandya · [`344055f`](https://github.com/stupnd/Bridge/commit/344055fb3663727bc993e8e08b7e2bb93ed06fb8) · pushed by @stupnd

**Revert "Faster word reading, Display shows the Pi's glove reading, no sentences"**

This reverts commit c868537e787feca02d7118442fb3e6acb5b83401.

Files changed (9):
- `RaspPi/rasppi-test/sign_model.py` (+3 / −8)
- `frontend/src/app/context/PiContext.tsx` (+6 / −9)
- `frontend/src/app/lib/gloveModel.ts` (+7 / −13)
- `frontend/src/app/lib/piMessage.ts` (+0 / −27)
- `frontend/src/app/lib/sentence.ts` (+200 / −0)
- `frontend/src/app/lib/speech.ts` (+1 / −1)
- `frontend/src/app/lib/useSignReader.ts` (+35 / −3)
- `frontend/src/app/pages/Display.tsx` (+3 / −31)
- `frontend/src/app/pages/Live.tsx` (+20 / −8)

### 2026-12-04 11:38 — Cake · [`6e0b3c0`](https://github.com/stupnd/Bridge/commit/6e0b3c0889769018d8781978e2b8682284417160) · pushed by @TheCakeOfTruth

**Added announcements for rasppi online and connected**

Files changed (2):
- `RaspPi/rasppi-test/main.py` (+10 / −1)
- `RaspPi/rasppi-test/modules/bluetooth.py` (+3 / −1)

### 2026-12-04 11:37 — Stuti Pandya · [`c868537`](https://github.com/stupnd/Bridge/commit/c868537e787feca02d7118442fb3e6acb5b83401) · pushed by @stupnd

**Faster word reading, Display shows the Pi's glove reading, no sentences**

- Words: 1 s break after each word and reading starts after 1.2 s of
  data (was 1.5 s and 2 s); signs signed back to back went from 63% to
  98% typed on the first try in held-out tests. Same on the Pi.
- Display page reads the Pi's message as the glove packet plus the word
  and shows the finger and motion readings the sign was recognized on
- Sentence building removed: each word is shown and spoken right away

Files changed (9):
- `RaspPi/rasppi-test/sign_model.py` (+8 / −3)
- `frontend/src/app/context/PiContext.tsx` (+9 / −6)
- `frontend/src/app/lib/gloveModel.ts` (+13 / −7)
- `frontend/src/app/lib/piMessage.ts` (+27 / −0)
- `frontend/src/app/lib/sentence.ts` (+0 / −200)
- `frontend/src/app/lib/speech.ts` (+1 / −1)
- `frontend/src/app/lib/useSignReader.ts` (+3 / −35)
- `frontend/src/app/pages/Display.tsx` (+31 / −3)
- `frontend/src/app/pages/Live.tsx` (+8 / −20)

### 2026-12-04 11:16 — Stuti Pandya · [`08beeb8`](https://github.com/stupnd/Bridge/commit/08beeb848a84ed9f09f37eb7300131670c411663) · pushed by @stupnd

**Live 3D hand, sentences, dark mode and better word detection**

- Client view (/app) and admin split; 3D hand with arm IK, motion and
  location calibration on every glove page; Replay page with video,
  play-all, best take, sign editor and keyframe animator
- Words model: tilt-range features, motion-dropout repair (same in
  training, web app and Pi), new signs (ME, WANT, HUNGRY, HELLO,
  THANK YOU, SEE YOU, LATER, CALL YOU, SLEEP); NEED and DON'T KNOW
  left out; per-sign bars NO 0.5, ME 0.4; 1.5 s break between words
- Signs become English sentences, spoken with a better voice
- Dark mode (Auto / Light / Dark)
- New recordings (Dec 2 and Dec 4); videos stay local (gitignored)

Files changed (107):
- `.gitignore` (+3 / −0)
- `ESP32/esp32/esp32.ino` (+27 / −3)
- `RaspPi/rasppi-test/features.py` (+57 / −1)
- `RaspPi/rasppi-test/main.py` (+12 / −2)
- `RaspPi/rasppi-test/models/calibration.json` (+11 / −11)
- `RaspPi/rasppi-test/models/model_meta_words.json` (+92 / −59)
- `RaspPi/rasppi-test/models/sign_model_words.onnx` (binary)
- `RaspPi/rasppi-test/sign_model.py` (+25 / −2)
- `data_collected/processed/frames.csv` (+24394 / −0)
- `data_collected/processed/samples.csv` (+202 / −0)
- `data_collected/processed/sessions.csv` (+7 / −0)
- `data_collected/raw/asl-calibration-2026-12-02T22-29-42-763Z.csv` (+6 / −0)
- `data_collected/raw/asl-calibration-2026-12-02T22-36-27-512Z.csv` (+2 / −0)
- `data_collected/raw/asl-calibration-2026-12-02T23-02-43-410Z.csv` (+2 / −0)
- `data_collected/raw/asl-calibration-2026-12-04T13-13-42-404Z.csv` (+2 / −0)
- `data_collected/raw/asl-calibration-2026-12-04T13-45-23-585Z.csv` (+2 / −0)
- `data_collected/raw/asl-calibration-2026-12-04T14-58-50-218Z.csv` (+3 / −0)
- `data_collected/raw/asl-calibration-2026-12-04T15-35-56-309Z.csv` (+2 / −0)
- `data_collected/raw/asl-frames-2026-12-02T22-29-42-763Z.csv` (+9711 / −0)
- `data_collected/raw/asl-frames-2026-12-02T22-36-27-512Z.csv` (+4741 / −0)
- `data_collected/raw/asl-frames-2026-12-02T23-02-43-410Z.csv` (+1455 / −0)
- `data_collected/raw/asl-frames-2026-12-04T13-13-42-404Z.csv` (+1087 / −0)
- `data_collected/raw/asl-frames-2026-12-04T13-45-23-585Z.csv` (+850 / −0)
- `data_collected/raw/asl-frames-2026-12-04T14-58-50-218Z.csv` (+12966 / −0)
- `data_collected/raw/asl-frames-2026-12-04T15-35-56-309Z.csv` (+3041 / −0)
- `documentation/stuti-contributions.md` (+367 / −0)
- `frontend/index.html` (+9 / −0)
- `frontend/localRecordings.ts` (+219 / −0)
- `frontend/package-lock.json` (+292 / −3)
- `frontend/package.json` (+3 / −0)
- `frontend/src/app/components/Calibration.tsx` (+7 / −4)
- `frontend/src/app/components/ClientLayout.tsx` (+61 / −0)
- `frontend/src/app/components/DataCollector.tsx` (+240 / −112)
- `frontend/src/app/components/GloveStatus.tsx` (+18 / −10)
- `frontend/src/app/components/HandDiagram.tsx` (+3 / −3)
- `frontend/src/app/components/Layout.tsx` (+31 / −13)
- `frontend/src/app/components/LiveHandPanel.tsx` (+144 / −0)
- `frontend/src/app/components/LocationCalibration.tsx` (+104 / −0)
- `frontend/src/app/components/MotionCalibration.tsx` (+118 / −0)
- `frontend/src/app/components/SignAnimator.tsx` (+261 / −0)
- `frontend/src/app/components/SpeakToggle.tsx` (+22 / −0)
- `frontend/src/app/components/TeachHand.tsx` (+1 / −1)
- `frontend/src/app/components/TeachSigns.tsx` (+1 / −1)
- `frontend/src/app/components/ThemeToggle.tsx` (+24 / −0)
- `frontend/src/app/components/common.tsx` (+54 / −9)
- `frontend/src/app/components/hand3d/HandModel.tsx` (+196 / −0)
- `frontend/src/app/components/hand3d/LiveHand.tsx` (+475 / −0)
- `frontend/src/app/components/landing/SpellingHand.tsx` (+2 / −2)
- `frontend/src/app/context/SensorContext.tsx` (+426 / −114)
- `frontend/src/app/data/sign_model_letters.onnx` (binary)
- `frontend/src/app/data/sign_model_letters_R.onnx` (binary)
- `frontend/src/app/data/sign_model_meta_letters.json` (+236 / −3)
- `frontend/src/app/data/sign_model_meta_letters_R.json` (+313 / −0)
- `frontend/src/app/data/sign_model_meta_words.json` (+226 / −5)
- `frontend/src/app/data/sign_model_meta_words_R.json` (+287 / −0)
- `frontend/src/app/data/sign_model_words.onnx` (binary)
- `frontend/src/app/data/sign_model_words_R.onnx` (binary)
- `frontend/src/app/lib/collectData.ts` (+29 / −10)
- `frontend/src/app/lib/fingers.ts` (+1 / −1)
- `frontend/src/app/lib/flexCalibrationStorage.ts` (+28 / −31)
- `frontend/src/app/lib/gloveModel.ts` (+95 / −20)
- `frontend/src/app/lib/handLocation.ts` (+88 / −0)
- `frontend/src/app/lib/handPose.ts` (+331 / −0)
- `frontend/src/app/lib/hands.ts` (+52 / −0)
- `frontend/src/app/lib/mountEstimate.ts` (+83 / −0)
- `frontend/src/app/lib/personalSigns.ts` (+4 / −1)
- `frontend/src/app/lib/sentence.ts` (+200 / −0)
- `frontend/src/app/lib/signFeatures.ts` (+71 / −3)
- `frontend/src/app/lib/signPoses.ts` (+203 / −0)
- `frontend/src/app/lib/signScripts.ts` (+149 / −0)
- `frontend/src/app/lib/speech.ts` (+91 / −0)
- `frontend/src/app/lib/takeVideo.ts` (+108 / −0)
- `frontend/src/app/lib/teamRecordings.ts` (+6 / −0)
- `frontend/src/app/lib/theme.ts` (+61 / −0)
- `frontend/src/app/lib/useSignReader.ts` (+116 / −0)
- `frontend/src/app/pages/Display.tsx` (+8 / −0)
- `frontend/src/app/pages/Glove.tsx` (+132 / −82)
- `frontend/src/app/pages/Lab.tsx` (+5 / −4)
- `frontend/src/app/pages/Landing.tsx` (+8 / −4)
- `frontend/src/app/pages/Learn.tsx` (+1 / −1)
- `frontend/src/app/pages/Live.tsx` (+155 / −0)
- `frontend/src/app/pages/Login.tsx` (+3 / −3)
- `frontend/src/app/pages/Profile.tsx` (+1 / −1)
- `frontend/src/app/pages/Replay.tsx` (+623 / −0)
- `frontend/src/app/pages/Translate.tsx` (+21 / −8)
- `frontend/src/app/routes.tsx` (+53 / −22)
- `frontend/src/database.types.ts` (+6 / −0)
- `frontend/src/styles/theme.css` (+38 / −0)
- `frontend/vite.config.ts` (+4 / −1)
- `ml/features.py` (+57 / −1)
- `ml/models/model_meta.json` (+103 / −59)
- `ml/models/model_meta_letters.json` (+80 / −51)
- `ml/models/model_meta_letters_R.json` (+313 / −0)
- `ml/models/model_meta_words.json` (+92 / −59)
- `ml/models/model_meta_words_R.json` (+287 / −0)
- `ml/models/sign_model.onnx` (binary)
- `ml/models/sign_model_letters.onnx` (binary)
- `ml/models/sign_model_letters_R.onnx` (binary)
- `ml/models/sign_model_words.onnx` (binary)
- `ml/models/sign_model_words_R.onnx` (binary)
- `ml/report.md` (+56 / −43)
- `ml/report_letters.md` (+38 / −26)
- `ml/report_letters_R.md` (+153 / −0)
- `ml/report_words.md` (+46 / −40)
- `ml/report_words_R.md` (+133 / −0)
- `ml/train.py` (+56 / −14)
- `supabase/migrations/20261201120000_two_glove_sessions.sql` (+12 / −0)

### 2026-12-04 10:47 — Cake · [`40e4676`](https://github.com/stupnd/Bridge/commit/40e4676340b2480520bc841b675ca73b0b4b3da4) · pushed by @TheCakeOfTruth

**Merge branch 'main' of https://github.com/stupnd/Bridge**

Files changed (1):
- `COMMIT_LOG.md` (+7 / −0)

### 2026-12-04 10:47 — Cake · [`8969823`](https://github.com/stupnd/Bridge/commit/89698238f063444948a4fefae5c080054bf71df3) · pushed by @TheCakeOfTruth

**Improve BLE connectivity on the Raspberry Pi, changed the TTS voice**

Files changed (7):
- `RaspPi/rasppi-test/main.py` (+5 / −18)
- `RaspPi/rasppi-test/modules/bluetooth.py` (+149 / −21)
- `RaspPi/rasppi-test/modules/tts.py` (+6 / −0)
- `RaspPi/rasppi-test/tts-model/en_US-amy-medium.onnx` (binary)
- `RaspPi/rasppi-test/tts-model/en_US-amy-medium.onnx.json` (+0 / −493)
- `RaspPi/rasppi-test/tts-model/en_US-bryce-medium.onnx` (binary)
- `RaspPi/rasppi-test/tts-model/en_US-bryce-medium.onnx.json` (+502 / −0)

### 2026-12-02 17:30 — Cake · [`07f4380`](https://github.com/stupnd/Bridge/commit/07f43800cee7ab60a0219b271bbec31a82a4bfa4) · pushed by @TheCakeOfTruth

**Increased confidence requirement for 'no'**

Files changed (1):
- `RaspPi/rasppi-test/sign_model.py` (+123 / −26)

### 2026-12-02 17:08 — Stuti Pandya · [`6c4d25c`](https://github.com/stupnd/Bridge/commit/6c4d25c13d4c12b095ada4320db862ae9365ae26) · pushed by @stupnd

**Pi: send and speak each sign the recognizer confirms**

recognizer.push() already confirms a sign (3 agreeing runs) and returns it
once, then None on every other packet. The extra confirm timer in main.py was
reset by that next None, so nothing was ever transmitted to the Display page
or spoken. Use push()'s output directly, keeping the [recognition]/[BLE]/[TTS]
logging.
Also name the Pi's words model files sign_model_words.onnx and
model_meta_words.json, which is what sign_model.py loads.

Files changed (5):
- `RaspPi/rasppi-test/main.py` (+12 / −64)
- `RaspPi/rasppi-test/models/model_meta.json` (+0 / −248)
- `RaspPi/rasppi-test/models/model_meta_words.json` (+248 / −0)
- `RaspPi/rasppi-test/models/sign_model.onnx` (binary)
- `RaspPi/rasppi-test/models/sign_model_words.onnx` (binary)

### 2026-12-02 16:55 — Cake · [`ef56d22`](https://github.com/stupnd/Bridge/commit/ef56d22c89908e88c390f81db48b41f25babae28) · pushed by @TheCakeOfTruth

**Live debug**

Files changed (2):
- `RaspPi/rasppi-test/main.py` (+67 / −25)
- `RaspPi/rasppi-test/sign_model.py` (+3 / −5)

### 2026-12-02 16:37 — Stuti Pandya · [`106db8d`](https://github.com/stupnd/Bridge/commit/106db8d209abbe23085ffe1271bd764d3d1db548) · pushed by @stupnd

**Merge branch 'feature/ui-redesign'**

Files changed (94):
- `.gitignore` (+5 / −2)
- `Body Unit/Belt Mount - Prototype 1.3mf` (binary)
- `Body Unit/Belt Mount - Prototype 1.STL` (binary)
- `Body Unit/Belt Mount - Prototype 2.SLDPRT` (binary)
- `Body Unit/Belt Mount - Prototype 2.STL` (binary)
- `COMMIT_LOG.md` (+399 / −0)
- `ESP32/esp32/esp32.ino` (+124 / −37)
- `ESP32/test_script.py` (+1 / −1)
- `RaspPi/Raspberry Pi Setup/Instructions.docx` (binary)
- `RaspPi/package-export.txt` (+13 / −4)
- `RaspPi/rasppi-test/features.py` (+112 / −0)
- `RaspPi/rasppi-test/main.py` (+109 / −11)
- `RaspPi/rasppi-test/models/calibration.json` (+18 / −0)
- `RaspPi/rasppi-test/models/model_meta.json` (+248 / −0)
- `RaspPi/rasppi-test/models/sign_model.onnx` (binary)
- `RaspPi/rasppi-test/modules/bluetooth.py` (+64 / −6)
- `RaspPi/rasppi-test/requirements.txt` (binary)
- `RaspPi/rasppi-test/sign_model.py` (+92 / −0)
- `RaspPi/rasppi-test/tts-model/en_US-amy-medium.onnx` (binary)
- `RaspPi/rasppi-test/tts-model/en_US-amy-medium.onnx.json` (+493 / −0)
- `data_collected/README.md` (+5 / −4)
- `data_collected/processed/frames.csv` (+24937 / −0)
- `data_collected/processed/samples.csv` (+330 / −0)
- `data_collected/processed/sessions.csv` (+6 / −0)
- `data_collected/raw/asl-calibration-2026-11-27T16-25-26-666Z.csv` (+3 / −0)
- `data_collected/raw/asl-calibration-2026-11-27T17-15-45-673Z.csv` (+4 / −0)
- `data_collected/raw/asl-calibration-2026-11-27T17-28-38-256Z.csv` (+4 / −0)
- `data_collected/raw/asl-calibration-2026-11-27T17-46-14-195Z.csv` (+4 / −0)
- `data_collected/raw/asl-calibration-2026-12-01T18-35-31-123Z.csv` (+2 / −0)
- `data_collected/raw/asl-calibration-2026-12-01T19-12-44-807Z.csv` (+2 / −0)
- `data_collected/raw/asl-calibration-2026-12-01T20-33-46-109Z.csv` (+2 / −0)
- `data_collected/raw/asl-frames-2026-11-27T16-25-26-666Z.csv` (+647 / −0)
- `data_collected/raw/asl-frames-2026-11-27T17-15-45-673Z.csv` (+8138 / −0)
- `data_collected/raw/asl-frames-2026-11-27T17-28-38-256Z.csv` (+8602 / −0)
- `data_collected/raw/asl-frames-2026-11-27T17-46-14-195Z.csv` (+8602 / −0)
- `data_collected/raw/asl-frames-2026-12-01T18-35-31-123Z.csv` (+4500 / −0)
- `data_collected/raw/asl-frames-2026-12-01T19-12-44-807Z.csv` (+6409 / −0)
- `data_collected/raw/asl-frames-2026-12-01T20-33-46-109Z.csv` (+5430 / −0)
- `frontend/package-lock.json` (+125 / −0)
- `frontend/package.json` (+1 / −0)
- `frontend/src/app/components/Calibration.tsx` (+20 / −3)
- `frontend/src/app/components/DataCollector.tsx` (+38 / −46)
- `frontend/src/app/components/GloveStatus.tsx` (+4 / −3)
- `frontend/src/app/components/Layout.tsx` (+7 / −4)
- `frontend/src/app/components/MotionLab.tsx` (+4 / −8)
- `frontend/src/app/components/PiStatus.tsx` (+24 / −0)
- `frontend/src/app/components/TeachSigns.tsx` (+182 / −0)
- `frontend/src/app/components/common.tsx` (+41 / −0)
- `frontend/src/app/content/roadmap.ts` (+0 / −360)
- `frontend/src/app/context/PiContext.tsx` (+155 / −0)
- `frontend/src/app/context/SensorContext.tsx` (+50 / −28)
- `frontend/src/app/data/sign_model_letters.onnx` (binary)
- `frontend/src/app/data/sign_model_meta_letters.json` (+74 / −0)
- `frontend/src/app/data/sign_model_meta_words.json` (+60 / −0)
- `frontend/src/app/data/sign_model_words.onnx` (binary)
- `frontend/src/app/lib/collectData.ts` (+17 / −0)
- `frontend/src/app/lib/fingers.ts` (+1 / −0)
- `frontend/src/app/lib/flexCalibrationStorage.ts` (+24 / −6)
- `frontend/src/app/lib/gloveModel.ts` (+179 / −0)
- `frontend/src/app/lib/imu.ts` (+41 / −8)
- `frontend/src/app/lib/personalSigns.ts` (+264 / −0)
- `frontend/src/app/lib/signFeatures.ts` (+87 / −0)
- `frontend/src/app/lib/signText.ts` (+6 / −0)
- `frontend/src/app/pages/Display.tsx` (+193 / −0)
- `frontend/src/app/pages/Glove.tsx` (+14 / −1)
- `frontend/src/app/pages/Todo.tsx` (+0 / −147)
- `frontend/src/app/pages/Translate.tsx` (+187 / −92)
- `frontend/src/app/routes.tsx` (+7 / −3)
- `ml/README.md` (+55 / −0)
- `ml/features.py` (+112 / −0)
- `ml/live_sim.py` (+86 / −0)
- `ml/models/calibration.json` (+18 / −0)
- `ml/models/model_meta.json` (+296 / −0)
- `ml/models/model_meta_letters.json` (+278 / −0)
- `ml/models/model_meta_words.json` (+248 / −0)
- `ml/models/sign_model.onnx` (binary)
- `ml/models/sign_model_letters.onnx` (binary)
- `ml/models/sign_model_words.onnx` (binary)
- `ml/prepare_data.py` (+92 / −0)
- `ml/replay.py` (+56 / −0)
- `ml/report.md` (+149 / −0)
- `ml/report_letters.md` (+139 / −0)
- `ml/report_words.md` (+125 / −0)
- `ml/requirements.txt` (+6 / −0)
- `ml/sign_model.py` (+92 / −0)
- `ml/train.py` (+502 / −0)
- `report documentation/data-collection-plan.md` (+191 / −0)
- `report documentation/data-quality-and-cleaning.md` (+199 / −0)
- `report documentation/ml-sign-model-approach.md` (+178 / −0)
- `report documentation/model-retraining-2026-11-29.md` (+165 / −0)
- `report documentation/pi-calibration-problem.md` (+140 / −0)
- `report documentation/pi-first-test-debugging.md` (+80 / −0)
- `report documentation/pi-model-deployment.md` (+292 / −0)
- `report documentation/sign-recognition-on-pi.md` (+181 / −0)

### 2026-12-02 16:37 — Stuti Pandya · [`eb3dc60`](https://github.com/stupnd/Bridge/commit/eb3dc601d3a7298aaf5f70344c543b27cce5cdf7) · pushed by @stupnd

**Merge main: Pi speech output; keep the BridgeGlove name**

Files changed (5):
- `.gitignore` (+0 / −2)
- `COMMIT_LOG.md` (+42 / −0)
- `RaspPi/rasppi-test/main.py` (+76 / −20)
- `RaspPi/rasppi-test/tts-model/en_US-amy-medium.onnx` (binary)
- `RaspPi/rasppi-test/tts-model/en_US-amy-medium.onnx.json` (+493 / −0)

### 2026-12-02 16:37 — Stuti Pandya · [`265d748`](https://github.com/stupnd/Bridge/commit/265d7482fbfe8daa8fcbe525b20771939925c674) · pushed by @stupnd

**Letters/words models, Pi display mode, back to one glove**

- Translate: Letters / Words switch, each with its own model (a smaller
  vocabulary is confused less); trained with per-finger calibration jitter
  and Krisha's second words session. Letters use a 1.25 s window; J/Z
  replace the start shape typed just before them
- Teach your signs: optional per-wearer recognizer trained in the browser
- Display page: connects to the Raspberry Pi and shows only the signs it
  sends; releases the glove so the Pi can connect to it
- Pi: words model deployed, sends recognized signs to the web app
- Firmware: 9-axis sensor read on its own task so a flaky sensor can't stall
  the BLE stream; one glove named BridgeGlove
- Back to a single glove everywhere (web app, Collect data, Pi)
- Motion-sensor status only goes off after 1 s, so blips don't flicker

Files changed (43):
- `ESP32/esp32/esp32.ino` (+50 / −39)
- `ESP32/test_script.py` (+1 / −1)
- `RaspPi/rasppi-test/main.py` (+4 / −12)
- `RaspPi/rasppi-test/models/model_meta.json` (+70 / −118)
- `RaspPi/rasppi-test/models/sign_model.onnx` (binary)
- `RaspPi/rasppi-test/sign_model.py` (+3 / −1)
- `frontend/src/app/components/Calibration.tsx` (+4 / −7)
- `frontend/src/app/components/DataCollector.tsx` (+111 / −175)
- `frontend/src/app/components/GloveStatus.tsx` (+9 / −17)
- `frontend/src/app/components/Layout.tsx` (+7 / −3)
- `frontend/src/app/components/PiStatus.tsx` (+24 / −0)
- `frontend/src/app/components/TeachSigns.tsx` (+182 / −0)
- `frontend/src/app/components/common.tsx` (+5 / −50)
- `frontend/src/app/context/PiContext.tsx` (+155 / −0)
- `frontend/src/app/context/SensorContext.tsx` (+122 / −269)
- `frontend/src/app/data/sign_model.onnx` (binary)
- `frontend/src/app/data/sign_model_letters.onnx` (binary)
- `frontend/src/app/data/sign_model_meta.json` (+0 / −84)
- `frontend/src/app/data/sign_model_meta_letters.json` (+74 / −0)
- `frontend/src/app/data/sign_model_meta_words.json` (+60 / −0)
- `frontend/src/app/data/sign_model_words.onnx` (binary)
- `frontend/src/app/lib/collectData.ts` (+10 / −29)
- `frontend/src/app/lib/flexCalibrationStorage.ts` (+31 / −28)
- `frontend/src/app/lib/gloveModel.ts` (+50 / −24)
- `frontend/src/app/lib/hands.ts` (+0 / −52)
- `frontend/src/app/lib/personalSigns.ts` (+264 / −0)
- `frontend/src/app/lib/signText.ts` (+6 / −0)
- `frontend/src/app/lib/teamRecordings.ts` (+0 / −6)
- `frontend/src/app/pages/Display.tsx` (+193 / −0)
- `frontend/src/app/pages/Glove.tsx` (+79 / −134)
- `frontend/src/app/pages/Translate.tsx` (+133 / −28)
- `frontend/src/app/routes.tsx` (+6 / −1)
- `frontend/src/database.types.ts` (+0 / −6)
- `ml/models/model_meta_letters.json` (+278 / −0)
- `ml/models/model_meta_words.json` (+248 / −0)
- `ml/models/sign_model_letters.onnx` (binary)
- `ml/models/sign_model_words.onnx` (binary)
- `ml/prepare_data.py` (+1 / −1)
- `ml/report_letters.md` (+139 / −0)
- `ml/report_words.md` (+125 / −0)
- `ml/sign_model.py` (+3 / −1)
- `ml/train.py` (+104 / −39)
- `supabase/migrations/20261201120000_two_glove_sessions.sql` (+0 / −12)

### 2026-12-02 15:11 — Stuti Pandya · [`d5691f3`](https://github.com/stupnd/Bridge/commit/d5691f3e21d3c2181eae73c30a2cdf0a53abfbd3) · pushed by @stupnd

**Merge main: Translate runs the trained glove model**

- Take main's Translate page (trained model in the browser); it reads the
  dominant glove in two-glove mode
- Remove what that page no longer uses: the bend-only J/Z motion detector,
  moving hand view, spelling simulator and their data, and playSimulation()

Files changed (29):
- `COMMIT_LOG.md` (+58 / −0)
- `RaspPi/rasppi-test/features.py` (+25 / −1)
- `RaspPi/rasppi-test/models/model_meta.json` (+85 / −50)
- `RaspPi/rasppi-test/models/sign_model.onnx` (binary)
- `data_collected/processed/frames.csv` (+16336 / −0)
- `data_collected/processed/samples.csv` (+188 / −0)
- `data_collected/processed/sessions.csv` (+3 / −0)
- `data_collected/raw/asl-calibration-2026-12-01T20-33-46-109Z.csv` (+2 / −0)
- `data_collected/raw/asl-frames-2026-12-01T20-33-46-109Z.csv` (+5430 / −0)
- `frontend/package-lock.json` (+125 / −0)
- `frontend/package.json` (+1 / −0)
- `frontend/src/app/components/MotionPanel.tsx` (+0 / −175)
- `frontend/src/app/components/MovingHand.tsx` (+0 / −118)
- `frontend/src/app/components/SimulateSpelling.tsx` (+0 / −74)
- `frontend/src/app/context/SensorContext.tsx` (+0 / −16)
- `frontend/src/app/data/motion-replays.json` (+0 / −1)
- `frontend/src/app/data/sign_model.onnx` (binary)
- `frontend/src/app/data/sign_model_meta.json` (+84 / −0)
- `frontend/src/app/lib/gloveModel.ts` (+153 / −0)
- `frontend/src/app/lib/handOrientation.ts` (+0 / −150)
- `frontend/src/app/lib/signFeatures.ts` (+87 / −0)
- `frontend/src/app/lib/spellSimulator.ts` (+0 / −85)
- `frontend/src/app/lib/useMotionLetters.ts` (+0 / −80)
- `frontend/src/app/pages/Translate.tsx` (+75 / −138)
- `ml/features.py` (+25 / −1)
- `ml/models/model_meta.json` (+85 / −50)
- `ml/models/sign_model.onnx` (binary)
- `ml/report.md` (+65 / −49)
- `ml/train.py` (+17 / −1)

### 2026-12-02 15:10 — Stuti Pandya · [`e850aee`](https://github.com/stupnd/Bridge/commit/e850aee8ab8a05a2dcc3c0ebf2904c1f71ce5751) · pushed by @stupnd

**Fix firmware compile error and find gloves by service UUID**

- Define SensorData before any function, so the Arduino IDE's generated
  prototypes for readSensors()/printSensors() compile
- Bluetooth picker matches the gloves' service UUID as well as the name:
  BridgeGlove-L/-R doesn't fit in the advertisement with the UUID, so the
  name can be missing from the scan

Files changed (2):
- `ESP32/esp32/esp32.ino` (+10 / −8)
- `frontend/src/app/context/SensorContext.tsx` (+5 / −3)

### 2026-12-01 14:54 — Stuti Pandya · [`8ef282c`](https://github.com/stupnd/Bridge/commit/8ef282c6d50416964c22426e43acb6dfc27a0712) · pushed by @stupnd

**Merge main into feature/ui-redesign**

- Finger sensors reading 0: keep main's zeroFingers/listFingers checks and
  messages, extended to both gloves; drop the duplicate helpers
- Pi: keep the sign model and transmitter from main; connect to
  BridgeGlove-L/-R and feed only the dominant glove to the one-hand model
- Remove committed __pycache__ files and a Word lock file, and ignore them

Files changed (46):
- `.gitignore` (+5 / −0)
- `Body Unit/Belt Mount - Prototype 1.3mf` (binary)
- `Body Unit/Belt Mount - Prototype 1.STL` (binary)
- `Body Unit/Belt Mount - Prototype 2.SLDPRT` (binary)
- `Body Unit/Belt Mount - Prototype 2.STL` (binary)
- `COMMIT_LOG.md` (+299 / −0)
- `RaspPi/Raspberry Pi Setup/Instructions.docx` (binary)
- `RaspPi/package-export.txt` (+13 / −4)
- `RaspPi/rasppi-test/features.py` (+88 / −0)
- `RaspPi/rasppi-test/main.py` (+53 / −4)
- `RaspPi/rasppi-test/models/calibration.json` (+18 / −0)
- `RaspPi/rasppi-test/models/model_meta.json` (+261 / −0)
- `RaspPi/rasppi-test/models/sign_model.onnx` (binary)
- `RaspPi/rasppi-test/modules/bluetooth.py` (+64 / −6)
- `RaspPi/rasppi-test/requirements.txt` (binary)
- `RaspPi/rasppi-test/sign_model.py` (+90 / −0)
- `data_collected/raw/asl-calibration-2026-12-01T18-35-31-123Z.csv` (+2 / −0)
- `data_collected/raw/asl-calibration-2026-12-01T19-12-44-807Z.csv` (+2 / −0)
- `data_collected/raw/asl-frames-2026-12-01T18-35-31-123Z.csv` (+4500 / −0)
- `data_collected/raw/asl-frames-2026-12-01T19-12-44-807Z.csv` (+6409 / −0)
- `frontend/src/app/components/Calibration.tsx` (+13 / −14)
- `frontend/src/app/components/DataCollector.tsx` (+45 / −21)
- `frontend/src/app/context/SensorContext.tsx` (+5 / −4)
- `frontend/src/app/lib/collectData.ts` (+16 / −4)
- `frontend/src/app/lib/fingers.ts` (+0 / −18)
- `frontend/src/app/pages/Glove.tsx` (+2 / −2)
- `ml/README.md` (+55 / −0)
- `ml/features.py` (+88 / −0)
- `ml/live_sim.py` (+86 / −0)
- `ml/models/calibration.json` (+18 / −0)
- `ml/models/model_meta.json` (+261 / −0)
- `ml/models/sign_model.onnx` (binary)
- `ml/prepare_data.py` (+92 / −0)
- `ml/replay.py` (+56 / −0)
- `ml/report.md` (+133 / −0)
- `ml/requirements.txt` (+6 / −0)
- `ml/sign_model.py` (+90 / −0)
- `ml/train.py` (+421 / −0)
- `report documentation/data-collection-plan.md` (+191 / −0)
- `report documentation/data-quality-and-cleaning.md` (+199 / −0)
- `report documentation/ml-sign-model-approach.md` (+178 / −0)
- `report documentation/model-retraining-2026-11-29.md` (+165 / −0)
- `report documentation/pi-calibration-problem.md` (+140 / −0)
- `report documentation/pi-first-test-debugging.md` (+80 / −0)
- `report documentation/pi-model-deployment.md` (+292 / −0)
- `report documentation/sign-recognition-on-pi.md` (+181 / −0)

### 2026-12-01 14:52 — Stuti Pandya · [`87ac458`](https://github.com/stupnd/Bridge/commit/87ac458012e4e8954e31c673c806520d50ce213b) · pushed by @stupnd

**Support two gloves, flag finger sensors that lose contact, remove To-do page**

- Firmware: GLOVE_HAND picks BridgeGlove-L / BridgeGlove-R; short flex
  dropouts are bridged with the last good reading
- Web app: one-hand / two-hand setup with a dominant hand, a connection and
  calibration per glove, two-hand Collect sessions (both hands per frame)
- Supabase migration for the second glove's calibration
- Remove the team To-do page

Files changed (30):
- `ESP32/esp32/esp32.ino` (+91 / −17)
- `ESP32/test_script.py` (+1 / −1)
- `RaspPi/rasppi-test/main.py` (+4 / −3)
- `frontend/src/app/components/Calibration.tsx` (+28 / −7)
- `frontend/src/app/components/DataCollector.tsx` (+172 / −140)
- `frontend/src/app/components/GloveStatus.tsx` (+17 / −8)
- `frontend/src/app/components/Layout.tsx` (+1 / −2)
- `frontend/src/app/components/MotionLab.tsx` (+4 / −8)
- `frontend/src/app/components/MotionPanel.tsx` (+175 / −0)
- `frontend/src/app/components/MovingHand.tsx` (+118 / −0)
- `frontend/src/app/components/SimulateSpelling.tsx` (+74 / −0)
- `frontend/src/app/components/common.tsx` (+91 / −5)
- `frontend/src/app/content/roadmap.ts` (+0 / −360)
- `frontend/src/app/context/SensorContext.tsx` (+300 / −118)
- `frontend/src/app/data/motion-replays.json` (+1 / −0)
- `frontend/src/app/lib/collectData.ts` (+34 / −10)
- `frontend/src/app/lib/fingers.ts` (+19 / −0)
- `frontend/src/app/lib/flexCalibrationStorage.ts` (+28 / −13)
- `frontend/src/app/lib/handOrientation.ts` (+150 / −0)
- `frontend/src/app/lib/hands.ts` (+52 / −0)
- `frontend/src/app/lib/imu.ts` (+41 / −8)
- `frontend/src/app/lib/spellSimulator.ts` (+85 / −0)
- `frontend/src/app/lib/teamRecordings.ts` (+6 / −0)
- `frontend/src/app/lib/useMotionLetters.ts` (+80 / −0)
- `frontend/src/app/pages/Glove.tsx` (+141 / −73)
- `frontend/src/app/pages/Todo.tsx` (+0 / −147)
- `frontend/src/app/pages/Translate.tsx` (+62 / −9)
- `frontend/src/app/routes.tsx` (+1 / −2)
- `frontend/src/database.types.ts` (+6 / −0)
- `supabase/migrations/20261201120000_two_glove_sessions.sql` (+12 / −0)

### 2026-12-02 16:10 — Cake · [`fd5aed3`](https://github.com/stupnd/Bridge/commit/fd5aed35d373e11f0774082daa228a43a864b73a) · pushed by @TheCakeOfTruth

**Merge branch 'main' of https://github.com/stupnd/Bridge**

Files changed (25):
- `COMMIT_LOG.md` (+125 / −0)
- `RaspPi/rasppi-test/features.py` (+25 / −1)
- `RaspPi/rasppi-test/models/model_meta.json` (+85 / −50)
- `RaspPi/rasppi-test/models/sign_model.onnx` (binary)
- `data_collected/processed/frames.csv` (+16336 / −0)
- `data_collected/processed/samples.csv` (+188 / −0)
- `data_collected/processed/sessions.csv` (+3 / −0)
- `data_collected/raw/asl-calibration-2026-12-01T18-35-31-123Z.csv` (+2 / −0)
- `data_collected/raw/asl-calibration-2026-12-01T19-12-44-807Z.csv` (+2 / −0)
- `data_collected/raw/asl-calibration-2026-12-01T20-33-46-109Z.csv` (+2 / −0)
- `data_collected/raw/asl-frames-2026-12-01T18-35-31-123Z.csv` (+4500 / −0)
- `data_collected/raw/asl-frames-2026-12-01T19-12-44-807Z.csv` (+6409 / −0)
- `data_collected/raw/asl-frames-2026-12-01T20-33-46-109Z.csv` (+5430 / −0)
- `frontend/package-lock.json` (+125 / −0)
- `frontend/package.json` (+1 / −0)
- `frontend/src/app/data/sign_model.onnx` (binary)
- `frontend/src/app/data/sign_model_meta.json` (+84 / −0)
- `frontend/src/app/lib/gloveModel.ts` (+153 / −0)
- `frontend/src/app/lib/signFeatures.ts` (+87 / −0)
- `frontend/src/app/pages/Translate.tsx` (+77 / −87)
- `ml/features.py` (+25 / −1)
- `ml/models/model_meta.json` (+85 / −50)
- `ml/models/sign_model.onnx` (binary)
- `ml/report.md` (+65 / −49)
- `ml/train.py` (+17 / −1)

### 2026-12-02 16:10 — Cake · [`d1f7ea9`](https://github.com/stupnd/Bridge/commit/d1f7ea99d18a8e9499b5243b0c784779c083a3b6) · pushed by @TheCakeOfTruth

**Bridge the recognition to TTS gap in the Raspberry Pi**

Files changed (5):
- `.gitignore` (+0 / −2)
- `RaspPi/Raspberry Pi Setup/~$structions.docx` (binary)
- `RaspPi/rasppi-test/main.py` (+75 / −20)
- `RaspPi/rasppi-test/tts-model/en_US-amy-medium.onnx` (binary)
- `RaspPi/rasppi-test/tts-model/en_US-amy-medium.onnx.json` (+493 / −0)

### 2026-12-02 14:58 — Krisha Veera · [`2e01c58`](https://github.com/stupnd/Bridge/commit/2e01c583eb97e3ea2d69402c6db30418990f8204) · pushed by @KrishaVeera

**Translate: run the trained glove model in the browser**

- signFeatures.ts: TypeScript copy of ml/features.py (35 features, dropout
  fill); matches Python exactly on 178 recorded windows
- gloveModel.ts: runs sign_model.onnx with onnxruntime-web, same live logic
  as the Pi (2.5 s window, run every 250 ms, 3 agreeing runs, 20% cutoff),
  using the calibration from the Glove page
- Translate page uses it instead of the temporary kNN; letters and words
- Model copied to src/app/data (37 labels)

Files changed (7):
- `frontend/package-lock.json` (+125 / −0)
- `frontend/package.json` (+1 / −0)
- `frontend/src/app/data/sign_model.onnx` (binary)
- `frontend/src/app/data/sign_model_meta.json` (+84 / −0)
- `frontend/src/app/lib/gloveModel.ts` (+153 / −0)
- `frontend/src/app/lib/signFeatures.ts` (+87 / −0)
- `frontend/src/app/pages/Translate.tsx` (+77 / −87)

### 2026-12-01 15:44 — Krisha Veera · [`9b4e9bb`](https://github.com/stupnd/Bridge/commit/9b4e9bb0d3d7a896190cf3fdbf473126150e90fa) · pushed by @KrishaVeera

**Pi: switch to the 37-label model (letters and words)**

Files changed (2):
- `RaspPi/rasppi-test/models/model_meta.json` (+85 / −50)
- `RaspPi/rasppi-test/models/sign_model.onnx` (binary)

### 2026-12-01 15:41 — Krisha Veera · [`954ae6c`](https://github.com/stupnd/Bridge/commit/954ae6c77caeefba4ce7a3abb50dc3f1f72bd078) · pushed by @KrishaVeera

**Retrain with new letters and words; fill flex-sensor dropouts**

- features.py: fill_dropouts() replaces a raw 0 (wire blip) with that
  finger's last good reading, for all five fingers; copied to the Pi folder
- train.py: leave out the 2026-12-01 words session with the loose ring
  calibration (EXCLUDED_SESSIONS); treat participant 2 as aidan
- Model: 277 recordings, 37 labels (26 letters, I LOVE YOU, REST, 10 words)

Files changed (9):
- `RaspPi/rasppi-test/features.py` (+25 / −1)
- `data_collected/processed/frames.csv` (+16336 / −0)
- `data_collected/processed/samples.csv` (+188 / −0)
- `data_collected/processed/sessions.csv` (+3 / −0)
- `ml/features.py` (+25 / −1)
- `ml/models/model_meta.json` (+85 / −50)
- `ml/models/sign_model.onnx` (binary)
- `ml/report.md` (+65 / −49)
- `ml/train.py` (+17 / −1)

### 2026-12-01 15:34 — Krisha Veera · [`b61732a`](https://github.com/stupnd/Bridge/commit/b61732a8e7b7482c6ad4d962c493f14498128d94) · pushed by @KrishaVeera

**words pt 1 corrected**

Files changed (2):
- `data_collected/raw/asl-calibration-2026-12-01T20-33-46-109Z.csv` (+2 / −0)
- `data_collected/raw/asl-frames-2026-12-01T20-33-46-109Z.csv` (+5430 / −0)

### 2026-12-01 14:13 — Krisha Veera · [`c6f490f`](https://github.com/stupnd/Bridge/commit/c6f490fdb131fa1f28c51f2e846903593a21ff4c) · pushed by @KrishaVeera

**KV words part 1**

Files changed (2):
- `data_collected/raw/asl-calibration-2026-12-01T19-12-44-807Z.csv` (+2 / −0)
- `data_collected/raw/asl-frames-2026-12-01T19-12-44-807Z.csv` (+6409 / −0)

### 2026-12-01 13:36 — Krisha Veera · [`6ed31ab`](https://github.com/stupnd/Bridge/commit/6ed31ab1e98839afe66fcf91f3e2f01017e32753) · pushed by @KrishaVeera

**KV LETTERS**

Files changed (2):
- `data_collected/raw/asl-calibration-2026-12-01T18-35-31-123Z.csv` (+2 / −0)
- `data_collected/raw/asl-frames-2026-12-01T18-35-31-123Z.csv` (+4500 / −0)

### 2026-11-30 10:00 — Cake · [`fb6d4ec`](https://github.com/stupnd/Bridge/commit/fb6d4ec54977ec462adfc052b437317131fb8d31) · pushed by @TheCakeOfTruth

**Merge branch 'main' of https://github.com/stupnd/Bridge**

Files changed (33):
- `COMMIT_LOG.md` (+152 / −0)
- `RaspPi/rasppi-test/main.py` (+27 / −1)
- `RaspPi/rasppi-test/models/model_meta.json` (+183 / −19)
- `RaspPi/rasppi-test/models/sign_model.onnx` (binary)
- `data_collected/README.md` (+5 / −4)
- `data_collected/processed/frames.csv` (+8601 / −0)
- `data_collected/processed/samples.csv` (+142 / −0)
- `data_collected/processed/sessions.csv` (+3 / −0)
- `data_collected/raw/asl-calibration-2026-11-27T16-25-26-666Z.csv` (+3 / −0)
- `data_collected/raw/asl-calibration-2026-11-27T17-15-45-673Z.csv` (+4 / −0)
- `data_collected/raw/asl-calibration-2026-11-27T17-28-38-256Z.csv` (+4 / −0)
- `data_collected/raw/asl-calibration-2026-11-27T17-46-14-195Z.csv` (+4 / −0)
- `data_collected/raw/asl-frames-2026-11-27T16-25-26-666Z.csv` (+647 / −0)
- `data_collected/raw/asl-frames-2026-11-27T17-15-45-673Z.csv` (+8138 / −0)
- `data_collected/raw/asl-frames-2026-11-27T17-28-38-256Z.csv` (+8602 / −0)
- `data_collected/raw/asl-frames-2026-11-27T17-46-14-195Z.csv` (+8602 / −0)
- `frontend/src/app/components/DataCollector.tsx` (+37 / −6)
- `frontend/src/app/lib/collectData.ts` (+17 / −0)
- `ml/README.md` (+10 / −8)
- `ml/live_sim.py` (+86 / −0)
- `ml/models/model_meta.json` (+183 / −19)
- `ml/models/sign_model.onnx` (binary)
- `ml/replay.py` (+23 / −42)
- `ml/report.md` (+111 / −12)
- `ml/train.py` (+182 / −7)
- `report documentation/data-collection-plan.md` (+191 / −0)
- `report documentation/data-quality-and-cleaning.md` (+199 / −0)
- `report documentation/ml-sign-model-approach.md` (+1 / −1)
- `report documentation/model-retraining-2026-11-29.md` (+165 / −0)
- `report documentation/pi-calibration-problem.md` (+140 / −0)
- `report documentation/pi-first-test-debugging.md` (+80 / −0)
- `report documentation/pi-model-deployment.md` (+292 / −0)
- `report documentation/sign-recognition-on-pi.md` (+181 / −0)

### 2026-11-30 10:00 — Cake · [`bfbe9b7`](https://github.com/stupnd/Bridge/commit/bfbe9b7da1ad147d1410c1c169fcbb8132b033dc) · pushed by @TheCakeOfTruth

**Fixed Bluetooth transmission on Raspberry Pi**

Files changed (6):
- `RaspPi/Raspberry Pi Setup/Instructions.docx` (binary)
- `RaspPi/Raspberry Pi Setup/~$structions.docx` (binary)
- `RaspPi/rasppi-test/__pycache__/features.cpython-312.pyc` (binary)
- `RaspPi/rasppi-test/__pycache__/sign_model.cpython-312.pyc` (binary)
- `RaspPi/rasppi-test/modules/bluetooth.py` (+21 / −4)
- `RaspPi/rasppi-test/requirements.txt` (binary)

### 2026-11-29 21:04 — Krisha Veera · [`66d5ee8`](https://github.com/stupnd/Bridge/commit/66d5ee8518fe2c2ffbd51b94abcc300312d63064) · pushed by @KrishaVeera

**Update docs for the 27-label model and its 0.20 confidence threshold**

Replace the outdated 0.6 threshold and I/J/Z references, explain that the threshold
is a per-run vote share and not the accuracy (85% right at 0.20 on held-out data),
and mark the 2026-11-25 approach doc as describing the first model.

Files changed (5):
- `ml/README.md` (+10 / −8)
- `report documentation/ml-sign-model-approach.md` (+1 / −1)
- `report documentation/pi-calibration-problem.md` (+3 / −2)
- `report documentation/pi-model-deployment.md` (+13 / −7)
- `report documentation/sign-recognition-on-pi.md` (+27 / −5)

### 2026-11-29 21:04 — Krisha Veera · [`ab7422f`](https://github.com/stupnd/Bridge/commit/ab7422fa921e18ca7bbb1e0e9b4d9974f4707e5e) · pushed by @KrishaVeera

**Data collection plan: one-handed words to record**

Words chosen for the left glove and for what it can sense (handshape, tilt, rotation,
finger movement; not body location or contact). Tier 1 and Tier 2 lists, words to
avoid, and how to record them.

Files changed (1):
- `report documentation/data-collection-plan.md` (+61 / −1)

### 2026-11-29 21:03 — Krisha Veera · [`fc4cf14`](https://github.com/stupnd/Bridge/commit/fc4cf14bcab88755526e8617c04eea925a96109f) · pushed by @KrishaVeera

**Data collection plan: how to perform each take (in position before recording)**

Static letters formed during the countdown and held still; moving signs started from
the starting shape; transitions recorded separately as sign type none. Includes the
evidence: 36 of 128 static takes began before the hand was in position, mostly the
weakest letters (E, D, A, B, G, V).

Files changed (1):
- `report documentation/data-collection-plan.md` (+55 / −9)

### 2026-11-29 20:53 — Krisha Veera · [`b09b3b7`](https://github.com/stupnd/Bridge/commit/b09b3b76258854e7c796be7ccabd5bf2de5a1d08) · pushed by @KrishaVeera

**Add report docs: data quality, 27-label retraining, recording plan, first Pi test**

Files changed (4):
- `report documentation/data-collection-plan.md` (+85 / −0)
- `report documentation/data-quality-and-cleaning.md` (+199 / −0)
- `report documentation/model-retraining-2026-11-29.md` (+165 / −0)
- `report documentation/pi-first-test-debugging.md` (+80 / −0)

### 2026-11-29 20:53 — Krisha Veera · [`b844ecc`](https://github.com/stupnd/Bridge/commit/b844ecca7c3912ac53edb647d6804088c52ee345) · pushed by @KrishaVeera

**Pi: switch to the 27-label model (threshold 0.20)**

Copies ml/models/sign_model.onnx and model_meta.json into rasppi-test/models/.
The debug line now shows the current threshold instead of a fixed 60%.

Files changed (3):
- `RaspPi/rasppi-test/main.py` (+1 / −1)
- `RaspPi/rasppi-test/models/model_meta.json` (+183 / −19)
- `RaspPi/rasppi-test/models/sign_model.onnx` (binary)

### 2026-11-29 20:50 — Krisha Veera · [`7fe7c8d`](https://github.com/stupnd/Bridge/commit/7fe7c8ddb66e98f88d2d05fcdf6838ddf2720957) · pushed by @KrishaVeera

**Pi: print a once-a-second debug line (packet rate, bends, model guess)**

Set DEBUG = False in main.py once live recognition works.

Files changed (1):
- `RaspPi/rasppi-test/main.py` (+27 / −1)

### 2026-11-29 20:50 — Krisha Veera · [`d9f078b`](https://github.com/stupnd/Bridge/commit/d9f078bf65681fd974cee8084257ba66e2f5c2c8) · pushed by @KrishaVeera

**Collect page: flag flex sensors reading 0 (loose connection)**

Live readings show 'sensor disconnected', a session won't start if a finger reads 0
while calibrating, and a take with a 0 reading gets a delete-and-redo notice and a
tag in the sample list.

Files changed (2):
- `frontend/src/app/components/DataCollector.tsx` (+37 / −6)
- `frontend/src/app/lib/collectData.ts` (+17 / −0)

### 2026-11-29 20:50 — Krisha Veera · [`ebe013e`](https://github.com/stupnd/Bridge/commit/ebe013e7798783da3b8bbabc536093824df1cd27) · pushed by @KrishaVeera

**Retrain sign model on cleaned data (27 labels) and tune the confidence threshold**

Data cleaning in train.py (listed in ml/report.md on every run):
- drop recordings with motion-sensor dropout (9)
- drop recordings where a flex sensor read 0 for most of the take (24)
- fix session f58c92fe's pinky fist calibration (0 -> 817, from aidan's next session)
- train HAND STILL as REST; leave out labels with < 3 usable recordings (YES, R)
The confidence threshold is now picked by streaming held-out recordings through
the Pi's recognizer (new ml/live_sim.py); 0.20 chosen (85% right, 1% wrong).
replay.py scores only the recordings training used and counts a silent REST as correct.
155 recordings, A-Y (no R), I LOVE YOU, Z, REST. Not deployed to the Pi yet.

Files changed (6):
- `ml/live_sim.py` (+86 / −0)
- `ml/models/model_meta.json` (+183 / −19)
- `ml/models/sign_model.onnx` (binary)
- `ml/replay.py` (+23 / −42)
- `ml/report.md` (+111 / −12)
- `ml/train.py` (+182 / −7)

### 2026-11-29 17:21 — Stuti Pandya · [`5d8af5c`](https://github.com/stupnd/Bridge/commit/5d8af5c4a7742f0c638f08c605ac41bf5df2b35a) · pushed by @stupnd

**Merge branch 'feature/ui-redesign' into main**

Files changed (12):
- `data_collected/README.md` (+5 / −4)
- `data_collected/processed/frames.csv` (+8601 / −0)
- `data_collected/processed/samples.csv` (+142 / −0)
- `data_collected/processed/sessions.csv` (+3 / −0)
- `data_collected/raw/asl-calibration-2026-11-27T16-25-26-666Z.csv` (+3 / −0)
- `data_collected/raw/asl-calibration-2026-11-27T17-15-45-673Z.csv` (+4 / −0)
- `data_collected/raw/asl-calibration-2026-11-27T17-28-38-256Z.csv` (+4 / −0)
- `data_collected/raw/asl-calibration-2026-11-27T17-46-14-195Z.csv` (+4 / −0)
- `data_collected/raw/asl-frames-2026-11-27T16-25-26-666Z.csv` (+647 / −0)
- `data_collected/raw/asl-frames-2026-11-27T17-15-45-673Z.csv` (+8138 / −0)
- `data_collected/raw/asl-frames-2026-11-27T17-28-38-256Z.csv` (+8602 / −0)
- `data_collected/raw/asl-frames-2026-11-27T17-46-14-195Z.csv` (+8602 / −0)

### 2026-11-29 17:20 — Stuti Pandya · [`2d154d5`](https://github.com/stupnd/Bridge/commit/2d154d543df1845d842f07ae70bf8072598934ff) · pushed by @stupnd

**Add 2026-11-27 glove recordings and update processed data**

- raw/: 4 new frame + calibration exports from 2026-11-27
- processed/: rebuilt sessions, samples and frames (189 recordings, 12,913 frames, 5 sessions)
- README: updated contents and known sensor faults in the 2026-11-27 sessions

Files changed (12):
- `data_collected/README.md` (+5 / −4)
- `data_collected/processed/frames.csv` (+8601 / −0)
- `data_collected/processed/samples.csv` (+142 / −0)
- `data_collected/processed/sessions.csv` (+3 / −0)
- `data_collected/raw/asl-calibration-2026-11-27T16-25-26-666Z.csv` (+3 / −0)
- `data_collected/raw/asl-calibration-2026-11-27T17-15-45-673Z.csv` (+4 / −0)
- `data_collected/raw/asl-calibration-2026-11-27T17-28-38-256Z.csv` (+4 / −0)
- `data_collected/raw/asl-calibration-2026-11-27T17-46-14-195Z.csv` (+4 / −0)
- `data_collected/raw/asl-frames-2026-11-27T16-25-26-666Z.csv` (+647 / −0)
- `data_collected/raw/asl-frames-2026-11-27T17-15-45-673Z.csv` (+8138 / −0)
- `data_collected/raw/asl-frames-2026-11-27T17-28-38-256Z.csv` (+8602 / −0)
- `data_collected/raw/asl-frames-2026-11-27T17-46-14-195Z.csv` (+8602 / −0)

### 2026-11-27 10:08 — Krisha Veera · [`e25e2fd`](https://github.com/stupnd/Bridge/commit/e25e2fd887de9cdf1f42bf009f09f370086e9043) · pushed by @KrishaVeera

**Add report docs: Pi deployment, calibration problem, sign recognition timing**

Files changed (3):
- `report documentation/pi-calibration-problem.md` (+139 / −0)
- `report documentation/pi-model-deployment.md` (+286 / −0)
- `report documentation/sign-recognition-on-pi.md` (+159 / −0)

### 2026-11-27 09:44 — AidanBrin · [`a6e2a40`](https://github.com/stupnd/Bridge/commit/a6e2a40f25399981bb3195f4728e935f56d9a2b6) · pushed by @AidanBrin16

**Body unit prototypes**

First and second prototypes for body unit.
Designs created on 30/10/2026 & 11/11/2026.

Files changed (4):
- `Body Unit/Belt Mount - Prototype 1.3mf` (binary)
- `Body Unit/Belt Mount - Prototype 1.STL` (binary)
- `Body Unit/Belt Mount - Prototype 2.SLDPRT` (binary)
- `Body Unit/Belt Mount - Prototype 2.STL` (binary)

### 2026-11-27 09:35 — Krisha Veera · [`8868e26`](https://github.com/stupnd/Bridge/commit/8868e26ed8a960a140268263a14b62f7631c4fb0) · pushed by @KrishaVeera

**Run the sign model on the Pi (rasppi-test)**

Copies features.py, sign_model.py and models/ from ml/ next to main.py and feeds
each glove packet into SignRecognizer, printing recognized letters. Uses the
default calibration (participant 2) for now; transmitting the letter stays
commented out. sign_model.onnx is force-added past the *.onnx ignore rule.

Files changed (6):
- `RaspPi/rasppi-test/features.py` (+88 / −0)
- `RaspPi/rasppi-test/main.py` (+15 / −6)
- `RaspPi/rasppi-test/models/calibration.json` (+18 / −0)
- `RaspPi/rasppi-test/models/model_meta.json` (+97 / −0)
- `RaspPi/rasppi-test/models/sign_model.onnx` (binary)
- `RaspPi/rasppi-test/sign_model.py` (+90 / −0)

### 2026-11-27 09:31 — William · [`d3a0fd7`](https://github.com/stupnd/Bridge/commit/d3a0fd712edb16f83ac4bc4f715f5d63013f523d) · pushed by @TheCakeOfTruth

**Merge pull request #11 from stupnd/rasppi-bluetooth**

Update Bluetooth to add transmission

Files changed (3):
- `RaspPi/package-export.txt` (+13 / −4)
- `RaspPi/rasppi-test/main.py` (+8 / −1)
- `RaspPi/rasppi-test/modules/bluetooth.py` (+46 / −5)

### 2026-11-27 09:29 — Cake · [`8453f34`](https://github.com/stupnd/Bridge/commit/8453f34f0b1a285178bfedbfabba5832d0bc8ff1) · pushed by @TheCakeOfTruth

**Update Bluetooth to add transmission**

Files changed (3):
- `RaspPi/package-export.txt` (+13 / −4)
- `RaspPi/rasppi-test/main.py` (+8 / −1)
- `RaspPi/rasppi-test/modules/bluetooth.py` (+46 / −5)

### 2026-11-27 09:20 — Krisha Veera · [`25318a0`](https://github.com/stupnd/Bridge/commit/25318a01323510019735caa472f46202f216b8ef) · pushed by @KrishaVeera

**Add sign recognition model (training scripts, ONNX model, Pi recognizer)**

Random forest trained on the glove recordings for I, J, Z (97.1% leave-one-session-out).
sign_model.onnx is force-added past the *.onnx ignore rule so the Pi can use it
without retraining. Not wired into the Pi's main.py yet.

Files changed (11):
- `ml/README.md` (+53 / −0)
- `ml/features.py` (+88 / −0)
- `ml/models/calibration.json` (+18 / −0)
- `ml/models/model_meta.json` (+97 / −0)
- `ml/models/sign_model.onnx` (binary)
- `ml/prepare_data.py` (+92 / −0)
- `ml/replay.py` (+75 / −0)
- `ml/report.md` (+34 / −0)
- `ml/requirements.txt` (+6 / −0)
- `ml/sign_model.py` (+90 / −0)
- `ml/train.py` (+246 / −0)

### 2026-11-25 16:35 — Krisha Veera · [`0d02e0b`](https://github.com/stupnd/Bridge/commit/0d02e0b21dd04828ff4e7242e8b2b7bed8417d33) · pushed by @KrishaVeera

**Add ML approach notes for the final report**

Documents the collected data, the ML pipeline step by step, the models compared, and how they compare with the Collect-page kNN.

Files changed (1):
- `report documentation/ml-sign-model-approach.md` (+178 / −0)

### 2026-11-25 16:28 — Krisha Veera · [`f336326`](https://github.com/stupnd/Bridge/commit/f3363261d68b058ecc1f6d1a291081acd14b5875) · pushed by @KrishaVeera

**Organize collected glove data into raw/ and processed/**

- raw/: original Collect-page exports (removed two byte-identical "copy" files)
- processed/: deduplicated sessions, per-recording summary, and tidy frames tables
  (each export repeats all earlier samples; 47 unique recordings: I x10, J x19, Z x18)
- README describing the files, current contents, and what to collect next

Files changed (25):
- `data_collected/README.md` (+54 / −0)
- `data_collected/asl-calibration-2026-10-24T17-43-43-538Z.csv` (+0 / −2)
- `data_collected/asl-calibration-2026-10-24T17-43-51-905Z copy.csv` (+0 / −2)
- `data_collected/asl-calibration-2026-10-24T17-43-51-905Z.csv` (+0 / −2)
- `data_collected/asl-calibration-2026-10-24T17-58-56-004Z.csv` (+0 / −2)
- `data_collected/asl-calibration-2026-11-13T14-58-11-834Z.csv` (+0 / −3)
- `data_collected/asl-frames-2026-10-24T17-43-43-538Z.csv` (+0 / −401)
- `data_collected/asl-frames-2026-10-24T17-43-51-905Z copy.csv` (+0 / −401)
- `data_collected/asl-frames-2026-10-24T17-43-51-905Z.csv` (+0 / −401)
- `data_collected/asl-frames-2026-10-24T17-58-56-004Z.csv` (+0 / −2592)
- `data_collected/asl-frames-2026-11-13T14-58-11-834Z.csv` (+0 / −4313)
- `data_collected/asl-samples-2026-10-09T14-36-04-514Z.csv` (+0 / −25)
- `data_collected/processed/frames.csv` (+4313 / −0)
- `data_collected/processed/legacy_static_samples.csv` (+25 / −0)
- `data_collected/processed/samples.csv` (+48 / −0)
- `data_collected/processed/sessions.csv` (+3 / −0)
- `data_collected/raw/asl-calibration-2026-10-24T17-43-43-538Z.csv` (+2 / −0)
- `data_collected/raw/asl-calibration-2026-10-24T17-43-51-905Z.csv` (+2 / −0)
- `data_collected/raw/asl-calibration-2026-10-24T17-58-56-004Z.csv` (+2 / −0)
- `data_collected/raw/asl-calibration-2026-11-13T14-58-11-834Z.csv` (+3 / −0)
- `data_collected/raw/asl-frames-2026-10-24T17-43-43-538Z.csv` (+401 / −0)
- `data_collected/raw/asl-frames-2026-10-24T17-43-51-905Z.csv` (+401 / −0)
- `data_collected/raw/asl-frames-2026-10-24T17-58-56-004Z.csv` (+2592 / −0)
- `data_collected/raw/asl-frames-2026-11-13T14-58-11-834Z.csv` (+4313 / −0)
- `data_collected/raw/asl-samples-2026-10-09T14-36-04-514Z.csv` (+25 / −0)

### 2026-11-25 15:49 — Stuti Pandya · [`6b74de0`](https://github.com/stupnd/Bridge/commit/6b74de021d00f118185483f4843e754dc52949ce) · pushed by @stupnd

**Merge remote-tracking branch 'origin/main' into feature/ui-redesign**

Files changed (12):
- `COMMIT_LOG.md` (+468 / −0)
- `RaspPi/Raspberry Pi Setup/Instructions.docx` (binary)
- `RaspPi/rasppi-test/main.py` (+34 / −0)
- `RaspPi/rasppi-test/modules/.gitignore` (+1 / −0)
- `RaspPi/rasppi-test/modules/bluetooth.py` (+41 / −0)
- `RaspPi/rasppi-test/modules/tts.py` (+50 / −0)
- `RaspPi/rasppi-test/requirements.txt` (binary)
- `RaspPi/tts-test/main.py` (+0 / −4)
- `RaspPi/tts-test/modules/.gitignore` (+0 / −1)
- `RaspPi/tts-test/modules/bluetooth.py` (+0 / −59)
- `RaspPi/tts-test/modules/tts.py` (+0 / −47)
- `RaspPi/tts-test/requirements.txt` (binary)

### 2026-11-13 10:41 — Stuti Pandya · [`53314e0`](https://github.com/stupnd/Bridge/commit/53314e09643d2a779a043f49ac7d27f90af372b5) · pushed by @stupnd

**Add Nov 13 data collection session**

Files changed (2):
- `data_collected/asl-calibration-2026-11-13T14-58-11-834Z.csv` (+3 / −0)
- `data_collected/asl-frames-2026-11-13T14-58-11-834Z.csv` (+4313 / −0)

### 2026-11-25 15:18 — William · [`d496bf8`](https://github.com/stupnd/Bridge/commit/d496bf8da8734924060c4347a36c228e584e7127) · pushed by @TheCakeOfTruth

**Merge pull request #10 from stupnd/rasppi-bluetooth**

Merge changes from rasppi-bluetooth

Files changed (11):
- `RaspPi/Raspberry Pi Setup/Instructions.docx` (binary)
- `RaspPi/rasppi-test/main.py` (+34 / −0)
- `RaspPi/rasppi-test/modules/.gitignore` (+1 / −0)
- `RaspPi/rasppi-test/modules/bluetooth.py` (+41 / −0)
- `RaspPi/rasppi-test/modules/tts.py` (+50 / −0)
- `RaspPi/rasppi-test/requirements.txt` (binary)
- `RaspPi/tts-test/main.py` (+0 / −4)
- `RaspPi/tts-test/modules/.gitignore` (+0 / −1)
- `RaspPi/tts-test/modules/bluetooth.py` (+0 / −59)
- `RaspPi/tts-test/modules/tts.py` (+0 / −47)
- `RaspPi/tts-test/requirements.txt` (binary)

### 2026-11-25 15:12 — Cake · [`42c7db5`](https://github.com/stupnd/Bridge/commit/42c7db5b58b021b15c6d783429b32e61e9ebe1d9) · pushed by @TheCakeOfTruth

**Updated instructions for bluetooth setup**

Files changed (1):
- `RaspPi/Raspberry Pi Setup/Instructions.docx` (binary)

### 2026-10-23 09:04 — Cake · [`5cfa33d`](https://github.com/stupnd/Bridge/commit/5cfa33d73cf96f9e201ac3e16af835572eb25850) · pushed by @TheCakeOfTruth

**Test bluetooth reception**

Files changed (3):
- `RaspPi/rasppi-test/main.py` (+7 / −4)
- `RaspPi/rasppi-test/modules/bluetooth.py` (+1 / −1)
- `RaspPi/rasppi-test/modules/tts.py` (+3 / −0)

### 2026-10-09 11:12 — Cake · [`6056271`](https://github.com/stupnd/Bridge/commit/6056271c2fefeb1cb433582990e065be9cf36419) · pushed by @TheCakeOfTruth

**Restructured Bluetooth module**

Files changed (10):
- `RaspPi/rasppi-test/main.py` (+31 / −0)
- `RaspPi/rasppi-test/modules/.gitignore` (+1 / −0)
- `RaspPi/rasppi-test/modules/bluetooth.py` (+41 / −0)
- `RaspPi/rasppi-test/modules/tts.py` (+47 / −0)
- `RaspPi/rasppi-test/requirements.txt` (binary)
- `RaspPi/tts-test/main.py` (+0 / −4)
- `RaspPi/tts-test/modules/.gitignore` (+0 / −1)
- `RaspPi/tts-test/modules/bluetooth.py` (+0 / −59)
- `RaspPi/tts-test/modules/tts.py` (+0 / −47)
- `RaspPi/tts-test/requirements.txt` (binary)

### 2026-11-13 08:22 — Stuti Pandya · [`dc2e9a1`](https://github.com/stupnd/Bridge/commit/dc2e9a1404a4c2b1e89bf06b5c2d7227ec4ad780) · pushed by @stupnd

**Merge pull request #9 from stupnd/feature/ui-redesign**

Add collected ASL data and project documentation; ignore .DS_Store

Files changed (62):
- `.DS_Store` (binary)
- `.agents/skills/supabase-postgres-best-practices/AGENTS.md` (+0 / −68)
- `.agents/skills/supabase-postgres-best-practices/CLAUDE.md` (+0 / −68)
- `.agents/skills/supabase-postgres-best-practices/README.md` (+0 / −116)
- `.agents/skills/supabase-postgres-best-practices/SKILL.md` (+0 / −64)
- `.agents/skills/supabase-postgres-best-practices/references/_contributing.md` (+0 / −171)
- `.agents/skills/supabase-postgres-best-practices/references/_sections.md` (+0 / −39)
- `.agents/skills/supabase-postgres-best-practices/references/_template.md` (+0 / −34)
- `.agents/skills/supabase-postgres-best-practices/references/advanced-full-text-search.md` (+0 / −55)
- `.agents/skills/supabase-postgres-best-practices/references/advanced-jsonb-indexing.md` (+0 / −49)
- `.agents/skills/supabase-postgres-best-practices/references/conn-idle-timeout.md` (+0 / −46)
- `.agents/skills/supabase-postgres-best-practices/references/conn-limits.md` (+0 / −44)
- `.agents/skills/supabase-postgres-best-practices/references/conn-pooling.md` (+0 / −41)
- `.agents/skills/supabase-postgres-best-practices/references/conn-prepared-statements.md` (+0 / −46)
- `.agents/skills/supabase-postgres-best-practices/references/data-batch-inserts.md` (+0 / −54)
- `.agents/skills/supabase-postgres-best-practices/references/data-n-plus-one.md` (+0 / −53)
- `.agents/skills/supabase-postgres-best-practices/references/data-pagination.md` (+0 / −50)
- `.agents/skills/supabase-postgres-best-practices/references/data-upsert.md` (+0 / −50)
- `.agents/skills/supabase-postgres-best-practices/references/lock-advisory.md` (+0 / −56)
- `.agents/skills/supabase-postgres-best-practices/references/lock-deadlock-prevention.md` (+0 / −68)
- `.agents/skills/supabase-postgres-best-practices/references/lock-short-transactions.md` (+0 / −50)
- `.agents/skills/supabase-postgres-best-practices/references/lock-skip-locked.md` (+0 / −54)
- `.agents/skills/supabase-postgres-best-practices/references/monitor-explain-analyze.md` (+0 / −45)
- `.agents/skills/supabase-postgres-best-practices/references/monitor-pg-stat-statements.md` (+0 / −55)
- `.agents/skills/supabase-postgres-best-practices/references/monitor-vacuum-analyze.md` (+0 / −55)
- `.agents/skills/supabase-postgres-best-practices/references/query-composite-indexes.md` (+0 / −44)
- `.agents/skills/supabase-postgres-best-practices/references/query-covering-indexes.md` (+0 / −40)
- `.agents/skills/supabase-postgres-best-practices/references/query-index-types.md` (+0 / −48)
- `.agents/skills/supabase-postgres-best-practices/references/query-missing-indexes.md` (+0 / −43)
- `.agents/skills/supabase-postgres-best-practices/references/query-partial-indexes.md` (+0 / −45)
- `.agents/skills/supabase-postgres-best-practices/references/schema-constraints.md` (+0 / −80)
- `.agents/skills/supabase-postgres-best-practices/references/schema-data-types.md` (+0 / −46)
- `.agents/skills/supabase-postgres-best-practices/references/schema-foreign-key-indexes.md` (+0 / −59)
- `.agents/skills/supabase-postgres-best-practices/references/schema-lowercase-identifiers.md` (+0 / −55)
- `.agents/skills/supabase-postgres-best-practices/references/schema-partitioning.md` (+0 / −55)
- `.agents/skills/supabase-postgres-best-practices/references/schema-primary-keys.md` (+0 / −61)
- `.agents/skills/supabase-postgres-best-practices/references/security-privileges.md` (+0 / −54)
- `.agents/skills/supabase-postgres-best-practices/references/security-rls-basics.md` (+0 / −50)
- `.agents/skills/supabase-postgres-best-practices/references/security-rls-performance.md` (+0 / −57)
- `.gitignore` (+5 / −0)
- `data_collected/asl-calibration-2026-10-24T17-43-43-538Z.csv` (+2 / −0)
- `data_collected/asl-calibration-2026-10-24T17-43-51-905Z copy.csv` (+2 / −0)
- `data_collected/asl-calibration-2026-10-24T17-43-51-905Z.csv` (+2 / −0)
- `data_collected/asl-calibration-2026-10-24T17-58-56-004Z.csv` (+2 / −0)
- `data_collected/asl-frames-2026-10-24T17-43-43-538Z.csv` (+401 / −0)
- `data_collected/asl-frames-2026-10-24T17-43-51-905Z copy.csv` (+401 / −0)
- `data_collected/asl-frames-2026-10-24T17-43-51-905Z.csv` (+401 / −0)
- `data_collected/asl-frames-2026-10-24T17-58-56-004Z.csv` (+2592 / −0)
- `data_collected/asl-samples-2026-10-09T14-36-04-514Z.csv` (+25 / −0)
- `documentation/Bridge-diagram-prompt-simple.txt` (+42 / −0)
- `documentation/Bridge-diagram-prompt.txt` (+47 / −0)
- `documentation/Bridge-midterm-breakdown.md` (+240 / −0)
- `documentation/Bridge-report-browser-prompt.txt` (+53 / −0)
- `documentation/Bridge-report-updates.docx` (binary)
- `documentation/Bridge-report-updates.html` (+180 / −0)
- `documentation/CEG4913_Midterm Pres.pptx` (binary)
- `documentation/CEG4913_Midterm_Pres_updated(1).pptx` (binary)
- `documentation/CEG4913_Midterm_Pres_updated.pptx` (binary)
- `documentation/Midterm Report - Bridge (1).pdf` (binary)
- `"documentation/capstone meetings \342\200\223 2026_10_20 16_00 EDT \342\200\223 Notes by Gemini.docx"` (binary)
- `"documentation/capstone pitch meeting \342\200\223 2026_09_21 15_28 EDT \342\200\223 Notes by Gemini.docx"` (binary)
- `skills-lock.json` (+0 / −10)

### 2026-11-13 08:22 — Stuti Pandya · [`082f21f`](https://github.com/stupnd/Bridge/commit/082f21f457227976d0be821901ec1c2a800e9875) · pushed by @stupnd

**Ignore local .claude skill links**

Files changed (1):
- `.gitignore` (+1 / −0)

### 2026-11-13 08:21 — Stuti Pandya · [`8c3afcb`](https://github.com/stupnd/Bridge/commit/8c3afcb85e69dcf493b5fa2ee7fb61caaf8a929e) · pushed by @stupnd

**Ignore local agent skills and skills-lock.json**

Files changed (40):
- `.agents/skills/supabase-postgres-best-practices/AGENTS.md` (+0 / −68)
- `.agents/skills/supabase-postgres-best-practices/CLAUDE.md` (+0 / −68)
- `.agents/skills/supabase-postgres-best-practices/README.md` (+0 / −116)
- `.agents/skills/supabase-postgres-best-practices/SKILL.md` (+0 / −64)
- `.agents/skills/supabase-postgres-best-practices/references/_contributing.md` (+0 / −171)
- `.agents/skills/supabase-postgres-best-practices/references/_sections.md` (+0 / −39)
- `.agents/skills/supabase-postgres-best-practices/references/_template.md` (+0 / −34)
- `.agents/skills/supabase-postgres-best-practices/references/advanced-full-text-search.md` (+0 / −55)
- `.agents/skills/supabase-postgres-best-practices/references/advanced-jsonb-indexing.md` (+0 / −49)
- `.agents/skills/supabase-postgres-best-practices/references/conn-idle-timeout.md` (+0 / −46)
- `.agents/skills/supabase-postgres-best-practices/references/conn-limits.md` (+0 / −44)
- `.agents/skills/supabase-postgres-best-practices/references/conn-pooling.md` (+0 / −41)
- `.agents/skills/supabase-postgres-best-practices/references/conn-prepared-statements.md` (+0 / −46)
- `.agents/skills/supabase-postgres-best-practices/references/data-batch-inserts.md` (+0 / −54)
- `.agents/skills/supabase-postgres-best-practices/references/data-n-plus-one.md` (+0 / −53)
- `.agents/skills/supabase-postgres-best-practices/references/data-pagination.md` (+0 / −50)
- `.agents/skills/supabase-postgres-best-practices/references/data-upsert.md` (+0 / −50)
- `.agents/skills/supabase-postgres-best-practices/references/lock-advisory.md` (+0 / −56)
- `.agents/skills/supabase-postgres-best-practices/references/lock-deadlock-prevention.md` (+0 / −68)
- `.agents/skills/supabase-postgres-best-practices/references/lock-short-transactions.md` (+0 / −50)
- `.agents/skills/supabase-postgres-best-practices/references/lock-skip-locked.md` (+0 / −54)
- `.agents/skills/supabase-postgres-best-practices/references/monitor-explain-analyze.md` (+0 / −45)
- `.agents/skills/supabase-postgres-best-practices/references/monitor-pg-stat-statements.md` (+0 / −55)
- `.agents/skills/supabase-postgres-best-practices/references/monitor-vacuum-analyze.md` (+0 / −55)
- `.agents/skills/supabase-postgres-best-practices/references/query-composite-indexes.md` (+0 / −44)
- `.agents/skills/supabase-postgres-best-practices/references/query-covering-indexes.md` (+0 / −40)
- `.agents/skills/supabase-postgres-best-practices/references/query-index-types.md` (+0 / −48)
- `.agents/skills/supabase-postgres-best-practices/references/query-missing-indexes.md` (+0 / −43)
- `.agents/skills/supabase-postgres-best-practices/references/query-partial-indexes.md` (+0 / −45)
- `.agents/skills/supabase-postgres-best-practices/references/schema-constraints.md` (+0 / −80)
- `.agents/skills/supabase-postgres-best-practices/references/schema-data-types.md` (+0 / −46)
- `.agents/skills/supabase-postgres-best-practices/references/schema-foreign-key-indexes.md` (+0 / −59)
- `.agents/skills/supabase-postgres-best-practices/references/schema-lowercase-identifiers.md` (+0 / −55)
- `.agents/skills/supabase-postgres-best-practices/references/schema-partitioning.md` (+0 / −55)
- `.agents/skills/supabase-postgres-best-practices/references/schema-primary-keys.md` (+0 / −61)
- `.agents/skills/supabase-postgres-best-practices/references/security-privileges.md` (+0 / −54)
- `.agents/skills/supabase-postgres-best-practices/references/security-rls-basics.md` (+0 / −50)
- `.agents/skills/supabase-postgres-best-practices/references/security-rls-performance.md` (+0 / −57)
- `.gitignore` (+2 / −0)
- `skills-lock.json` (+0 / −10)

### 2026-11-13 08:20 — Stuti Pandya · [`e062cb1`](https://github.com/stupnd/Bridge/commit/e062cb13ac712c27456ef3c27200c157860d8ceb) · pushed by @stupnd

**Add collected ASL data and project documentation; ignore .DS_Store**

Files changed (23):
- `.DS_Store` (binary)
- `.gitignore` (+2 / −0)
- `data_collected/asl-calibration-2026-10-24T17-43-43-538Z.csv` (+2 / −0)
- `data_collected/asl-calibration-2026-10-24T17-43-51-905Z copy.csv` (+2 / −0)
- `data_collected/asl-calibration-2026-10-24T17-43-51-905Z.csv` (+2 / −0)
- `data_collected/asl-calibration-2026-10-24T17-58-56-004Z.csv` (+2 / −0)
- `data_collected/asl-frames-2026-10-24T17-43-43-538Z.csv` (+401 / −0)
- `data_collected/asl-frames-2026-10-24T17-43-51-905Z copy.csv` (+401 / −0)
- `data_collected/asl-frames-2026-10-24T17-43-51-905Z.csv` (+401 / −0)
- `data_collected/asl-frames-2026-10-24T17-58-56-004Z.csv` (+2592 / −0)
- `data_collected/asl-samples-2026-10-09T14-36-04-514Z.csv` (+25 / −0)
- `documentation/Bridge-diagram-prompt-simple.txt` (+42 / −0)
- `documentation/Bridge-diagram-prompt.txt` (+47 / −0)
- `documentation/Bridge-midterm-breakdown.md` (+240 / −0)
- `documentation/Bridge-report-browser-prompt.txt` (+53 / −0)
- `documentation/Bridge-report-updates.docx` (binary)
- `documentation/Bridge-report-updates.html` (+180 / −0)
- `documentation/CEG4913_Midterm Pres.pptx` (binary)
- `documentation/CEG4913_Midterm_Pres_updated(1).pptx` (binary)
- `documentation/CEG4913_Midterm_Pres_updated.pptx` (binary)
- `documentation/Midterm Report - Bridge (1).pdf` (binary)
- `"documentation/capstone meetings \342\200\223 2026_10_20 16_00 EDT \342\200\223 Notes by Gemini.docx"` (binary)
- `"documentation/capstone pitch meeting \342\200\223 2026_09_21 15_28 EDT \342\200\223 Notes by Gemini.docx"` (binary)

### 2026-11-06 10:25 — Stuti Pandya · [`5e87d0d`](https://github.com/stupnd/Bridge/commit/5e87d0dffe95966b3e5a3571c1c2daf9a0b70d8f) · pushed by @stupnd

**Redesign the frontend: new landing page, login, and app pages**

Adds a landing page, wordmark, and team roadmap page, and restyles login,
translate, learn, collect, lab, glove, and profile around a shared theme.

Files changed (42):
- `.gitignore` (+4 / −0)
- `frontend/.env.capture` (+1 / −0)
- `frontend/PRODUCT.md` (+56 / −0)
- `frontend/index.html` (+4 / −1)
- `frontend/package-lock.json` (+18 / −0)
- `frontend/package.json` (+2 / −0)
- `frontend/src/app/components/Calibration.tsx` (+87 / −13)
- `frontend/src/app/components/DataCollector.tsx` (+469 / −321)
- `frontend/src/app/components/FingerBars.tsx` (+17 / −10)
- `frontend/src/app/components/GloveStatus.tsx` (+7 / −6)
- `frontend/src/app/components/HandDiagram.tsx` (+40 / −65)
- `frontend/src/app/components/Layout.tsx` (+22 / −19)
- `frontend/src/app/components/MotionLab.tsx` (+65 / −56)
- `frontend/src/app/components/ProtectedRoute.tsx` (+6 / −2)
- `frontend/src/app/components/TeachHand.tsx` (+30 / −30)
- `frontend/src/app/components/Wordmark.tsx` (+17 / −0)
- `frontend/src/app/components/common.tsx` (+35 / −40)
- `frontend/src/app/components/landing/Pipeline.tsx` (+112 / −0)
- `frontend/src/app/components/landing/SpellingHand.tsx` (+169 / −0)
- `frontend/src/app/components/landing/TryGlove.tsx` (+106 / −0)
- `frontend/src/app/components/ui/dialog.tsx` (+6 / −6)
- `frontend/src/app/content/landing.ts` (+159 / −0)
- `frontend/src/app/content/roadmap.ts` (+360 / −0)
- `frontend/src/app/context/SensorContext.tsx` (+90 / −25)
- `frontend/src/app/lib/fingers.ts` (+16 / −0)
- `frontend/src/app/lib/flexCalibrationStorage.ts` (+9 / −1)
- `frontend/src/app/lib/gloveSimulator.ts` (+3 / −2)
- `frontend/src/app/lib/handGeometry.ts` (+54 / −0)
- `frontend/src/app/lib/imu.ts` (+2 / −2)
- `frontend/src/app/pages/Collect.tsx` (+3 / −3)
- `frontend/src/app/pages/Glove.tsx` (+89 / −62)
- `frontend/src/app/pages/Lab.tsx` (+299 / −203)
- `frontend/src/app/pages/Landing.tsx` (+259 / −0)
- `frontend/src/app/pages/Learn.tsx` (+152 / −82)
- `frontend/src/app/pages/Login.tsx` (+103 / −60)
- `frontend/src/app/pages/Profile.tsx` (+127 / −24)
- `frontend/src/app/pages/Todo.tsx` (+147 / −0)
- `frontend/src/app/pages/Translate.tsx` (+134 / −42)
- `frontend/src/app/routes.tsx` (+7 / −0)
- `frontend/src/styles/theme.css` (+139 / −153)
- `frontend/src/vite-env.d.ts` (+2 / −0)
- `frontend/vite.config.ts` (+25 / −3)

### 2026-10-23 11:31 — Stuti Pandya · [`5ec7eec`](https://github.com/stupnd/Bridge/commit/5ec7eec9c97a959753fffee814ecfefc6c82d8a2) · pushed by @stupnd

**Replace prototype Supabase tables with a team-only recordings dataset**

- Migrations for team_members, recording_sessions and recordings with
  row-level security: signed-out visitors see nothing, team members read
  everything and write only their own rows
- Collect uploads each sample to the team dataset and retries anything pending
- Lab can train on the whole team's recordings
- Typed Supabase client generated from the schema

Files changed (10):
- `README.md` (+1 / −0)
- `frontend/src/app/components/DataCollector.tsx` (+99 / −2)
- `frontend/src/app/lib/collectData.ts` (+2 / −0)
- `frontend/src/app/lib/teamRecordings.ts` (+102 / −0)
- `frontend/src/app/pages/Lab.tsx` (+17 / −1)
- `frontend/src/database.types.ts` (+135 / −0)
- `frontend/src/supabaseClient.ts` (+2 / −1)
- `supabase/README.md` (+24 / −0)
- `supabase/migrations/20261023152800_recordings_schema.sql` (+125 / −0)
- `supabase/migrations/20261023152902_revoke_unused_grants.sql` (+3 / −0)

### 2026-10-23 11:15 — Stuti Pandya · [`c5db4a4`](https://github.com/stupnd/Bridge/commit/c5db4a46ec295fdf8e6cf9225e3238949edffc01) · pushed by @stupnd

**Ignore Vercel link files**

Files changed (1):
- `.gitignore` (+5 / −1)

### 2026-10-23 11:11 — Stuti Pandya · [`56f1a59`](https://github.com/stupnd/Bridge/commit/56f1a5961716406124126a845279379f5378e4f0) · pushed by @stupnd

**Clean up the frontend for deployment**

- Remove 46 unused Figma/shadcn components and 40 unused packages
- Upgrade Vite to 6.4.4; npm audit is clean
- Read Supabase settings from env vars (.env.example) instead of source
- Stop tracking build output; add Vercel SPA rewrite, favicon and page title
- Add a README and a CI check that type-checks and builds the frontend

Files changed (63):
- `.github/workflows/frontend.yml` (+29 / −0)
- `README.md` (+50 / −0)
- `frontend/.env.example` (+4 / −0)
- `frontend/.gitignore` (+3 / −0)
- `frontend/ATTRIBUTIONS.md` (+1 / −3)
- `frontend/README.md` (+0 / −11)
- `frontend/dist/assets/index-B4Zaqk_m.js` (+0 / −132)
- `frontend/dist/assets/index-LzwFKSW3.css` (+0 / −1)
- `frontend/dist/index.html` (+0 / −16)
- `frontend/guidelines/Guidelines.md` (+0 / −61)
- `frontend/index.html` (+15 / −15)
- `frontend/package-lock.json` (+453 / −2924)
- `frontend/package.json` (+7 / −64)
- `frontend/public/favicon.svg` (+1 / −0)
- `frontend/src/app/components/figma/ImageWithFallback.tsx` (+0 / −27)
- `frontend/src/app/components/ui/accordion.tsx` (+0 / −66)
- `frontend/src/app/components/ui/alert-dialog.tsx` (+0 / −157)
- `frontend/src/app/components/ui/alert.tsx` (+0 / −66)
- `frontend/src/app/components/ui/aspect-ratio.tsx` (+0 / −11)
- `frontend/src/app/components/ui/avatar.tsx` (+0 / −53)
- `frontend/src/app/components/ui/badge.tsx` (+0 / −46)
- `frontend/src/app/components/ui/breadcrumb.tsx` (+0 / −109)
- `frontend/src/app/components/ui/button.tsx` (+0 / −58)
- `frontend/src/app/components/ui/calendar.tsx` (+0 / −75)
- `frontend/src/app/components/ui/card.tsx` (+0 / −92)
- `frontend/src/app/components/ui/carousel.tsx` (+0 / −241)
- `frontend/src/app/components/ui/chart.tsx` (+0 / −353)
- `frontend/src/app/components/ui/checkbox.tsx` (+0 / −32)
- `frontend/src/app/components/ui/collapsible.tsx` (+0 / −33)
- `frontend/src/app/components/ui/command.tsx` (+0 / −177)
- `frontend/src/app/components/ui/context-menu.tsx` (+0 / −252)
- `frontend/src/app/components/ui/drawer.tsx` (+0 / −132)
- `frontend/src/app/components/ui/dropdown-menu.tsx` (+0 / −257)
- `frontend/src/app/components/ui/form.tsx` (+0 / −168)
- `frontend/src/app/components/ui/hover-card.tsx` (+0 / −44)
- `frontend/src/app/components/ui/input-otp.tsx` (+0 / −77)
- `frontend/src/app/components/ui/input.tsx` (+0 / −21)
- `frontend/src/app/components/ui/label.tsx` (+0 / −24)
- `frontend/src/app/components/ui/menubar.tsx` (+0 / −276)
- `frontend/src/app/components/ui/navigation-menu.tsx` (+0 / −168)
- `frontend/src/app/components/ui/pagination.tsx` (+0 / −127)
- `frontend/src/app/components/ui/popover.tsx` (+0 / −48)
- `frontend/src/app/components/ui/progress.tsx` (+0 / −31)
- `frontend/src/app/components/ui/radio-group.tsx` (+0 / −45)
- `frontend/src/app/components/ui/resizable.tsx` (+0 / −56)
- `frontend/src/app/components/ui/scroll-area.tsx` (+0 / −58)
- `frontend/src/app/components/ui/select.tsx` (+0 / −189)
- `frontend/src/app/components/ui/separator.tsx` (+0 / −28)
- `frontend/src/app/components/ui/sheet.tsx` (+0 / −139)
- `frontend/src/app/components/ui/sidebar.tsx` (+0 / −726)
- `frontend/src/app/components/ui/skeleton.tsx` (+0 / −13)
- `frontend/src/app/components/ui/slider.tsx` (+0 / −63)
- `frontend/src/app/components/ui/sonner.tsx` (+0 / −25)
- `frontend/src/app/components/ui/switch.tsx` (+0 / −31)
- `frontend/src/app/components/ui/table.tsx` (+0 / −116)
- `frontend/src/app/components/ui/tabs.tsx` (+0 / −66)
- `frontend/src/app/components/ui/textarea.tsx` (+0 / −18)
- `frontend/src/app/components/ui/toggle-group.tsx` (+0 / −73)
- `frontend/src/app/components/ui/toggle.tsx` (+0 / −47)
- `frontend/src/app/components/ui/tooltip.tsx` (+0 / −61)
- `frontend/src/app/components/ui/use-mobile.ts` (+0 / −21)
- `frontend/src/supabaseClient.ts` (+5 / −4)
- `frontend/vercel.json` (+4 / −0)

### 2026-10-23 10:56 — Stuti Pandya · [`01ab70a`](https://github.com/stupnd/Bridge/commit/01ab70a97e5aef34776ab46cd979e731947c3b82) · pushed by @stupnd

**Smooth predictions, flag unsure letters, and add guided hand recording**

- Translate and Learn vote over the last 300 ms so the letter doesn't flicker
- Report "unsure" (e.g. "E or S?") instead of typing when the two closest
  letters are too alike; threshold adjustable in the Lab
- Lab imports the Collect page's frames CSV and its saved samples directly
- "Teach it your hand": guided recording of every static letter for the wearer
- Robustness test separates wrong letters from unsure/no-letter results

Files changed (6):
- `frontend/src/app/components/MotionLab.tsx` (+1 / −1)
- `frontend/src/app/components/TeachHand.tsx` (+189 / −0)
- `frontend/src/app/lib/signModel.ts` (+101 / −10)
- `frontend/src/app/pages/Lab.tsx` (+60 / −10)
- `frontend/src/app/pages/Learn.tsx` (+10 / −4)
- `frontend/src/app/pages/Translate.tsx` (+14 / −12)

### 2026-10-23 10:51 — Stuti Pandya · [`1e299f3`](https://github.com/stupnd/Bridge/commit/1e299f3ae8c775187b8df9e20930d625a512eeb8) · pushed by @stupnd

**Merge main: Krisha's Collect page, Raspberry Pi TTS**

Keep Krisha's recorder (frame-by-frame capture, IndexedDB autosave, simulator)
and combine it with the shared calibration, bends and render throttling in
SensorContext. Movement Lab now reads the Collect page's samples.

Files changed (20):
- `.gitignore` (+4 / −0)
- `COMMIT_LOG.md` (+63 / −0)
- `RaspPi/Raspberry Pi Setup/Instructions.docx` (binary)
- `RaspPi/Raspberry Pi Setup/watcher.py` (+196 / −0)
- `RaspPi/package-export.txt` (+26 / −0)
- `RaspPi/tts-test/main.py` (+4 / −0)
- `RaspPi/tts-test/modules/.gitignore` (+1 / −0)
- `RaspPi/tts-test/modules/bluetooth.py` (+59 / −0)
- `RaspPi/tts-test/modules/tts.py` (+47 / −0)
- `RaspPi/tts-test/requirements.txt` (binary)
- `frontend/src/app/components/DataCollector.tsx` (+559 / −403)
- `frontend/src/app/components/MotionLab.tsx` (+2 / −3)
- `frontend/src/app/context/SensorContext.tsx` (+96 / −35)
- `frontend/src/app/lib/captureFrames.ts` (+44 / −0)
- `frontend/src/app/lib/collectData.ts` (+159 / −0)
- `frontend/src/app/lib/collectStorage.ts` (+46 / −0)
- `frontend/src/app/lib/gloveSimulator.ts` (+35 / −0)
- `frontend/src/app/lib/recordings.ts` (+23 / −61)
- `frontend/src/app/pages/Collect.tsx` (+9 / −3)
- `frontend/src/app/pages/Profile.tsx` (+3 / −3)

### 2026-10-23 10:42 — Stuti Pandya · [`e4af3b9`](https://github.com/stupnd/Bridge/commit/e4af3b9e92974e3443120dcfbe5883115ff1d50f) · pushed by @stupnd

**Learn letter recognition from samples and add a Lab page**

- Replace hard-coded finger rules with a nearest-neighbour model trained
  on recorded samples (bundled asl-samples.csv); recognizes all 24 static letters
- Translate and Learn practice use the shared model, with confidence and hints
- New Lab page: virtual glove sliders, live glove input, prediction breakdown,
  editable training data (add sample, CSV import/export) and a robustness test
- Restructure the app into Translate, Learn, Glove, Collect and Lab pages

Files changed (29):
- `frontend/package-lock.json` (+0 / −18)
- `frontend/src/app/components/Calibration.tsx` (+73 / −0)
- `frontend/src/app/components/DataCollector.tsx` (+286 / −296)
- `frontend/src/app/components/FingerBars.tsx` (+30 / −0)
- `frontend/src/app/components/FlexSensor.tsx` (+0 / −601)
- `frontend/src/app/components/GloveStatus.tsx` (+33 / −0)
- `frontend/src/app/components/HandDiagram.tsx` (+99 / −0)
- `frontend/src/app/components/HandVisualizer.tsx` (+0 / −520)
- `frontend/src/app/components/Layout.tsx` (+59 / −71)
- `frontend/src/app/components/MotionLab.tsx` (+356 / −0)
- `frontend/src/app/components/common.tsx` (+120 / −0)
- `frontend/src/app/context/SensorContext.tsx` (+90 / −3)
- `frontend/src/app/data/asl-samples.csv` (+25 / −0)
- `frontend/src/app/lib/asl.ts` (+88 / −0)
- `frontend/src/app/lib/imu.ts` (+254 / −0)
- `frontend/src/app/lib/learnProgress.ts` (+63 / −0)
- `frontend/src/app/lib/recordings.ts` (+71 / −0)
- `frontend/src/app/lib/signModel.ts` (+233 / −0)
- `frontend/src/app/pages/Collect.tsx` (+11 / −9)
- `frontend/src/app/pages/Dashboard.tsx` (+0 / −231)
- `frontend/src/app/pages/Glove.tsx` (+147 / −0)
- `frontend/src/app/pages/Lab.tsx` (+441 / −0)
- `frontend/src/app/pages/Learn.tsx` (+370 / −113)
- `frontend/src/app/pages/Login.tsx` (+20 / −10)
- `frontend/src/app/pages/Profile.tsx` (+59 / −97)
- `frontend/src/app/pages/Sensor.tsx` (+0 / −19)
- `frontend/src/app/pages/Translate.tsx` (+111 / −0)
- `frontend/src/app/routes.tsx` (+11 / −8)
- `frontend/src/supabase.tsx` (+0 / −323)

### 2026-10-23 10:42 — Stuti Pandya · [`e624708`](https://github.com/stupnd/Bridge/commit/e6247083e5b8dd65f9410686a88247a81a95a65a) · pushed by @stupnd

**Stream 9-axis data from the glove and add IMU test tools**

- Main firmware sends flex + ICM-20948 readings in one 56-byte BLE packet at ~50 Hz
- Pinky moved to D2 (ADC1) to avoid ADC2 noise while BLE is on
- IMU auto-detects its I2C address and reconnects if it drops out
- Add a browser visualizer for the 9-axis test sketch
- Add a two-hand IMU sketch and an I2C wiring check sketch

Files changed (6):
- `ESP32/9-axis-test/9-axis-test.ino` (+35 / −12)
- `ESP32/9-axis-test/visualizer.html` (+438 / −0)
- `ESP32/esp32/esp32.ino` (+127 / −53)
- `ESP32/i2c-pincheck/i2c-pincheck.ino` (+59 / −0)
- `ESP32/two-hands/two-hands.html` (+662 / −0)
- `ESP32/two-hands/two-hands.ino` (+112 / −0)

### 2026-10-16 12:19 — Krisha · [`22ecfa1`](https://github.com/stupnd/Bridge/commit/22ecfa10630fc688049d97a78a5158f4d39c4f6e) · pushed by @KrishaVeera

**Collect page: frame-by-frame recording for all sign types, CSV export, IndexedDB autosave**

- SensorContext parses IMU + flex from every packet and exposes subscribe() for per-frame capture
- DataCollector drops Supabase; adds hand toggle, free-text label, Static/Moving/None types with editable window, countdown + progress, per-sample rate/IMU warnings, delete-last
- Long-format frames CSV (R_/L_ columns) plus per-session calibration CSV
- Autosave to IndexedDB with restore on load; dev-only glove simulator at 50 Hz

Files changed (7):
- `frontend/src/app/components/DataCollector.tsx` (+403 / −265)
- `frontend/src/app/context/SensorContext.tsx` (+121 / −13)
- `frontend/src/app/lib/captureFrames.ts` (+44 / −0)
- `frontend/src/app/lib/collectData.ts` (+159 / −0)
- `frontend/src/app/lib/collectStorage.ts` (+46 / −0)
- `frontend/src/app/lib/gloveSimulator.ts` (+35 / −0)
- `frontend/src/app/pages/Collect.tsx` (+2 / −1)

### 2026-10-09 08:54 — William · [`d84ee02`](https://github.com/stupnd/Bridge/commit/d84ee0265020c330b5830468b544bef4e64f7215) · pushed by @TheCakeOfTruth

**Merge pull request #7 from stupnd/rasppi-tts**

Set up the Raspberry Pi and text-to-speech

Files changed (9):
- `.gitignore` (+4 / −0)
- `RaspPi/Raspberry Pi Setup/Instructions.docx` (binary)
- `RaspPi/Raspberry Pi Setup/watcher.py` (+196 / −0)
- `RaspPi/package-export.txt` (+26 / −0)
- `RaspPi/tts-test/main.py` (+4 / −0)
- `RaspPi/tts-test/modules/.gitignore` (+1 / −0)
- `RaspPi/tts-test/modules/bluetooth.py` (+59 / −0)
- `RaspPi/tts-test/modules/tts.py` (+47 / −0)
- `RaspPi/tts-test/requirements.txt` (binary)

### 2026-10-02 10:56 — Cake · [`4b4192e`](https://github.com/stupnd/Bridge/commit/4b4192ebdf5ede649767f6694432077e8757d12d) · pushed by @TheCakeOfTruth

**Began work on bluetooth connection**

Files changed (8):
- `RaspPi/Raspberry Pi Setup/Instructions.docx` (binary)
- `RaspPi/Raspberry Pi Setup/watcher.py` (+20 / −14)
- `RaspPi/package-export.txt` (+11 / −1)
- `RaspPi/tts-test/main.py` (+3 / −37)
- `RaspPi/tts-test/modules/.gitignore` (+1 / −0)
- `RaspPi/tts-test/modules/bluetooth.py` (+59 / −0)
- `RaspPi/tts-test/modules/tts.py` (+47 / −0)
- `RaspPi/tts-test/requirements.txt` (binary)

### 2026-09-26 23:39 — Cake · [`646a75f`](https://github.com/stupnd/Bridge/commit/646a75fef230bc63dc46598c850082e7310629c4) · pushed by @TheCakeOfTruth

**Set up the Raspberry Pi, added a test script for text-to-speech**

See setup instructions and package-export for usage instructions.

Files changed (6):
- `.gitignore` (+4 / −0)
- `RaspPi/Raspberry Pi Setup/Instructions.docx` (binary)
- `RaspPi/Raspberry Pi Setup/watcher.py` (+190 / −0)
- `RaspPi/package-export.txt` (+16 / −0)
- `RaspPi/tts-test/main.py` (+38 / −0)
- `RaspPi/tts-test/requirements.txt` (binary)

### 2026-09-25 10:33 — Krisha Veera · [`5282362`](https://github.com/stupnd/Bridge/commit/5282362861425bdef0e9927c42f651e42f9c8b8f) · pushed by @KrishaVeera

**Add ML data-collection page with Supabase sync and CSV export**

Files changed (4):
- `frontend/src/app/components/DataCollector.tsx` (+481 / −0)
- `frontend/src/app/components/Layout.tsx` (+2 / −1)
- `frontend/src/app/pages/Collect.tsx` (+16 / −0)
- `frontend/src/app/routes.tsx` (+2 / −0)

### 2026-09-18 09:26 — Stuti Pandya · [`23d4aca`](https://github.com/stupnd/Bridge/commit/23d4acab5e30209c1af6a5c107d80ef02c1137d5) · pushed by @stupnd

**Improve 9-axis test sketch with I2C scan and column output**

Scans the I2C bus on boot to surface wiring problems, tries both
ICM-20948 addresses (AD0=0/1), and prints one tab-aligned row per
sample instead of four lines.

Files changed (1):
- `ESP32/9-axis-test/9-axis-test.ino` (+55 / −26)

### 2026-09-18 09:24 — Stuti Pandya · [`0f7e17d`](https://github.com/stupnd/Bridge/commit/0f7e17d917cd773ab2e712547d03717a077cdfa3) · pushed by @stupnd

**Add GitHub Action that logs every commit to COMMIT_LOG.md**

Runs on push to main and records author, date, message, and files
changed for each commit, newest first. Seeded with existing history.

Files changed (3):
- `.github/scripts/commit-log.sh` (+67 / −0)
- `.github/workflows/commit-log.yml` (+43 / −0)
- `COMMIT_LOG.md` (+496 / −0)

### 2026-04-13 13:21 — Stuti Pandya · [`f7f2d92`](https://github.com/stupnd/Bridge/commit/f7f2d926bbb0d82c858cbd6e2396de8acd2579bb)

**Refactor to use finger sensors and remove IMU code**

Removed ICM-20948 sensor initialization and related code. Added analog readings for finger sensors instead.

Files changed (1):
- `ESP32/esp32/esp32.ino` (+51 / −63)

### 2026-04-07 16:56 — Stuti Pandya · [`671bb7e`](https://github.com/stupnd/Bridge/commit/671bb7eb3cde102d3810abae31fb09c32bf6e0db)

**Refactor sensor integration and enhance user authentication**

- Updated supabaseClient to use hardcoded Supabase URL and key for testing.
- Introduced ProtectedRoute component to manage user authentication and access control.
- Integrated SensorContext for managing sensor state and connectivity across components.
- Enhanced FlexSensor and HandVisualizer components to utilize context for sensor data.
- Updated Dashboard and Login components to support user authentication with Supabase.
- Improved gesture recognition logic and calibration handling in the Dashboard component.

Files changed (9):
- `frontend/src/app/components/FlexSensor.tsx` (+48 / −81)
- `frontend/src/app/components/HandVisualizer.tsx` (+2 / −45)
- `frontend/src/app/components/ProtectedRoute.tsx` (+19 / −0)
- `frontend/src/app/context/SensorContext.tsx` (+81 / −0)
- `frontend/src/app/pages/Dashboard.tsx` (+193 / −89)
- `frontend/src/app/pages/Login.tsx` (+44 / −23)
- `frontend/src/app/pages/Profile.tsx` (+3 / −1)
- `frontend/src/app/routes.tsx` (+9 / −1)
- `frontend/src/supabaseClient.ts` (+3 / −3)

### 2026-04-01 22:53 — Stuti Pandya · [`9429559`](https://github.com/stupnd/Bridge/commit/9429559c2d7266c813368deda137446327d823a4)

**Update package dependencies and enhance FlexSensor calibration features**

- Added new dependencies for Supabase and TypeScript types in package.json.
- Updated package-lock.json to reflect changes in dependencies.
- Enhanced FlexSensor component with improved calibration functionality, including saving and loading calibration data, and user feedback for calibration steps.
- Introduced a new HandVisualizer route for better integration with the calibration process.

Files changed (6):
- `frontend/package-lock.json` (+75 / −11)
- `frontend/package.json` (+8 / −12)
- `frontend/src/app/components/FlexSensor.tsx` (+138 / −22)
- `frontend/src/app/components/HandVisualizer.tsx` (+563 / −0)
- `frontend/src/app/lib/flexCalibrationStorage.ts` (+67 / −0)
- `frontend/src/app/routes.tsx` (+2 / −0)

### 2026-04-01 10:15 — Stuti Pandya · [`5c46392`](https://github.com/stupnd/Bridge/commit/5c46392182cabc9e347e1c8342d6bd13653e4b0a)

**Merge pull request #6 from stupnd/feature/sensor-calibration**

Feature/sensor calibration

Files changed (53):
- `.agents/skills/supabase-postgres-best-practices/AGENTS.md` (+68 / −0)
- `.agents/skills/supabase-postgres-best-practices/CLAUDE.md` (+68 / −0)
- `.agents/skills/supabase-postgres-best-practices/README.md` (+116 / −0)
- `.agents/skills/supabase-postgres-best-practices/SKILL.md` (+64 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/_contributing.md` (+171 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/_sections.md` (+39 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/_template.md` (+34 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/advanced-full-text-search.md` (+55 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/advanced-jsonb-indexing.md` (+49 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/conn-idle-timeout.md` (+46 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/conn-limits.md` (+44 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/conn-pooling.md` (+41 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/conn-prepared-statements.md` (+46 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/data-batch-inserts.md` (+54 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/data-n-plus-one.md` (+53 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/data-pagination.md` (+50 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/data-upsert.md` (+50 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/lock-advisory.md` (+56 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/lock-deadlock-prevention.md` (+68 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/lock-short-transactions.md` (+50 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/lock-skip-locked.md` (+54 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/monitor-explain-analyze.md` (+45 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/monitor-pg-stat-statements.md` (+55 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/monitor-vacuum-analyze.md` (+55 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/query-composite-indexes.md` (+44 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/query-covering-indexes.md` (+40 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/query-index-types.md` (+48 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/query-missing-indexes.md` (+43 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/query-partial-indexes.md` (+45 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/schema-constraints.md` (+80 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/schema-data-types.md` (+46 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/schema-foreign-key-indexes.md` (+59 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/schema-lowercase-identifiers.md` (+55 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/schema-partitioning.md` (+55 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/schema-primary-keys.md` (+61 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/security-privileges.md` (+54 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/security-rls-basics.md` (+50 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/security-rls-performance.md` (+57 / −0)
- `.gitignore` (+1 / −0)
- `frontend/dist/assets/index-B4Zaqk_m.js` (+132 / −0)
- `frontend/dist/assets/index-LzwFKSW3.css` (+1 / −0)
- `frontend/dist/index.html` (+16 / −0)
- `frontend/package-lock.json` (+180 / −4)
- `frontend/package.json` (+7 / −1)
- `frontend/src/app/components/FlexSensor.tsx` (+464 / −42)
- `frontend/src/app/components/Layout.tsx` (+0 / −1)
- `frontend/src/app/pages/Sensor.tsx` (+1 / −0)
- `frontend/src/supabase.tsx` (+323 / −0)
- `frontend/src/supabaseClient.ts` (+10 / −0)
- `frontend/src/vite-env.d.ts` (+10 / −0)
- `package-lock.json` (+158 / −0)
- `package.json` (+5 / −0)
- `skills-lock.json` (+10 / −0)

### 2026-03-27 11:16 — Stuti Pandya · [`4c1a818`](https://github.com/stupnd/Bridge/commit/4c1a818854ae5e57b5500e62b631f40a9ce85e1b)

**Add .env to .gitignore and update package dependencies**

- Added .env to .gitignore to prevent sensitive information from being tracked.
- Updated frontend package-lock.json and package.json to include new dependencies for Supabase and TypeScript types.
- Enhanced FlexSensor component with gesture recognition and calibration features, including loading profiles from Supabase.
- Introduced new utility functions for gesture classification and sample collection.

Files changed (52):
- `.agents/skills/supabase-postgres-best-practices/AGENTS.md` (+68 / −0)
- `.agents/skills/supabase-postgres-best-practices/CLAUDE.md` (+68 / −0)
- `.agents/skills/supabase-postgres-best-practices/README.md` (+116 / −0)
- `.agents/skills/supabase-postgres-best-practices/SKILL.md` (+64 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/_contributing.md` (+171 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/_sections.md` (+39 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/_template.md` (+34 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/advanced-full-text-search.md` (+55 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/advanced-jsonb-indexing.md` (+49 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/conn-idle-timeout.md` (+46 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/conn-limits.md` (+44 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/conn-pooling.md` (+41 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/conn-prepared-statements.md` (+46 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/data-batch-inserts.md` (+54 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/data-n-plus-one.md` (+53 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/data-pagination.md` (+50 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/data-upsert.md` (+50 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/lock-advisory.md` (+56 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/lock-deadlock-prevention.md` (+68 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/lock-short-transactions.md` (+50 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/lock-skip-locked.md` (+54 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/monitor-explain-analyze.md` (+45 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/monitor-pg-stat-statements.md` (+55 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/monitor-vacuum-analyze.md` (+55 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/query-composite-indexes.md` (+44 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/query-covering-indexes.md` (+40 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/query-index-types.md` (+48 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/query-missing-indexes.md` (+43 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/query-partial-indexes.md` (+45 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/schema-constraints.md` (+80 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/schema-data-types.md` (+46 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/schema-foreign-key-indexes.md` (+59 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/schema-lowercase-identifiers.md` (+55 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/schema-partitioning.md` (+55 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/schema-primary-keys.md` (+61 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/security-privileges.md` (+54 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/security-rls-basics.md` (+50 / −0)
- `.agents/skills/supabase-postgres-best-practices/references/security-rls-performance.md` (+57 / −0)
- `.gitignore` (+1 / −0)
- `frontend/dist/assets/index-B4Zaqk_m.js` (+132 / −0)
- `frontend/dist/assets/index-LzwFKSW3.css` (+1 / −0)
- `frontend/dist/index.html` (+16 / −0)
- `frontend/package-lock.json` (+180 / −4)
- `frontend/package.json` (+7 / −1)
- `frontend/src/app/components/FlexSensor.tsx` (+388 / −80)
- `frontend/src/app/components/Layout.tsx` (+0 / −1)
- `frontend/src/supabase.tsx` (+323 / −0)
- `frontend/src/supabaseClient.ts` (+10 / −0)
- `frontend/src/vite-env.d.ts` (+10 / −0)
- `package-lock.json` (+158 / −0)
- `package.json` (+5 / −0)
- `skills-lock.json` (+10 / −0)

### 2026-03-26 14:12 — Stuti Pandya · [`7b744c8`](https://github.com/stupnd/Bridge/commit/7b744c8fc28454020ee70dcd9ad24dd17657e5d5)

**Add flex sensor BLE integration and calibration UI**

Files changed (2):
- `frontend/src/app/components/FlexSensor.tsx` (+154 / −40)
- `frontend/src/app/pages/Sensor.tsx` (+1 / −0)

### 2026-03-20 10:16 — William · [`60cc0f2`](https://github.com/stupnd/Bridge/commit/60cc0f210388a10a5470cace023d6bb3d2197af0)

**Merge pull request #5 from stupnd/feature/9axis-sensor-integration**

Merged from Feature/9axis sensor integration
Adds code for transmitting all 9-axis sensor data and a test flex sensor from the ESP32, updated the python test script accordingly.

Files changed (5):
- `ESP32/9-axis-test/9-axis-test.ino` (+49 / −0)
- `ESP32/esp32/esp32.ino` (+63 / −6)
- `ESP32/esp32/flex.ino` (+0 / −30)
- `ESP32/old/flex.ino` (+30 / −0)
- `ESP32/test_script.py` (+7 / −2)

### 2026-03-18 16:37 — Cake · [`646b943`](https://github.com/stupnd/Bridge/commit/646b943c739010b58b5d022ffbadb9b50a9b9129)

**Update ESP32 code to transmit sensor data**

Also updated test_script.py to read the data

Files changed (4):
- `ESP32/esp32/esp32.ino` (+63 / −6)
- `ESP32/esp32/flex.ino` (+0 / −30)
- `ESP32/old/flex.ino` (+30 / −0)
- `ESP32/test_script.py` (+7 / −2)

### 2026-03-13 11:10 — Cake · [`8009efc`](https://github.com/stupnd/Bridge/commit/8009efcacd17786bb1619b871c6ac89310217f82)

**Uploaded working code for the 9-axis sensor**

It prints the numbers.

Files changed (1):
- `ESP32/9-axis-test/9-axis-test.ino` (+49 / −0)

### 2026-02-26 21:27 — Stuti Pandya · [`58196a9`](https://github.com/stupnd/Bridge/commit/58196a9e8900c61c624daba7fd46753eca1ebeb8)

**Add BLE functionality for FlexSensor in ESP32 project**

- Created a new flex.ino file to implement Bluetooth Low Energy (BLE) service for the FlexSensor.
- Set up BLE characteristics to read and notify flex sensor values.
- Integrated analog reading of flex values and established BLE advertising for connectivity.

Files changed (1):
- `ESP32/esp32/flex.ino` (+30 / −0)

### 2026-02-26 20:35 — Stuti Pandya · [`c01b56d`](https://github.com/stupnd/Bridge/commit/c01b56d93a909a2c32723097c80ca48489e23c33)

**Add Sensor page and FlexSensor component for ESP32 glove connectivity**

- Introduced a new Sensor page to the routing structure.
- Added FlexSensor component to handle Bluetooth connectivity and display flex values.
- Updated Layout component to include navigation for the new Sensor page.

Files changed (4):
- `frontend/src/app/components/FlexSensor.tsx` (+96 / −0)
- `frontend/src/app/components/Layout.tsx` (+1 / −0)
- `frontend/src/app/pages/Sensor.tsx` (+18 / −0)
- `frontend/src/app/routes.tsx` (+2 / −0)

### 2026-02-24 20:39 — William · [`ae916b2`](https://github.com/stupnd/Bridge/commit/ae916b29135f49cd54ec9d23f07ae01026678bc3)

**Merge pull request #4 from stupnd/william**

Created ESP32 sample program

Files changed (2):
- `ESP32/esp32/esp32.ino` (+48 / −0)
- `ESP32/test_script.py` (+52 / −0)

### 2026-02-24 20:39 — Cake · [`53a0d0a`](https://github.com/stupnd/Bridge/commit/53a0d0abd7da425ab6ed8d25e3d82c60956918dd)

**Updated ESP32 sample program**

Files changed (2):
- `ESP32/esp32/esp32.ino` (+13 / −5)
- `ESP32/test_script.py` (+40 / −6)

### 2026-02-24 18:26 — Cake · [`e7e1097`](https://github.com/stupnd/Bridge/commit/e7e10977dd913266dd57b99133e072bfce176bba)

**Create test script for BLE communication between ESP32 and Laptop**

Files changed (2):
- `ESP32/esp32/esp32.ino` (+40 / −0)
- `ESP32/test_script.py` (+18 / −0)

### 2026-02-13 10:04 — Gauthier-Balemba · [`84a764e`](https://github.com/stupnd/Bridge/commit/84a764e6471fa95f02e793ccbbf05eb4ef80a326)

**Add files via upload**

Files changed (1):
- `RaspPi/raspberry-pi-4-datasheet.pdf` (binary)

### 2026-02-13 10:01 — Gauthier-Balemba · [`6d2fabf`](https://github.com/stupnd/Bridge/commit/6d2fabf1f712bdba80431685f519396c5d3cf4ce)

**Add files via upload**

Files changed (1):
- `ESP32/esp32_datasheet_en.pdf` (binary)

### 2026-02-13 09:57 — Gauthier-Balemba · [`89df8b2`](https://github.com/stupnd/Bridge/commit/89df8b2f788a640a64074e6fcbaa77b7ec768f2f)

**Add files via upload**

Files changed (1):
- `ESP32/ICM-20948-9 Axis sensor-Technical sheet.pdf` (binary)

### 2026-02-06 09:45 — Stuti Pandya · [`85ef533`](https://github.com/stupnd/Bridge/commit/85ef5332a4701d9c59d5ee726e321705b2550cc5)

**Initialize frontend project for Sign Language Translation App UI. Added essential files including package.json, package-lock.json, and index.html. Implemented routing structure with components for Login, Dashboard, Learn, and Profile. Included layout and navigation components for user interface. Added guidelines for project development.**

Files changed (87):
- `.DS_Store` (binary)
- `.gitignore` (+1 / −0)
- `GUI/.gitignore` (+0 / −28)
- `GUI/README.md` (+0 / −151)
- `GUI/package-lock.json` (+0 / −17463)
- `GUI/package.json` (+0 / −34)
- `GUI/public/index.html` (+0 / −14)
- `GUI/src/App.css` (+0 / −53)
- `GUI/src/App.js` (+0 / −59)
- `GUI/src/components/SensorDisplay.css` (+0 / −86)
- `GUI/src/components/SensorDisplay.js` (+0 / −44)
- `GUI/src/components/SensorGraph.css` (+0 / −65)
- `GUI/src/components/SensorGraph.js` (+0 / −80)
- `GUI/src/index.css` (+0 / −14)
- `GUI/src/index.js` (+0 / −11)
- `frontend/.gitignore` (+28 / −0)
- `frontend/ATTRIBUTIONS.md` (+3 / −0)
- `frontend/README.md` (+11 / −0)
- `frontend/guidelines/Guidelines.md` (+61 / −0)
- `frontend/index.html` (+15 / −0)
- `frontend/package-lock.json` (+5511 / −0)
- `frontend/package.json` (+89 / −0)
- `frontend/postcss.config.mjs` (+15 / −0)
- `frontend/src/app/App.tsx` (+6 / −0)
- `frontend/src/app/components/Layout.tsx` (+85 / −0)
- `frontend/src/app/components/figma/ImageWithFallback.tsx` (+27 / −0)
- `frontend/src/app/components/ui/accordion.tsx` (+66 / −0)
- `frontend/src/app/components/ui/alert-dialog.tsx` (+157 / −0)
- `frontend/src/app/components/ui/alert.tsx` (+66 / −0)
- `frontend/src/app/components/ui/aspect-ratio.tsx` (+11 / −0)
- `frontend/src/app/components/ui/avatar.tsx` (+53 / −0)
- `frontend/src/app/components/ui/badge.tsx` (+46 / −0)
- `frontend/src/app/components/ui/breadcrumb.tsx` (+109 / −0)
- `frontend/src/app/components/ui/button.tsx` (+58 / −0)
- `frontend/src/app/components/ui/calendar.tsx` (+75 / −0)
- `frontend/src/app/components/ui/card.tsx` (+92 / −0)
- `frontend/src/app/components/ui/carousel.tsx` (+241 / −0)
- `frontend/src/app/components/ui/chart.tsx` (+353 / −0)
- `frontend/src/app/components/ui/checkbox.tsx` (+32 / −0)
- `frontend/src/app/components/ui/collapsible.tsx` (+33 / −0)
- `frontend/src/app/components/ui/command.tsx` (+177 / −0)
- `frontend/src/app/components/ui/context-menu.tsx` (+252 / −0)
- `frontend/src/app/components/ui/dialog.tsx` (+135 / −0)
- `frontend/src/app/components/ui/drawer.tsx` (+132 / −0)
- `frontend/src/app/components/ui/dropdown-menu.tsx` (+257 / −0)
- `frontend/src/app/components/ui/form.tsx` (+168 / −0)
- `frontend/src/app/components/ui/hover-card.tsx` (+44 / −0)
- `frontend/src/app/components/ui/input-otp.tsx` (+77 / −0)
- `frontend/src/app/components/ui/input.tsx` (+21 / −0)
- `frontend/src/app/components/ui/label.tsx` (+24 / −0)
- `frontend/src/app/components/ui/menubar.tsx` (+276 / −0)
- `frontend/src/app/components/ui/navigation-menu.tsx` (+168 / −0)
- `frontend/src/app/components/ui/pagination.tsx` (+127 / −0)
- `frontend/src/app/components/ui/popover.tsx` (+48 / −0)
- `frontend/src/app/components/ui/progress.tsx` (+31 / −0)
- `frontend/src/app/components/ui/radio-group.tsx` (+45 / −0)
- `frontend/src/app/components/ui/resizable.tsx` (+56 / −0)
- `frontend/src/app/components/ui/scroll-area.tsx` (+58 / −0)
- `frontend/src/app/components/ui/select.tsx` (+189 / −0)
- `frontend/src/app/components/ui/separator.tsx` (+28 / −0)
- `frontend/src/app/components/ui/sheet.tsx` (+139 / −0)
- `frontend/src/app/components/ui/sidebar.tsx` (+726 / −0)
- `frontend/src/app/components/ui/skeleton.tsx` (+13 / −0)
- `frontend/src/app/components/ui/slider.tsx` (+63 / −0)
- `frontend/src/app/components/ui/sonner.tsx` (+25 / −0)
- `frontend/src/app/components/ui/switch.tsx` (+31 / −0)
- `frontend/src/app/components/ui/table.tsx` (+116 / −0)
- `frontend/src/app/components/ui/tabs.tsx` (+66 / −0)
- `frontend/src/app/components/ui/textarea.tsx` (+18 / −0)
- `frontend/src/app/components/ui/toggle-group.tsx` (+73 / −0)
- `frontend/src/app/components/ui/toggle.tsx` (+47 / −0)
- `frontend/src/app/components/ui/tooltip.tsx` (+61 / −0)
- `frontend/src/app/components/ui/use-mobile.ts` (+21 / −0)
- `frontend/src/app/components/ui/utils.ts` (+6 / −0)
- `frontend/src/app/pages/Dashboard.tsx` (+127 / −0)
- `frontend/src/app/pages/Learn.tsx` (+140 / −0)
- `frontend/src/app/pages/Login.tsx` (+83 / −0)
- `frontend/src/app/pages/Profile.tsx` (+115 / −0)
- `frontend/src/app/routes.tsx` (+22 / −0)
- `frontend/src/main.tsx` (+7 / −0)
- `frontend/src/styles/fonts.css` (+0 / −0)
- `frontend/src/styles/index.css` (+3 / −0)
- `frontend/src/styles/tailwind.css` (+4 / −0)
- `frontend/src/styles/theme.css` (+181 / −0)
- `frontend/tsconfig.json` (+31 / −0)
- `frontend/tsconfig.node.json` (+11 / −0)
- `frontend/vite.config.ts` (+22 / −0)

### 2026-02-04 13:51 — Stuti Pandya · [`40c15a0`](https://github.com/stupnd/Bridge/commit/40c15a01e134201961495fdf042a00b797927a3d)

**Merge pull request #3 from stupnd/william**

William

Files changed (2):
- `ESP32/README.md` (+1 / −0)
- `RaspPi/README.md` (+2 / −0)

### 2026-02-04 13:50 — Stuti Pandya · [`5b0fb74`](https://github.com/stupnd/Bridge/commit/5b0fb74ec8d632edd3036f712b667fca660894d8)

**Merge pull request #2 from stupnd/main**

Merge pull request #1 from stupnd/william

Files changed (0):
- _(none)_

### 2026-02-04 13:49 — Cake · [`d89f87a`](https://github.com/stupnd/Bridge/commit/d89f87a2eaa7353243693db33628b00e55c1824a)

**Added new folders**

Files changed (2):
- `ESP32/README.md` (+1 / −0)
- `RaspPi/README.md` (+2 / −0)

### 2026-02-04 13:47 — Stuti Pandya · [`4e11c73`](https://github.com/stupnd/Bridge/commit/4e11c738b59cc8d90c4a3cc67659c1096cb40f84)

**Merge pull request #1 from stupnd/william**

Organized into folders

Files changed (26):
- `.gitignore` (+0 / −28)
- `GUI/.gitignore` (+28 / −0)
- `GUI/README.md` (+151 / −0)
- `GUI/package-lock.json` (+17463 / −0)
- `GUI/package.json` (+34 / −0)
- `GUI/public/index.html` (+14 / −0)
- `GUI/src/App.css` (+53 / −0)
- `GUI/src/App.js` (+59 / −0)
- `GUI/src/components/SensorDisplay.css` (+86 / −0)
- `GUI/src/components/SensorDisplay.js` (+44 / −0)
- `GUI/src/components/SensorGraph.css` (+65 / −0)
- `GUI/src/components/SensorGraph.js` (+80 / −0)
- `GUI/src/index.css` (+14 / −0)
- `GUI/src/index.js` (+11 / −0)
- `README.md` (+0 / −151)
- `package-lock.json` (+0 / −17463)
- `package.json` (+0 / −34)
- `public/index.html` (+0 / −14)
- `src/App.css` (+0 / −53)
- `src/App.js` (+0 / −59)
- `src/components/SensorDisplay.css` (+0 / −86)
- `src/components/SensorDisplay.js` (+0 / −44)
- `src/components/SensorGraph.css` (+0 / −65)
- `src/components/SensorGraph.js` (+0 / −80)
- `src/index.css` (+0 / −14)
- `src/index.js` (+0 / −11)

### 2026-02-04 13:45 — Cake · [`3f9e66b`](https://github.com/stupnd/Bridge/commit/3f9e66bab846e7b9e9b086fbc56921f19bd40847)

**Organized into folders**

Files changed (26):
- `.gitignore` (+0 / −28)
- `GUI/.gitignore` (+28 / −0)
- `GUI/README.md` (+151 / −0)
- `GUI/package-lock.json` (+17463 / −0)
- `GUI/package.json` (+34 / −0)
- `GUI/public/index.html` (+14 / −0)
- `GUI/src/App.css` (+53 / −0)
- `GUI/src/App.js` (+59 / −0)
- `GUI/src/components/SensorDisplay.css` (+86 / −0)
- `GUI/src/components/SensorDisplay.js` (+44 / −0)
- `GUI/src/components/SensorGraph.css` (+65 / −0)
- `GUI/src/components/SensorGraph.js` (+80 / −0)
- `GUI/src/index.css` (+14 / −0)
- `GUI/src/index.js` (+11 / −0)
- `README.md` (+0 / −151)
- `package-lock.json` (+0 / −17463)
- `package.json` (+0 / −34)
- `public/index.html` (+0 / −14)
- `src/App.css` (+0 / −53)
- `src/App.js` (+0 / −59)
- `src/components/SensorDisplay.css` (+0 / −86)
- `src/components/SensorDisplay.js` (+0 / −44)
- `src/components/SensorGraph.css` (+0 / −65)
- `src/components/SensorGraph.js` (+0 / −80)
- `src/index.css` (+0 / −14)
- `src/index.js` (+0 / −11)

### 2026-02-04 13:40 — Stuti Pandya · [`470329a`](https://github.com/stupnd/Bridge/commit/470329ad02a445f6436037692f53b36a13dbfb12)

**Initialize ASL Glove Sensor Dashboard project with essential files. Added .gitignore, package.json, and package-lock.json for dependency management. Created main application structure including App.js, components for sensor display and graph, and basic styling. Included README for project overview and setup instructions.**

Files changed (13):
- `.gitignore` (+28 / −0)
- `README.md` (+151 / −0)
- `package-lock.json` (+17463 / −0)
- `package.json` (+34 / −0)
- `public/index.html` (+14 / −0)
- `src/App.css` (+53 / −0)
- `src/App.js` (+59 / −0)
- `src/components/SensorDisplay.css` (+86 / −0)
- `src/components/SensorDisplay.js` (+44 / −0)
- `src/components/SensorGraph.css` (+65 / −0)
- `src/components/SensorGraph.js` (+80 / −0)
- `src/index.css` (+14 / −0)
- `src/index.js` (+11 / −0)
