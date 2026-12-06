# Cyber Heroes Academy – classroom server

One teacher screen + any number of student computers. No student accounts.

**Results are saved twice** – in each student's browser *and* on the server (`data/results.json`) – so a page refresh, a teacher reset, or a server restart never throws a class's results away.

## Option A – Host online (Render.com)

1. Repository: https://github.com/Bhupinder0x01/cyber-heroes-server
2. On render.com: **New → Web Service** (NOT "Static Site" – a static site cannot run Node or WebSockets).
3. Connect the repository. Branch **main**. Root Directory: leave **empty**.
4. Build command `npm install` · Start command `npm start` · Runtime **Node** · Instance **Free**.
5. Environment Variables → add **TEACHER_PIN** = your secret PIN. (Do this – the built-in default is guessable.)
   Do **not** set `PORT`; Render sets it and the server reads it.
6. Deploy. You get an address like `https://cyber-heroes-server.onrender.com`.
7. Open `https://YOUR-ADDRESS/host`, enter your PIN, press **🔗 Student link**, then open that link on the student computers (or paste it into your class chat). **🆕 New link** starts a fresh class.
8. **📥 All results** downloads every result the server has stored – including results from students who refreshed, from earlier sessions, and from before a reset.

Free Render instances sleep when idle: open `/host` 1–2 minutes before class. Railway.app and Fly.io work the same way (any host running Node 18+ with WebSockets).

> Free hosting is ephemeral: Render's disk is wiped on redeploy. `data/results.json` survives restarts, not redeploys – so download results with **📥 All results** at the end of every class. For permanent storage attach a Render database or keep a copy on your own machine.

## Option B – No internet (teacher laptop, same Wi-Fi)

1. Install Node.js 18+ from nodejs.org.
2. In this folder: `npm install` then `TEACHER_PIN=1234 npm start` (Windows: `set TEACHER_PIN=1234 && npm start`).
3. The console prints the results file path and an address such as `http://192.168.1.20:3000/host`. Open that on the teacher laptop (use that address, not "localhost"), press **🔗 Student link**, and open the link on student machines on the same network.
4. Results accumulate in `data/results.json` (override the folder with `RESULTS_DIR=/some/path`).

## How a class runs

- **Teacher** `/host`: PIN once, then ⬅️ ➡️ or the dropdown drive every student screen. Roster shows each student's name, games score and quiz score.
- **Students** get `/?c=<CODE>` from the **🔗 Student link** button (also saved to `student_link.txt`). They type their name and follow along.
- **🔄 Reset** asks for a 4-digit code, then sends every student back to the name screen for a new activity. Submitted results are **not** deleted – press **📚 My saved results** on a student machine to see them again.
- **📥 All results** → `class_results.txt`. Also available directly: `GET /results.txt` (needs the PIN) and `GET /api/results` (JSON).
- Only one teacher session per server at a time.

## Endpoints

| Path | Needs PIN | Purpose |
|---|---|---|
| `/` | – | Student page (`/?c=CODE`) |
| `/host` | – (asks for it) | Teacher page |
| `/ws?role=host&pin=…` | yes | Teacher realtime control |
| `/ws?c=CODE` | link code | Student realtime |
| `/results.txt` | yes | All saved results as one .txt |
| `/api/results` | yes | All saved results as JSON |
