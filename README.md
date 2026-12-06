# Cyber Heroes Academy – classroom server

One teacher screen + any number of student computers. No student accounts. Nothing is saved on the server: results live in memory until you reset or restart.

## Option A – Free online hosting (Render.com)
1. Create a free GitHub account, make a new repository and upload this whole folder.
2. On render.com: New + → **Web Service** → connect that repository.
3. Settings: Runtime **Node**, Build command `npm install`, Start command `npm start`.
4. Add an environment variable **TEACHER_PIN** = your secret PIN (do this! default is insecure).
5. Deploy. You get an address like `https://cyber-heroes.onrender.com`.
6. Open `https://YOUR-ADDRESS/host`, enter your PIN, click **🔗 Student link**, copy it and open it on the student computers (or share it in your school chat). “New link” makes a fresh link for the next batch.

Free Render apps sleep when idle – open /host 1–2 minutes before class. Railway.app and Fly.io work the same way (any host that runs Node 18+ with WebSockets).

## Option B – No internet needed (teacher laptop, same Wi-Fi)
1. Install Node.js 18+ from nodejs.org.
2. In this folder run: `npm install` then `TEACHER_PIN=1234 npm start` (Windows: `set TEACHER_PIN=1234 && npm start`).
3. The console prints an address such as `http://192.168.1.20:3000/host`. Open that on the teacher laptop (use this address, not “localhost”), click **Student link**, and open the link on student machines on the same network.

## Notes
- Teacher: ⬅️ ➡️ / dropdown change every student screen; 📥 All results downloads one .txt; 🔄 Reset needs the 4-digit code and sends everyone back to the name screen.
- Download results BEFORE resetting or restarting the server.
- Only one teacher session at a time per server.
