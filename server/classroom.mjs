import { createServer } from 'node:http';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { createReadStream, statSync, existsSync } from 'node:fs';
import { resolve, sep, extname } from 'node:path';
import { activities, grade, questions, quiz } from '../src/lesson7/content.mjs';
import * as Blockly from 'blockly';
import { blankWorkspace, compileMyBlocks } from '../src/blocks.ts';
import { Simulator } from '../src/simulator.ts';
import '../src/lesson7/tool-blocks.ts';
import { RescueRun, summarize } from '../src/lesson8/mission.ts';

const secret = process.env.CLASSROOM_PASSWORD;
if (!secret || secret.length < 12) throw Error('Set CLASSROOM_PASSWORD to a unique password of at least 12 characters.');
const db = new DatabaseSync(process.env.CLASSROOM_DB || 'classroom.sqlite');
db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, data TEXT NOT NULL, expires INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, expires INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS saved(id INTEGER PRIMARY KEY, roster TEXT NOT NULL)');
const day = 86400000;
const purge = () => {
  db.prepare('DELETE FROM rooms WHERE expires <= ?').run(Date.now());
  db.prepare('DELETE FROM sessions WHERE expires <= ?').run(Date.now());
};
setInterval(purge, 3600000).unref();
const digest = value => createHash('sha256').update(value).digest();
const hash = value => digest(value).toString('hex');
const token = () => randomBytes(32).toString('base64url');
const error = (status, message) => Object.assign(Error(message), {status});
const rate = new Map();
const server = createServer(async (req,res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/healthz' && (req.method === 'GET' || req.method === 'HEAD')) {
    const ready = existsSync(resolve(root,'lesson7.html')) && !!db.prepare('SELECT 1 AS ready').get()?.ready;
    res.writeHead(ready ? 200 : 503, {'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'});
    return res.end(req.method === 'HEAD' ? undefined : ready ? 'ok' : 'not ready');
  }
  if (!url.pathname.startsWith('/api/')) { serve(req,res,url); return; }
  const origin = req.headers.origin;
  const allowedOrigin = process.env.CLASSROOM_ORIGIN;
  if (origin && origin === allowedOrigin) res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method==='OPTIONS'){
    res.writeHead(204, {'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'GET, POST, DELETE, OPTIONS'}).end();
    return;
  }
  try {
    const data = req.method === 'POST' ? await body(req) : {};
    const bearer = /^Bearer ([\w-]{43})$/.exec(req.headers.authorization ?? '')?.[1];
    const key = bearer ? hash(bearer) : '';
    const teacher = !!key && !!db.prepare('SELECT 1 FROM sessions WHERE token=? AND expires>?').get(key,Date.now());
    const requireTeacher = () => { if(!teacher) throw error(401,'Sign in as a teacher first.'); };
    const send = value => res.end(JSON.stringify(value));
    const throttle = (category, limit) => {
      const now=Date.now(), ip=category+req.socket.remoteAddress;
      if(rate.size>4096) for(const [id,row] of rate) if(row.until<=now) rate.delete(id);
      const prior=rate.get(ip);
      const row=prior && prior.until>now ? prior : {until:now+60000,count:0};
      if(++row.count>limit) throw error(429,'Wait a minute and try again.');
      rate.set(ip,row);
    };
    if(url.pathname==='/api/login' && req.method==='POST'){
      throttle('login',8);
      if(typeof data.password!=='string'||!timingSafeEqual(digest(data.password),digest(secret))) throw error(401,'Incorrect teacher password.');
      const session=token();
      db.prepare('INSERT INTO sessions VALUES(?,?)').run(hash(session),Date.now()+day);
      return send({token:session});
    }
    if(url.pathname==='/api/rooms'){
      requireTeacher(); purge();
      if(req.method==='GET'){
        const lesson=url.searchParams.get('lesson')==='8'?8:undefined;
        const rooms=db.prepare('SELECT code,data FROM rooms ORDER BY expires DESC').all()
          .map(row=>({code:row.code,...JSON.parse(row.data)}))
          .filter(room=>room.lesson===lesson).map(({code,name})=>({code,name}));
        return send({rooms, roster:JSON.parse(db.prepare('SELECT roster FROM saved WHERE id=1').get()?.roster??'[]')});
      }
      if(req.method!=='POST') throw error(405,'Use POST.');
      const name=clean(data.name,60);
      const rescue=data.lesson===8;
      if(rescue) data.roster=[];
      if(!Array.isArray(data.roster)||(!rescue&&!data.roster.length)||data.roster.length>40) throw error(400,'Enter 1–40 first names.');
      const roster=data.roster.map((value,i)=>({id:String(i+1),name:clean(value,30),key:'',seen:0,answers:{},focus:null,hints:0,guide:0}));
      let code;
      do { code=randomBytes(4).toString('hex').slice(0,7).toUpperCase(); } while(db.prepare('SELECT 1 FROM rooms WHERE code=?').get(code));
      const room={name,roster,started:false,closed:false,activity:0,phase:'team',permission:'designated',programmer:'',focus:true,threshold:30,hints:true,guide:true,released:false,pacing:'teacher',pages:{},sequence:0,quiz:{index:0,ends:0,left:0,open:false,reveal:false,leaderboard:false,answers:{}},events:[]};
      if(rescue) Object.assign(room,{lesson:8,started:true,step:0});
      db.prepare('INSERT INTO rooms VALUES(?,?,?)').run(code,JSON.stringify(room),Date.now()+7*day);
      if(!rescue) db.prepare('INSERT OR REPLACE INTO saved VALUES(1,?)').run(JSON.stringify(roster.map(s=>s.name)));
      return send({code});
    }
    const match=/^\/api\/rooms\/([A-F0-9]{7})(?:\/([a-z-]+))?$/.exec(url.pathname);
    if(!match) throw error(404,'Classroom code not found.');
    const [,code,path]=match;
    const row=db.prepare('SELECT data FROM rooms WHERE code=? AND expires>?').get(code,Date.now());
    if(!row) throw error(404,'Classroom code not found or expired.');
    const room=JSON.parse(row.data);
    const rescue=room.lesson===8;
    const student=room.roster.find(s=>s.key===key && !!key);
    const now=Date.now();
    const labels=room.roster.map(s=>({...s,label:room.roster.filter(p=>p.name.toLowerCase()===s.name.toLowerCase()).length>1 ? s.name+' · '+s.id : s.name}));
    const save=()=>db.prepare('UPDATE rooms SET data=? WHERE code=?').run(JSON.stringify(room),code);
    if(path==='lookup' && req.method==='GET'){
      throttle('join',180); if(room.closed) throw error(410,'This classroom is closed.');
      return send({name:room.name,names:labels.filter(s=>!s.key).map(({id,label})=>({id,label}))});
    }
    if(path==='join' && req.method==='POST'){
      throttle('join',180); if(room.closed) throw error(410,'This classroom is closed.');
      if(rescue){
        if(room.roster.length>=40) throw error(409,'This room is full.');
        data.id=String(room.roster.length+1);
        room.roster.push({id:data.id,name:clean(data.name,30),answers:{}});
      }
      const seat=room.roster.find(s=>s.id===data.id);
      if(!seat||seat.key) throw error(409,'That name is no longer available.');
      const session=token(); seat.key=hash(session); seat.seen=now; save();
      return send({token:session});
    }
    if(!teacher&&!student) throw error(401,'Join this classroom first.');
    if(!path && req.method==='DELETE'){
      requireTeacher(); db.prepare('DELETE FROM rooms WHERE code=?').run(code); return send({});
    }
    if(room.closed&&!teacher) throw error(410,'This classroom is closed.');
    const quizState=room.quiz;
    if(quizState.open && quizState.ends > 0 && now>=quizState.ends){quizState.open=false;save();}
    const activity=student && room.pacing==='independent' && Number.isInteger(student.activity)?student.activity:room.activity;
    room.pages[activity] ??= {revision:0,workspace:null,history:[],playback:null};
    const page=room.pages[activity];
    const privatePlayback=!teacher&&['observe','assessment','prediction'].includes(room.phase);
    const readable=privatePlayback&&page.frozen ? page.frozen : page;
    const canEdit=rescue ? (teacher?'':student.id)===room.programmer :
      teacher || room.started && room.phase==='team' && (room.permission==='everyone'||room.permission==='designated'&&room.programmer===student.id);
    if(req.method==='GET' && !path){
      if(student&&now-student.seen>=3500){student.seen=now;save();}
      // Return the running snapshot independently of subsequent edits. Only the
      // teacher receives other seats' answers, even when a student is driving.
      if(rescue) return send({lesson:8,step:room.step,programmer:room.programmer,canEdit,
        self:student?.id,answers:student?.answers,now,workspace:page.workspace,
        revision:page.revision,playback:page.playback,result:page.result,
        roster:labels.map(({id,label,seen,answers})=>({id,label,online:seen>now-9000,answers:teacher?answers:undefined}))});
      const leaderboard=Object.entries(quizState.answers).map(([id,entries])=>({name:labels.find(s=>s.id===id).label,score:Object.entries(entries).filter(([i,a])=>a.option===quiz[i][2]).length,time:Object.entries(entries).filter(([i,a])=>a.option===quiz[i][2]).reduce((n,[,a])=>n+a.elapsed,0)})).sort((a,b)=>b.score-a.score||a.time-b.time);
      const ownQuiz=student ? quizState.answers[student.id]?.[quizState.index] : null;
      const source=quiz[quizState.index];
      return send({code,name:room.name,started:room.started,closed:room.closed,activity,phase:room.phase,permission:room.permission,programmer:room.programmer,focus:room.focus,threshold:room.threshold,hints:room.hints,guide:room.guide,released:room.released,pacing:room.pacing,builder:room.builder,
        self:student?labels.find(s=>s.id===student.id).label:null,connected:labels.filter(s=>s.seen>now-9000).length,
        roster:teacher?labels.map(({key,...s})=>({...s,joined:!!key,online:s.seen>now-9000})):undefined,
        canEdit,canRun:teacher||room.started&&['team','observe','assessment'].includes(room.phase),
        workspace:readable.workspace,revision:readable.revision,playback:page.playback,solution:!!page.solution,
        events:teacher?room.events:undefined,answers:student?publicAnswers(student.answers,room.released):undefined,
        quiz:{index:quizState.index,ends:quizState.ends,left:quizState.left,open:quizState.open,reveal:quizState.reveal,prompt:source[0],options:source[1],submitted:!!ownQuiz,
          correct:teacher||quizState.reveal?source[2]:undefined,explanation:teacher||quizState.reveal?source[3]:undefined,
          result:quizState.reveal&&ownQuiz?ownQuiz.option===source[2]:undefined,
          distribution:teacher?source[1].map((_,i)=>Object.values(quizState.answers).filter(a=>a[quizState.index]?.option===i).length):undefined,
          submissions:teacher?labels.filter(s=>quizState.answers[s.id]?.[quizState.index]).map(s=>s.id):undefined,
          leaderboard:quizState.leaderboard||teacher?leaderboard:undefined}});
    }
    if(req.method!=='POST') throw error(405,'Method unavailable.');
    if(rescue && !['workspace','play','answer','control'].includes(path)) throw error(400,'Unknown action.');
    if(rescue && path==='answer'){
      if(!student) throw error(403,'Student seat required.');
      student.answers[choice(data.index,[0,1,4])]=clean(data.answer,1200,false);
    } else if(rescue && path==='control' && data.action==='step'){
      requireTeacher();
      room.step=integer(data.value,5);
    } else if(path==='control'){
      requireTeacher();
      if(rescue) choice(data.action,['assign-programmer']);
      switch(data.action){
        case 'start': room.started=true; break;
        case 'close': room.closed=true; break;
        case 'activity':
          room.activity=integer(data.value,activities.length); room.released=false;
          for(const member of room.roster) delete member.activity;
          break;
        case 'phase':
          room.phase=choice(data.value,['prediction','team','observe','assessment','explanation']);
          for(const state of Object.values(room.pages)){
            state.playback=null;
            state.frozen={workspace:state.workspace,revision:state.revision};
          }
          break;
        case 'permission': room.permission=choice(data.value,['everyone','designated','locked']);break;
        case 'assign-programmer':
          room.programmer=room.roster.some(s=>s.id===data.value)?data.value:'';
          room.permission='designated';
          break;
        case 'programmer': case 'builder': room[data.action]=room.roster.some(s=>s.id===data.value)?data.value:'';break;
        case 'pacing': room.pacing=choice(data.value,['teacher','independent']);break;
        case 'focus': case 'hints': case 'guide': case 'released': room[data.action]=data.value===true;break;
        case 'solution': page.solution=data.value===true;break;
        case 'threshold': room.threshold=integer(data.value,601);break;
        case 'restore': {
          if(!page.history.length) throw error(409,'There is no previous revision.');
          page.workspace=page.history.pop(); page.revision++; break;
        }
        case 'quiz-open':
          if(quizState.reveal || quizState.open) throw error(409,'Go to the next question first.');
          quizState.open=true;quizState.ends=now+30000;quizState.started=now;quizState.left=0;break;
        case 'quiz-pause':
          if(!quizState.open&&!quizState.left) throw error(409,'Open a question first.');
          if(quizState.left){quizState.ends=now+quizState.left;quizState.started+=now-quizState.pausedAt;quizState.left=0;}
          else{quizState.left=Math.max(1,quizState.ends-now);quizState.ends=0;quizState.pausedAt=now;}break;
        case 'quiz-end': quizState.open=false;quizState.ends=0;quizState.left=0;break;
        case 'quiz-reveal':
          if(quizState.open) throw error(409,'End the question first.');
          quizState.reveal=true;break;
        case 'quiz-next':
          if(quizState.open||quizState.index>=quiz.length-1) throw error(409,'End this question first, or you are at the last question.');
          quizState.index++;Object.assign(quizState,{ends:0,left:0,open:false,reveal:false});break;
        case 'quiz-leaderboard': quizState.leaderboard=data.value===true;break;
        default: throw error(400,'Unknown classroom control.');
      }
    } else if(path==='workspace'){
      if(!canEdit) throw error(403,'Workspace editing is locked.');
      if(data.activity!==activity) throw error(409,'The activity changed. Your draft has been kept.');
      if(data.revision!==page.revision) throw error(409,'Another edit arrived first. Your draft has been kept.');
      if(!data.workspace || typeof data.workspace!=='object' || Array.isArray(data.workspace) || JSON.stringify(data.workspace).length>150000) throw error(400,'Invalid workspace.');
      if(page.workspace) page.history.push(page.workspace);
      page.history=page.history.slice(-12);page.workspace=data.workspace;page.revision++;
      room.events.push({name:teacher?'Teacher':labels.find(s=>s.id===student.id).label,activity,revision:page.revision});
      room.events=room.events.slice(-50);
    } else if(path==='play'){
      if(rescue && (!canEdit || data.revision!==page.revision || data.action!=='run')) throw error(409,'Only the current driver can run the latest revision.');
      if(!teacher&&(!room.started||room.phase!=='team')) throw error(403,'Shared playback is unavailable in this phase.');
      const action=choice(data.action,['run','stop','reset']);
      if(action==='run'&&page.playback?.action==='run'&&now<page.playback.until) throw error(409,'A run is already active. Stop or reset it first.');
      const duration=action==='run'?runDuration(page.workspace,rescue?page:undefined):0;
      page.playback={action,at:now,until:now+Math.max(1500,duration),num:++room.sequence,workspace:action==='run'?page.workspace:null};
    } else {
      if(!student) throw error(403,'This action is for students.');
      if(path==='focus'){
        if(room.focus){
          if(data.away===true) student.focus ??= {since:now};
          else if(student.focus){student.awayMs=(student.awayMs??0)+Math.max(0,now-student.focus.since);student.focus=null;}
        }
      } else if(!room.started) throw error(409,'Wait for the teacher to start.');
      else if(path==='activity'&&room.pacing==='independent') student.activity=integer(data.value,activities.length);
      else if(path==='hint'&&room.hints) student.hints++;
      else if(path==='guide'&&room.guide) student.guide++;
      else if(path==='physical'&&activity===12) student.built=true;
      else if(path==='reflection'&&activity===12) student.reflection=clean(data.value,500,false);
      else if(path==='quiz'&&activity===0){
        if(!quizState.open||quizState.left||quizState.ends<=now||quizState.index!==data.index) throw error(409,'This question is not accepting answers.');
        quizState.answers[student.id]??={};
        if(quizState.answers[student.id][data.index]) throw error(409,'You already submitted an answer.');
        quizState.answers[student.id][data.index]={option:integer(data.option,4),elapsed:now-quizState.started};
      } else if(path==='answer'&&['prediction','observe','assessment'].includes(room.phase)){
        const id=integer(data.index,questions[activity]?.length??0);
        const original=clean(data.answer,180,false);
        const attempts=(student.answers[activity]??={})[id]??=[];
        if(attempts.length>=15) throw error(409,'Ask your teacher to review your answer.');
        attempts.push({original,correct:grade(questions[activity][id],original),at:now});
      } else throw error(403,'This action is unavailable now.');
    }
    save();
    send({ok:true,revision:page.revision});
  } catch(e){
    if(!e.status) console.error(e);
    res.writeHead(e.status??500).end(JSON.stringify({error:e.status?e.message:'The classroom server could not complete that action.'}));
  }
});

