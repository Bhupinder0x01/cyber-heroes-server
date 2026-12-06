const express=require('express'),http=require('http'),path=require('path'),crypto=require('crypto'),os=require('os');
const {WebSocketServer}=require('ws');
const PIN=process.env.TEACHER_PIN||'teacher123',PORT=process.env.PORT||3000;
const app=express(),pub=path.join(__dirname,'public');
app.use(express.static(pub,{index:'index.html'}));
app.get('/host',(q,r)=>r.sendFile(path.join(pub,'index.html')));
const srv=http.createServer(app),wss=new WebSocketServer({server:srv,path:'/ws'});
const J=o=>JSON.stringify(o),nc=()=>crypto.randomBytes(3).toString('hex');
let code=nc(),ctl={i:0,ep:0},host=null;const studs=new Set(),archive=new Map();
const send=(w,o)=>{if(w&&w.readyState===1)w.send(J(o))};
const pushPeers=()=>send(host,{t:'peers',list:[...archive.values()]});
wss.on('connection',(ws,req)=>{
 const u=new URL(req.url,'http://x');ws.alive=true;ws.on('pong',()=>ws.alive=true);
 if(u.searchParams.get('role')==='host'){
  if(u.searchParams.get('pin')!==PIN){send(ws,{t:'bad'});return ws.close()}
  if(host&&host!==ws)host.close();host=ws;send(ws,{t:'code',code});pushPeers();
  ws.on('message',d=>{let m;try{m=JSON.parse(d)}catch{return}
   if(m.t==='ctl'&&Number.isInteger(m.i)){if(m.ep!==ctl.ep)archive.clear();ctl={i:m.i,ep:m.ep};studs.forEach(s=>send(s,{t:'ctl',...ctl}));pushPeers()}
   else if(m.t==='newcode'){code=nc();studs.forEach(s=>s.close());studs.clear();send(ws,{t:'code',code})}});
  ws.on('close',()=>{if(host===ws)host=null});return}
 if(u.searchParams.get('c')!==code){send(ws,{t:'bad'});return ws.close()}
 studs.add(ws);send(ws,{t:'ctl',...ctl});
 ws.on('message',d=>{if(d.length>5000)return;let m;try{m=JSON.parse(d)}catch{return}
  if(m.t==='pres'&&m.p&&typeof m.p.n==='string'&&m.p.n){archive.set(m.p.n.slice(0,30),m.p);pushPeers()}});
 ws.on('close',()=>studs.delete(ws));
});
setInterval(()=>wss.clients.forEach(w=>{if(!w.alive)return w.terminate();w.alive=false;w.ping()}),30000);
srv.listen(PORT,()=>{console.log('Cyber Heroes running on port '+PORT+'\nTeacher page: /host  (PIN: '+(process.env.TEACHER_PIN?'set via TEACHER_PIN':'teacher123 – CHANGE IT!')+')');
 for(const l of Object.values(os.networkInterfaces()))for(const a of l)if(a.family==='IPv4'&&!a.internal)console.log('On this Wi-Fi: http://'+a.address+':'+PORT+'/host')});
