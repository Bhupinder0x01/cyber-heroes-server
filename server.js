/* Cyber Heroes Academy - classroom server
 *
 * Teacher screen: /host            (asks for TEACHER_PIN, connects to /ws?role=host&pin=...)
 * Student screen: /?c=<CODE>       (the link the teacher copies, connects to /ws?c=<CODE>)
 *
 * Nothing a student types is required to be remembered by the browser: every result the
 * server receives is appended to data/results.json, so a page refresh, a server restart, a
 * teacher reset or a lost WebSocket never throws a class's results away. Download them with
 * the "All results" button, or straight from results.txt (PIN protected).
 */
const express=require('express'),http=require('http'),path=require('path'),crypto=require('crypto'),os=require('os'),fs=require('fs');
const {WebSocketServer}=require('ws');
const PIN=process.env.TEACHER_PIN||'teacher123',PORT=process.env.PORT||3000;
const nc=()=>crypto.randomBytes(3).toString('hex');

/* Where results are kept. On a hosting platform the app folder may be wiped or read-only,
 * so production defaults to a temp folder; on a teacher laptop it stays in ./data. */
const DATA=process.env.RESULTS_DIR||(process.env.NODE_ENV==='production'?path.join(os.tmpdir(),'cyber-heroes'):path.join(__dirname,'data'));
const FILE=path.join(DATA,'results.json');

const app=express(),pub=path.join(__dirname,'public');
app.use(express.static(pub,{index:'index.html'}));
app.get('/host',(q,r)=>r.sendFile(path.join(pub,'index.html')));

/* ---------------- durable store ----------------
 * live  = the students on the current activity episode (cleared by a reset, as before)
 * vault = every result ever seen, newest per student name (never cleared)               */
let code=nc(),ctl={i:0,ep:0};
const live=new Map(),vault=new Map();
const authed=q=>q.get('x-pin')===PIN||q.query.pin===PIN;
const nk=p=>String(p.n).slice(0,30).toLowerCase();   // one student = one name, whatever the capitalisation

function load(){
 try{const d=JSON.parse(fs.readFileSync(FILE,'utf8'));
  if(!d||typeof d!=='object')return;
  if(d.ctl&&Number.isInteger(d.ctl.i)&&Number.isInteger(d.ctl.ep))ctl=d.ctl;
  if(typeof d.code==='string'&&/^[0-9a-f]{6}$/i.test(d.code))code=d.code;      // old student links keep working
  if(Array.isArray(d.results))d.results.forEach(p=>{if(!p||typeof p.n!=='string')return;
   vault.set(nk(p),p);if(p.e===ctl.ep)live.set(nk(p),p)});
  if(vault.size)console.log('Restored '+vault.size+' saved result(s) from '+FILE);
 }catch(e){if(e.code!=='ENOENT')console.log('Could not read '+FILE+': '+e.message)}}

let dirty=false;
function flush(){
 if(!dirty)return;dirty=false;
 try{fs.mkdirSync(DATA,{recursive:true});
  const tmp=FILE+'.tmp';
  fs.writeFileSync(tmp,JSON.stringify({saved:new Date().toISOString(),code,ctl,results:[...vault.values()]},null,1));
  fs.renameSync(tmp,FILE)}catch(e){dirty=true;console.log('Could not save results to '+FILE+': '+e.message)}}
const reportTxt=p=>{const sc=p.sc||{},ab=sc.AB||[],g=k=>sc[k]==null?'not played':sc[k];
 const games=Object.keys(sc).filter(k=>k!=='A'&&k!=='A2'&&k!=='AB').map(k=>'  '+k+': '+g(k)).join('\n')||'  none';
 const A=sc.A,A2=sc.A2,l=A>=17?['Excellent']:A>=14?['Good']:A>=10?['Average']:A==null?['not submitted']:['Needs attention'];
 const l2=A2>=17?['Excellent']:A2>=13?['Good']:A2>=10?['Average']:A2==null?['not submitted']:['Needs attention'];
 return `CYBER SAFETY - DAY 1 RESULT\nStudent: ${p.n}\nSaved: ${new Date(p.ts||Date.now()).toLocaleString()}\n\nGAMES\n${games}\n\nASSESSMENT 1 (20 marks)\nA MCQs: ${ab[0]??'-'}/5\nB Visual: ${ab[1]??'-'}/6\nC MCQs: ${ab[2]??'-'}/6\nD Short answer: ${ab[3]??'-'}/3\nTOTAL 1: ${A==null?'not submitted':A+'/20 ('+l[0]+')'}\n\nASSESSMENT 2 (Grade 7 – 20 basic MCQs, 20 marks)\nTOTAL 2: ${A2==null?'not submitted':A2+'/20 ('+l2[0]+')'}\n\nWRITTEN ANSWER (Section D)\nShort answer: ${(p.tx||[])[0]||'-'}\n`};