function clean(value,max,trim=true){
  if(typeof value!=='string'||!value.trim()||value.length>max) throw error(400,'Enter a value up to '+max+' characters.');
  return trim?value.trim():value;
}
/** Compile the accepted revision once and measure fixed ticks for the playback lock. */
function runDuration(snapshot,rescuePage){
  const workspace=new Blockly.Workspace();
  try {
    Blockly.serialization.workspaces.load(snapshot??blankWorkspace(),workspace);
    if(rescuePage){
      const run=new RescueRun(compileMyBlocks(workspace).run('start'));
      run.advance(15000);
      rescuePage.result=summarize(run,rescuePage.result);
      return Math.ceil(run.ticks*1000/60);
    }
    const sim=new Simulator();sim.upgrade=true;
    sim.executeStream(compileMyBlocks(workspace).run('start'));
    let ticks=0;
    for(;ticks<15000&&sim.state==='running';ticks++) sim.tick(1/60);
    return Math.ceil(ticks*1000/60);
  } catch(e) { throw error(400,e.message); }
  finally {workspace.dispose();}
}
function integer(value,end){if(!Number.isInteger(value)||value<0||value>=end) throw error(400,'Invalid selection.'); return value;}
function choice(value,allowed){if(!allowed.includes(value)) throw error(400,'Invalid selection.'); return value;}
function publicAnswers(answers,released){
  return Object.fromEntries(Object.entries(answers).map(([activity,items])=>[activity,Object.fromEntries(Object.entries(items).map(([id,rows])=>[id,rows.map(row=>released?row:{original:row.original,at:row.at})]))]));
}
async function body(req){
  let output='';for await(const chunk of req){output+=chunk;if(output.length>200000) throw error(413,'Request too large.');}
  try{const value=JSON.parse(output||'{}');if(!value||typeof value!=='object'||Array.isArray(value)) throw Error();return value;}catch{throw error(400,'Invalid request.');}
}
const root=resolve(process.env.CLASSROOM_STATIC||'dist');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json','.mp3':'audio/mpeg'};
function serve(req,res,url){
  try{
    if(!['GET','HEAD'].includes(req.method)) throw Error();
    const path=resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!path.startsWith(root+sep)||!statSync(path).isFile()) throw Error();
    res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream','X-Content-Type-Options':'nosniff'});
    if(req.method==='HEAD')res.end();else createReadStream(path).pipe(res);
  }catch{res.writeHead(404).end('Not found');}
}
server.listen(Number(process.env.PORT||8787),process.env.HOST||'127.0.0.1',()=>console.log('Robot Academy listening',server.address().port));