const hasResult=p=>!!(p&&((p.sc&&(p.sc.A!=null||p.sc.A2!=null))||p.raw));
/* Teacher resets start a new episode, and a student then sends an empty presence.
   Never let that empty update throw away a result the student already handed in. */
function remember(k,p){
 const prev=vault.get(k);
 if(prev&&hasResult(prev)&&!hasResult(p)){vault.set(k,{...prev,seen:Date.now()});return}
 vault.set(k,p)}
function allResults(){
 if(!vault.size)return 'No results saved yet.\n';
 return 'CYBER HEROES - CLASS RESULTS\nSaved on server: '+FILE+'  ('+vault.size+' students)\nDownloaded: '+new Date().toLocaleString()+'\n\n'
  +[...vault.values()].sort((a,b)=>(a.ts||0)-(b.ts||0))
   .map(p=>typeof p.raw==='string'&&p.raw?p.raw:reportTxt(p)).join('\n'+'='.repeat(40)+'\n\n')+'\n';
}
load();
setInterval(flush,2000);
['SIGINT','SIGTERM'].forEach(s=>process.on(s,()=>{flush();process.exit(0)}));

/* ---------------- download / inspect results (PIN required) ---------------- */
app.get('/results.txt',(q,r)=>{if(!authed(q))return r.status(401).type('text/plain').send('Wrong PIN\n');
 flush();r.type('text/plain').set('Content-Disposition','attachment; filename="class_results.txt"').send(allResults())});
app.get('/api/results',(q,r)=>{if(!authed(q))return r.status(401).json({error:'wrong pin'});
 flush();r.json({code,ctl,count:vault.size,file:FILE,students:[...vault.values()]})});

/* ---------------- realtime ---------------- */
const srv=http.createServer(app),wss=new WebSocketServer({server:srv,path:'/ws'});
const J=o=>JSON.stringify(o),send=(w,o)=>{if(w&&w.readyState===1)w.send(J(o))};
const pushPeers=()=>send(host,{t:'peers',list:[...live.values()]});
const studs=new Set();let host=null;

wss.on('connection',(ws,req)=>{
 const u=new URL(req.url,'http://x');ws.alive=true;ws.on('pong',()=>ws.alive=true);
 if(u.searchParams.get('role')==='host'){
  if(u.searchParams.get('pin')!==PIN){send(ws,{t:'bad'});return ws.close()}
  if(host&&host!==ws)host.close();host=ws;
  send(ws,{t:'code',code});send(ws,{t:'ctl',...ctl});pushPeers();
  ws.on('message',d=>{let m;try{m=JSON.parse(d)}catch{return}
   if(m.t==='ctl'&&Number.isInteger(m.i)){
    if(m.ep!==ctl.ep)live.clear();                                  // reset: students go back to the name screen
    ctl={i:m.i,ep:m.ep};dirty=true;
    studs.forEach(s=>send(s,{t:'ctl',...ctl}));pushPeers()}
   else if(m.t==='newcode'){code=nc();dirty=true;
    studs.forEach(s=>{send(s,{t:'replaced'});s.close()});studs.clear();
    send(ws,{t:'code',code})}});
  ws.on('close',()=>{if(host===ws)host=null});return}

 if(u.searchParams.get('c')!==code){send(ws,{t:'bad'});return ws.close()}
 studs.add(ws);send(ws,{t:'ctl',...ctl});
 ws.on('message',d=>{if(d.length>9000)return;let m;try{m=JSON.parse(d)}catch{return}
  if(m.t==='pres'&&m.p&&typeof m.p.n==='string'&&m.p.n){
   const n=m.p.n.slice(0,30),p={n,e:m.p.e,sc:m.p.sc||{},tx:Array.isArray(m.p.tx)?m.p.tx.map(t=>String(t).slice(0,300)):[],
    raw:typeof m.p.raw==='string'?m.p.raw.slice(0,6000):'',ts:Date.now()};
   const k=n.slice(0,30).toLowerCase();
   live.set(k,p);remember(k,p);dirty=true;pushPeers()}});
 ws.on('close',()=>studs.delete(ws));
});
setInterval(()=>{flush();wss.clients.forEach(w=>{if(!w.alive)return w.terminate();w.alive=false;w.ping()})},30000);

srv.listen(PORT,()=>{console.log('Cyber Heroes running on port '+PORT+'\nTeacher page: /host  (PIN: '+(process.env.TEACHER_PIN?'set via TEACHER_PIN':'teacher123 - CHANGE IT!')+')');
 console.log('Results file: '+FILE+'  ('+vault.size+' saved)');
 for(const l of Object.values(os.networkInterfaces()))for(const a of l)if(a.family==='IPv4'&&!a.internal)console.log('On this Wi-Fi: http://'+a.address+':'+PORT+'/host')});
