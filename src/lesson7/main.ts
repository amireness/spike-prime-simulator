import * as Blockly from 'blockly';
import { blankWorkspace, createWorkspace, lessonToolbox, compileMyBlocks } from '../blocks';
import { createArena } from '../arena';
import { Simulator } from '../simulator';
import { setupOffline } from '../offline';
import { activities, grade, lessonTitle, questions, quiz } from './content.mjs';
import './tool-blocks';
import './style.css';

type Snapshot = ReturnType<typeof Blockly.serialization.workspaces.save>;
type Playback = { action:string;num:number;at:number;workspace:Snapshot|null };
type Room = {
  code:string;name:string;started:boolean;closed:boolean;activity:number;phase:string;self?:string;connected:number;permission:string;programmer:string;builder?:string;focus:boolean;threshold:number;hints:boolean;guide:boolean;released:boolean;pacing:string;canEdit:boolean;canRun:boolean;revision:number;workspace:Snapshot|null;playback:Playback|null;solution:boolean;
  roster?:{id:string;label:string;joined:boolean;online:boolean;seen:number;hints:number;guide:number;awayMs?:number;focus?:{since:number};built?:boolean;answers:Answers}[];
  events?:{name:string;activity:number;revision:number}[];
  answers?:Answers;
  quiz:{index:number;ends:number;left:number;open:boolean;reveal:boolean;prompt:string;options:string[];submitted:boolean;correct?:number;result?:boolean;explanation?:string;distribution?:number[];submissions?:string[];leaderboard?:{name:string;score:number;time:number}[]};
};
type Answers = Record<number,Record<number,{original:string;correct?:boolean;at:number}[]>>;
const liveApi = import.meta.env.VITE_CLASSROOM_API || new URL('./api/',location.href).href;
const route = new URLSearchParams(location.search);
const mode = route.get('mode');
let code=(route.get('code')??'').toUpperCase();
let signed=mode==='teacher' ? sessionStorage.getItem('academy-teacher')??'' : '';
let room:Room|undefined;
let activity=0;
let activeView='';
let draft:Snapshot|undefined, draftRevision=0, editTimer=0, sending=false, conflict=false;
let connected=false, revision=-1, playback=0, applying=false, lessonRunning=false;
let workspace:Blockly.WorkspaceSvg|undefined;
let arena:ReturnType<typeof createArena>|undefined;
const simulator=new Simulator();
simulator.upgrade=true;
let saved=JSON.parse(localStorage.getItem('academy-lesson7-independent')||'{}') as {activity?:number;work?:Record<number,Snapshot>;answers?:Answers;done?:number[]};
let guideStep=0, hintStep=0, externalUntil=0;
let rosterList=[''];
const app=document.querySelector<HTMLDivElement>('#upgradeApp')!;
const esc=(value:unknown)=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const action=(id:string,handler:()=>unknown)=>{const element=el<HTMLButtonElement>(id);if(element)element.onclick=()=>void Promise.resolve().then(handler).catch(e=>notice(e.message));};
const api = async<T>(path:string,data?:object,method=data?'POST':'GET'):Promise<T>=>{
  const r=await fetch(new URL(path,liveApi),{method,headers:{...(signed?{Authorization:'Bearer '+signed}:{}),...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(8000)});
  if(!r.headers.get('content-type')?.includes('application/json')) {
    throw Error('Live Classroom needs a configured classroom server. Ask your teacher for the classroom link.');
  }
  const result=await r.json();
  if(!r.ok)throw Object.assign(Error(result.error),{status:r.status});
  return result as T;
};
const endpoint=(path='')=>'rooms/'+code+(path?'/'+path:'');
const notice=(message:string)=>{const node=el('message');if(node)node.textContent=message;};
const phaseName=(phase:string)=>({team:'Teamwork · Discuss and build together',prediction:'Individual work · Work silently',observe:'Individual work · Work silently',assessment:'Individual work · Work silently',explanation:'Teacher Explanation · Listen to your teacher'}[phase]??'Independent practice');
const rules=(phase:string)=>phase==='team'?'Work together. Discuss your ideas. Give everyone a chance to contribute. Do not delete someone else’s work without discussing it.':phase==='explanation'?'Listen to your teacher.':'Work silently. Think for yourself. Do not discuss your answers with other students. Submit your own answers. Use the available hints if you need help.';
const saveLocal=()=>localStorage.setItem('academy-lesson7-independent',JSON.stringify(saved));
const wordHelp:Record<string,string>={motor:'A part that makes something move.',port:'A place where a motor or sensor connects to the Hub.',rotation:'Turning around a point.',degrees:'A way to measure turning. A full turn is 360°, a half turn is 180°, and a quarter turn is 90°.',clockwise:'Turns the same way as the hands of a clock.',counterclockwise:'Turns the opposite way from the hands of a clock.',speed:'How fast something moves.',duration:'How long something happens.','My Block':'A group of instructions you can use again.'};
const help=(text:string)=>esc(text).replace(/\b(counterclockwise|clockwise|degrees|rotation|speed|duration|motor|port|My Block)\b/gi,word=>`<button class="vocab" type="button" data-word="${Object.keys(wordHelp).find(v=>v.toLowerCase()===word.toLowerCase())}">${word}</button>`);
const official='https://assets.education.lego.com/v3/assets/blt293eea581807678a/';
const tools=[
  ['Dozer Blade','Push a crate along the mat.',26,official+'blt8ce27485ca75b9a0/5f88026bc32d3d15cedf7c26/dozer-bi-pdf-book1of1.pdf?locale=en-us'],
  ['Lift Arm','Raise an object so it clears the mat.',22,official+'blt61c6a675caa6e159/5f880275bf5ab07ee90076db/lift-arm-bi-pdf-book1of1.pdf?locale=en-us'],
  ['Crates','Practice moving cargo to a marked spot.',8,official+'bltcd184ccf008fdd05/5f88023282eaa522ca601c95/crates-bi-pdf-book1of1.pdf?locale=en-us'],
];
const toolImage=official+'bltc0d3ffc10a58ec4a/5ec8e8c5e806087c31d76409/teacher-tools.png';
const crateImage=official+'blt3e31e880490c9e2e/5ec8e8c36b4f987c36ce75f9/teacher-crates.png';
const robotImage=official+'bltdb0c353b51f8e35b/5fc4cf31ffb61e50a0fb0f25/teacher-tools-attached-27e9c8d675fd3c0a5cd8c688d04e7542.png';
const componentPhotos:Record<number,[string,string]> = {
  1:['SPIKE Prime Medium Angular Motor',official+'bltb7eba43bc8023481/5f50d075cf564d26dc847389/45603_prod_01.jpg?locale=en-us'],
  2:['SPIKE Prime Color Sensor',official+'bltbdb22e70c71a317b/5f50d0911b7e447a7df9447f/45605_prod_01.jpg?locale=en-au'],
  3:['SPIKE Prime Distance Sensor',official+'blt1f69092ad97aafc2/5f50d08090c20c26dd8802a6/45604_prod_01.jpg?locale=en-us'],
  4:['SPIKE Prime Force Sensor',official+'blt24a67f95af119b6e/62711ac06ed4423afc98da94/45606_prod_TECHNIC_Force_Sensor_01.png?locale=en-us'],
};
const speed=(value:number)=>({type:'lab_tool_speed',fields:{VALUE:value}});
const move=(direction:number,amount:number,unit='degrees')=>({type:'lab_tool_move',fields:{DIR:String(direction),AMOUNT:amount,UNIT:unit}});
const drive=(amount:number)=>({type:'lab_move',fields:{DIR:'1',AMOUNT:amount,UNIT:'cm'}});
const beep={type:'lab_beep',fields:{NOTE:60,SECONDS:.2}};
type Block={type:string;fields?:Record<string,unknown>;next?:{block:Block};inputs?:Record<string,unknown>;extraState?:object;x?:number;y?:number};
const chain=(items:Block[])=>items.reduceRight<Block|undefined>((next,block)=>next?{...block,next:{block:next}}:block,undefined);
const call=(name:string):Block=>({type:'procedures_callnoreturn',fields:{NAME:name},extraState:{name}});
const define=(name:string,items:Block[]):Block=>({type:'procedures_defnoreturn',fields:{NAME:name},inputs:{STACK:{block:chain(items)}},x:380,y:25});
const reference=(index:number):Snapshot=>{
  const turn:Block[]=[{type:'lab_zero'},{type:'lab_drive',fields:{STEER:100}},{type:'lab_until',inputs:{COND:{block:{type:'lab_eq',inputs:{LEFT:{block:{type:'lab_yaw'}},RIGHT:{shadow:{type:'lab_number',fields:{VALUE:90}}}}}}}},{type:'lab_stop'}];
  const programs:Record<number,Block[]>={2:[call('Move and Turn'),call('Move and Turn'),call('Move and Turn')],4:[speed(50),move(-1,1,'seconds'),move(1,1,'seconds')],5:[speed(25),move(-1,1,'seconds'),speed(50),move(-1,1,'seconds'),speed(100),move(-1,1,'seconds')],6:[speed(50),move(-1,70),move(-1,180)],7:[move(-1,70),beep,move(1,70)],8:[speed(100),move(-1,1,'seconds'),move(1,70),beep,move(1,180)],9:[call('Lift')],10:[call('Push crate')],11:[speed(100),move(-1,1,'seconds'),move(1,70),beep,move(1,180)]};
  const definitions:Record<number,Block>={2:define('Move and Turn',[drive(20),...turn]),9:define('Lift',[speed(50),move(-1,90)]),10:define('Push crate',[drive(44)])};
  return {blocks:{languageVersion:0,blocks:[{...chain([{type:'lab_start'},...(programs[index]??[])]),x:32,y:25},...(definitions[index]?[definitions[index]]:[])]}};
};
const tasks:Record<number,[string,string,string[]]> = {
  2:['Create Move and Turn. Move forward 20 cm, turn right 90°, and call the block three times.','The same My Block should move and turn the robot three times.',['Write both actions once inside the definition.','Use the Movement and Sensors categories for the turn.']],
  4:['Set motor D to 50%. Move for 1 second, then compare the two directions.','Read the shaft angle and check which way the tool moves.',['Direction tells the motor which way to turn.','Open Tools for the motor D blocks.']],
  5:['From reset, compare 25%, 50%, and 100% for 1 second each.','Record shaft angle after each run.',['Keep duration the same for a fair test.','Change just the speed number between runs.']],
  6:['Move motor D by 70°, then reset and try 180°.','Compare both shaft angles.',['A half turn is 180°.','Change the motor block unit from seconds to degrees.']],
  7:['Move the tool, play a beep for 0.2 seconds, then move it again.','The sound should play between the two movements.',['The program reads from top to bottom.','Place the Tools beep block between both motor blocks.']],
  8:['Rebuild the six-block reference program.','Match port, direction, speed, units, and order.',['Distinguish seconds from degrees.','The beep belongs immediately before the final turn.']],
  9:['Create and call a My Block that moves the Lift Arm. Compare opposite directions.','The start stack must call your custom attachment move.',['A definition stores instructions. A call runs them.','Put the motor movement inside your My Block.']],
  10:['Use a My Block to move the crate from its start onto the green destination.','The crate must finish inside the green area.',['Line up with the crate before moving it.','Try a straight drive using the blade or raise the crate with the arm.']],
  11:['Answer each question on your own. Replay the program to inspect the motor and tool.','Submit your own answers.',['Use the telemetry under the robot.']],
};
function shell(content:string,wide=false){
  app.innerHTML=`<header class="top"><a href="./index.html">← Robot Academy</a><span>Lesson 7</span><strong>${lessonTitle}</strong><span id="offlineStatus" hidden></span><button id="appUpdate" hidden>Reload to update</button></header><p id="message" role="status"></p><div id="focusReminder" role="status" hidden>Welcome back. Your work is still here. <button id="reenterFull">Reenter Full Screen</button></div><main class="${wide?'wide':'card'}">${content}</main><dialog id="modal"></dialog>`;
  action('reenterFull',fullscreen);
  if(!lessonRunning){setupOffline(el('offlineStatus'),el('appUpdate'));lessonRunning=true;}
}
function modal(content:string){
  const dialog=el<HTMLDialogElement>('modal');
  dialog.innerHTML=content+'<button type="button" id="dismiss">Close</button>';
  action('dismiss',()=>dialog.close());
  if(!dialog.open)dialog.showModal();
}
app.addEventListener('click',event=>{
  const target=(event.target as HTMLElement).closest<HTMLButtonElement>('[data-word]');
  if(!target)return;
  const word=target.dataset.word!;
  const existing=el<HTMLDialogElement>('modal');
  if(existing.open){
    existing.querySelector('.definition')?.remove();
    const p=document.createElement('p');p.className='definition';p.textContent=word+': '+wordHelp[word];existing.append(p);
  }else modal(`<h2>${esc(word)}</h2><p>${esc(wordHelp[word])}</p>`);
});
function landing(){
  shell(`<h1>${lessonTitle}</h1><div class="choices">
  <a href="?mode=student">Student Mode <small>Practice on your own</small></a>
  <a href="?mode=teacher">Teacher Mode <small>Sign in to teach and manage a class</small></a>
  <a href="?mode=join">Live Classroom <small>Join with your classroom code</small></a></div>`);
}
async function login(){
  shell('<h1>Teacher sign-in</h1><form id="login"><label>Teacher password<input id="password" type="password" autocomplete="current-password" required></label><button>Sign in</button></form>');
  el<HTMLFormElement>('login').onsubmit=async event=>{
    event.preventDefault();
    try {signed=(await api<{token:string}>('login',{password:el<HTMLInputElement>('password').value})).token;sessionStorage.setItem('academy-teacher',signed);await teacherHome();}
    catch(e){notice((e as Error).message);}
  };
}
async function teacherHome(){
  const list=await api<{rooms:{code:string;name:string}[];roster:string[]}>('rooms');
  shell(`<p>Signed in as teacher</p><h1>Create Classroom</h1><form id="create"><label>Classroom name<input id="className" required maxlength="60"></label><label>Lesson<select><option>7 · ${lessonTitle}</option></select></label>
  <h2>Student roster</h2><div id="rosterEditor"></div><button type="button" id="addName">Add name</button> <button type="button" id="reuseRoster" ${list.roster.length?'':'disabled'}>Reuse last roster</button><button class="primary">Create Classroom</button></form>
  <h2>Saved classrooms</h2><div id="rooms">${list.rooms.map(r=>`<button data-code="${r.code}">${esc(r.name)} · ${r.code}</button>`).join('')}</div><button id="preview">Open teaching materials</button> <button id="logout">Sign out</button>`);
  const drawRoster=()=>{
    el('rosterEditor').innerHTML=rosterList.map((name,i)=>`<div class="roster-row"><input aria-label="Student ${i+1} first name" required maxlength="30" value="${esc(name)}"><button type="button" aria-label="Remove student ${i+1}">Remove</button></div>`).join('');
    el('rosterEditor').querySelectorAll<HTMLInputElement>('input').forEach((n,i)=>n.oninput=()=>rosterList[i]=n.value);
    el('rosterEditor').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{rosterList.splice(i,1);drawRoster();});
  };
  drawRoster();
  action('addName',()=>{if(rosterList.length<40){rosterList.push('');drawRoster();el('rosterEditor').querySelector<HTMLInputElement>('.roster-row:last-child input')?.focus();}});
  action('reuseRoster',()=>{rosterList=[...list.roster];drawRoster();});
  action('logout',()=>{signed='';sessionStorage.removeItem('academy-teacher');return login();});
  action('preview',()=>{activity=0;enterActivity(true);});
  el('rooms').querySelectorAll<HTMLButtonElement>('button').forEach(b=>b.onclick=()=>connect(b.dataset.code!));
  el<HTMLFormElement>('create').onsubmit=async event=>{
    event.preventDefault();
    try{const r=await api<{code:string}>('rooms',{name:el<HTMLInputElement>('className').value,roster:rosterList});connect(r.code);}
    catch(e){notice((e as Error).message);}
  };
}
function join(){
  shell('<h1>Join Your Classroom</h1><form id="lookup"><label>Classroom code<input id="joinCode" required maxlength="7" autocomplete="off"></label><button>Continue</button></form><section id="seats"></section>');
  el<HTMLInputElement>('joinCode').value=code;
  el<HTMLFormElement>('lookup').onsubmit=async event=>{
    event.preventDefault();
    code=el<HTMLInputElement>('joinCode').value.trim().toUpperCase();
    try{
      const seat=localStorage.getItem('academy-seat-'+code);
      if(seat){signed=seat;await api(endpoint());connect(code);return;}
      const r=await api<{name:string;names:{id:string;label:string}[]}>(endpoint('lookup'));
      el('seats').innerHTML=`<h2>${esc(r.name)}</h2><p>${lessonTitle}</p><label>Your name<select id="name">${r.names.map(s=>`<option value="${s.id}">${esc(s.label)}</option>`).join('')}</select></label><button id="joinSeat" ${r.names.length?'':'disabled'}>Join Classroom</button>`;
      if(!r.names.length)notice('All roster places have already been claimed.');
      action('joinSeat',async()=>{
        signed=(await api<{token:string}>(endpoint('join'),{id:el<HTMLSelectElement>('name').value})).token;
        localStorage.setItem('academy-seat-'+code,signed);connect(code);
      });
    }catch(e){notice((e as Error).message);}
  };
  if(code)el<HTMLFormElement>('lookup').requestSubmit();
}
let pollId=0;
function connect(value:string){code=value;history.replaceState(null,'','?mode='+mode+'&code='+code);clearTimeout(pollId);activeView='';void poll();}
async function poll(){
  try{
    const next=await api<Room>(endpoint());
    connected=true;
    const old=room;
    room=next;
    activity=room.activity;
    if(mode==='teacher'){if(!old||activeView==='')dashboard(); updateDashboard();}
    else if(!room.started){if(activeView!=='waiting')waiting();}
    else if(activeView!=='activity-'+activity){enterActivity(false);}
    if(workspace&&activeView==='activity-'+activity)syncWorkspace();
    updateLive();
    notice(conflict?'Another edit arrived first. Your draft is saved on this device.':'');
  }catch(e){
    connected=false;
    if(!activeView) shell('<h1>Connecting to classroom…</h1><a href="?mode=join">Back to join</a>');
    notice((e as Error).message);
    if(el('presence'))el('presence').textContent='Connection lost · retrying';
  }
  pollId=window.setTimeout(poll,1200);
}
const control=(action:string,value?:unknown)=>api(endpoint('control'),{action,value});
function waiting(){
  activeView='waiting';
  shell(`<h1>${esc(room?.name)}</h1><p>${esc(room?.self)}</p><h2>Waiting for your teacher</h2><p>Keep this tab open. Your teacher will start the lesson.</p><p id="presence"></p><p>Focus Mode notices when you leave this page or exit full screen. It does not see your other apps or websites.</p><button id="full">Enter Full Screen</button>`);
  action('full',fullscreen);
}
const fullscreen=()=>document.documentElement.requestFullscreen().catch(()=>notice('Full screen is unavailable in this browser.'));
function dashboard(){
  activeView='dashboard';
  shell(`<h1 id="classHeading"></h1><p><strong id="code"></strong> <button id="copy">Copy join link</button> <span id="presence"></span></p><p id="teacherPhase"></p>
  <div class="toolbar"><button id="startClass">Start Lesson</button><label>Designated programmer <select id="quickProgrammer"></select></label><button id="endClass">End Classroom</button><button id="deleteClass">Delete Classroom</button><button id="csv">Export CSV</button></div>
  <div class="dashboard"><nav><button data-section="overview">Classroom overview</button><button data-section="controls">Lesson controls</button><button data-section="quiz">Quiz results</button><button data-section="workspace">Shared workspace</button><button data-section="responses">Individual responses</button><button data-section="focus">Focus Mode</button></nav>
  <section><div id="overview"><h2>Roster</h2><div id="rosterLive"></div></div><div id="controls" hidden>
  <label>Activity<select id="activitySelect">${activities.map(([title],i)=>`<option value="${i}">${title}</option>`).join('')}</select></label>
  <button id="previous">Previous activity</button> <button id="next">Next activity</button>
  <label>Phase<select id="phase"><option value="team">Teamwork</option><option value="prediction">Prediction</option><option value="observe">Individual observation</option><option value="assessment">Individual assessment</option><option value="explanation">Teacher explanation</option></select></label>
  <label>Pacing<select id="pacing"><option value="teacher">Teacher-paced</option><option value="independent">Independent</option></select></label>
  <label>Builder<select id="builder"></select></label><label><input id="hints" type="checkbox"> Hints</label><label><input id="guide" type="checkbox"> Step-by-step guide</label>
  <label><input id="solution" type="checkbox"> Reveal solution</label><label><input id="released" type="checkbox"> Release results</label></div>
  <div id="workspace" hidden><h2>Shared workspace</h2><label>Edit permission<select id="permission"><option value="everyone">Everyone</option><option value="designated">Designated programmer</option><option value="locked">Read only</option></select></label><label>Programmer<select id="programmer"></select></label>
  <button id="restore">Restore previous revision</button> <button id="openShared">Open activity workspace</button><div id="contributions"></div></div>
  <div id="quiz" hidden><div id="quizLive"></div><div class="toolbar">${[['quiz-open','Open question'],['quiz-pause','Pause / resume'],['quiz-end','End question'],['quiz-reveal','Reveal answer'],['quiz-next','Next question'],['quiz-leaderboard','Show leaderboard']].map(([id,label])=>`<button id="${id}">${label}</button>`).join('')}</div></div>
  <div id="responses" hidden><h2>Individual responses</h2><div id="matrix"></div></div>
  <div id="focus" hidden><h2>Focus Mode</h2><label><input id="focusEnabled" type="checkbox"> Enable Focus Mode</label><label>Alert after seconds<input id="threshold" type="number" min="0" max="600"></label></div></section></div>`,true);
  const dashboardSections=['overview','controls','quiz','workspace','responses','focus'];
  app.querySelectorAll<HTMLButtonElement>('[data-section]').forEach(b=>b.onclick=()=>dashboardSections.forEach(id=>el(id).hidden=id!==b.dataset.section));
  action('copy',async()=>{const url=new URL('./lesson7.html',location.href);url.search='?mode=join&code='+code;await navigator.clipboard.writeText(url.href);notice('Join link copied.');});
  action('startClass',()=>control('start'));action('endClass',()=>{if(confirm('Close this classroom to students?'))return control('close');});
  el<HTMLSelectElement>('quickProgrammer').onchange=event=>void control('assign-programmer',(event.target as HTMLSelectElement).value).catch(err=>notice(err.message));
  action('deleteClass',async()=>{if(confirm('Permanently delete this classroom and its student records?')){await api(endpoint(),undefined,'DELETE');clearTimeout(pollId);room=undefined;await teacherHome();}});
  action('openShared',()=>enterActivity(false));action('restore',()=>control('restore'));
  action('previous',()=>control('activity',Math.max(0,activity-1)));action('next',()=>control('activity',Math.min(activities.length-1,activity+1)));
  action('csv',exportCsv);
  for(const [id,field] of [['activitySelect','activity'],['phase','phase'],['permission','permission'],['programmer','programmer'],['pacing','pacing'],['builder','builder']])el<HTMLSelectElement>(id).onchange=e=>void control(field,field==='activity'?Number((e.target as HTMLSelectElement).value):(e.target as HTMLSelectElement).value).catch(err=>notice(err.message));
  for(const [id,field] of [['focusEnabled','focus'],['hints','hints'],['guide','guide'],['solution','solution'],['released','released']])el<HTMLInputElement>(id).onchange=e=>void control(field,(e.target as HTMLInputElement).checked).catch(err=>notice(err.message));
  el<HTMLInputElement>('threshold').onchange=e=>void control('threshold',Number((e.target as HTMLInputElement).value)).catch(err=>notice(err.message));
  for(const id of ['quiz-open','quiz-pause','quiz-end','quiz-reveal','quiz-next','quiz-leaderboard'])action(id,()=>control(id,true));
}
function updateDashboard(){
  if(activeView!=='dashboard'||!room)return;
  const r=room;
  el('classHeading').textContent=r.name;
  el('code').textContent=r.code;
  el('teacherPhase').textContent=`${activities[r.activity][0]} · ${r.activity+1}/${activities.length} · ${phaseName(r.phase)}`;
  el('rosterLive').innerHTML=(r.roster??[]).map(s=>`<p><strong>${esc(s.label)}</strong> · ${s.online?'Connected':s.joined?'Disconnected':'Not yet joined'} · ${s.hints} hints · ${s.guide} guide opens ${s.built?'· Build complete':''} ${s.focus&&Date.now()-s.focus.since>=r.threshold*1000?'· Away '+Math.floor((Date.now()-s.focus.since)/1000)+' s':''}</p>`).join('');
  const quiz=r.quiz;
  el('quizLive').innerHTML=`<h2>${esc(quiz.prompt)}</h2><p>${quiz.left?'Paused':quiz.open?Math.max(0,Math.ceil((quiz.ends-Date.now())/1000))+' s':'Closed'} · ${quiz.submissions?.length??0} submitted</p>${quiz.options.map((opt,i)=>`<p>${esc(opt)} · ${quiz.distribution?.[i]??0}</p>`).join('')}${r.roster?.map(s=>`<p>${esc(s.label)} · ${quiz.submissions?.includes(s.id)?'Submitted':'Waiting'}</p>`).join('')??''}${leaderboard(quiz.leaderboard)}`;
  const rosterChoices='<option value="">Choose</option>'+(r.roster??[]).map(s=>`<option value="${s.id}">${esc(s.label)}</option>`).join('');
  for(const id of ['programmer','builder','quickProgrammer'])if(el(id)!==document.activeElement)el(id).innerHTML=rosterChoices;
  if(el('quickProgrammer')!==document.activeElement)el<HTMLSelectElement>('quickProgrammer').value=r.programmer;
  for(const [id,value] of Object.entries({activitySelect:r.activity,phase:r.phase,permission:r.permission,programmer:r.programmer,pacing:r.pacing,builder:r.builder??'',threshold:r.threshold}))if(el(id)!==document.activeElement)(el<HTMLInputElement>(id)).value=String(value);
  for(const [id,value] of Object.entries({focusEnabled:r.focus,hints:r.hints,guide:r.guide,solution:r.solution,released:r.released}))if(el(id)!==document.activeElement)el<HTMLInputElement>(id).checked=value;
  el('contributions').innerHTML=(r.events??[]).slice(-10).reverse().map(e=>`<p>${esc(e.name)} saved revision ${e.revision} in activity ${e.activity+1}</p>`).join('');
  if(el('matrix').hidden)return;
  const qs=questions[activity]??[];
  if(!qs.length){el('matrix').textContent='This activity has no individual questions.';return;}
  el('matrix').innerHTML=`<table><thead><tr><th>Student</th>${qs.map((_,i)=>`<th>Q${i+1}</th>`).join('')}<th>First / Final</th></tr></thead><tbody>${(r.roster??[]).map(s=>{
    const rows=s.answers[activity]??{};
    const scores=qs.reduce((n,_,i)=>[n[0]+Number(rows[i]?.[0]?.correct??false),n[1]+Number(rows[i]?.at(-1)?.correct??false)], [0,0]);
    return `<tr><th>${esc(s.label)}</th>${qs.map((_,i)=>`<td><button data-cell="${s.id}-${i}">${rows[i]?.length?(rows[i].at(-1)?.correct?'Correct':'Incorrect'):'Unanswered'}</button></td>`).join('')}<td>${scores.join(' / ')}</td></tr>`;
  }).join('')}<tr><th>Class accuracy</th>${qs.map((_,i)=>{const answers=(r.roster??[]).flatMap(s=>s.answers[activity]?.[i]?.at(-1)??[]);return `<td>${answers.length?Math.round(100*answers.filter(a=>a.correct).length/answers.length)+'%':'—'}</td>`;}).join('')}<td></td></tr></tbody></table>`;
  el('matrix').querySelectorAll<HTMLButtonElement>('button').forEach(b=>b.onclick=()=>{
    const [id,i]=b.dataset.cell!.split('-'),q=qs[Number(i)],student=r.roster?.find(s=>s.id===id);
    modal(`<h2>${esc(student?.label)}</h2><p>${esc(q.prompt)}</p><p>Answer: ${esc(q.accepted?.[0]??q.value)} ${esc(q.unit)}. ${esc(q.explanation)}</p><ol>${student?.answers[activity]?.[Number(i)]?.map(a=>`<li>${esc(a.original)} · ${a.correct?'Correct':'Incorrect'}</li>`).join('')??''}</ol>`);
  });
}
function exportCsv(){
  const quote=(value:unknown)=>'"'+String(value??'').replace(/^[\s]*[=+@-]/,x=>"'"+x).replaceAll('"','""')+'"';
  const lines=['Student,Activity,Question,First attempt correct,Final answer correct'];
  for(const s of room?.roster??[])for(const [activity,items] of Object.entries(s.answers))for(const [question,attempts] of Object.entries(items))lines.push([s.label,Number(activity)+1,Number(question)+1,attempts[0]?.correct,attempts.at(-1)?.correct].map(quote).join(','));
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/csv'}));a.download='classroom-results.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function leaderboard(rows:Room['quiz']['leaderboard']){
  return rows?.length?`<h3>Quiz leaderboard</h3><ol>${rows.map(r=>`<li>${esc(r.name)} · ${r.score} correct</li>`).join('')}</ol>`:'';
}
function enterActivity(preview:boolean){
  workspace?.dispose();workspace=undefined;arena?.dispose();arena=undefined;
  simulator.reset();audioPlaying='';revision=-1;playback=0;guideStep=0;hintStep=0;applying=false;conflict=false;draft=undefined;
  if(!room||preview){saved.activity=activity;saveLocal();}
  if(mode!=='teacher'&&room)draft=readDraft();
  activeView='activity-'+activity;
  shell(`<div class="activity-head"><div><h1>${activities[activity][0]}</h1><p id="modeLabel"></p></div><progress value="${activity+1}" max="${activities.length}" aria-label="Lesson activity"></progress><span id="presence"></span><button id="full">Full Screen</button>
  ${room&&mode==='teacher'?'<button id="backDash">Dashboard</button>':''}
  ${!room||room.pacing==='independent'?'<button id="backActivity">Previous</button><button id="nextActivity">Next</button>':''}</div><div id="activityBody"></div>`,true);
  action('full',fullscreen);action('backDash',()=>{workspace?.dispose();workspace=undefined;arena?.dispose();arena=undefined;dashboard();updateDashboard();});
  action('backActivity',()=>goActivity(-1,preview));action('nextActivity',()=>goActivity(1,preview));
  if(activity===0)showQuiz(preview);
  else if(activity===1){
    el('activityBody').innerHTML=`<section class="panel"><h2>Remember My Blocks?</h2><p>A My Block is a block you create yourself. It can contain several instructions. Instead of writing the same instructions again and again, you can reuse your own block.</p>
    <div class="two"><div><h3>Write each step again</h3><p class="blockChip">Move 20 cm</p><p class="blockChip">Turn right 90°</p><p class="blockChip">Move 20 cm</p><p class="blockChip">Turn right 90°</p></div><div><h3>Make one My Block</h3><p class="blockChip custom">Define Move and Turn</p><p class="blockChip">Move 20 cm</p><p class="blockChip">Turn right 90°</p><p class="blockChip custom">Call Move and Turn</p><p class="blockChip custom">Call Move and Turn</p></div></div>
    ${!room||room.pacing==='independent'?'<button id="practice">Start Practice</button>':''}</section>`;action('practice',()=>goActivity(1,preview));
  } else if(activity===3||activity===12)showPhysical(preview);
  else showLab(preview);
  updateLive();
}
async function goActivity(delta:number,preview:boolean){
  const next=Math.max(0,Math.min(activities.length-1,activity+delta));
  if(next===activity)return;
  if(room&&mode!=='teacher')await api(endpoint('activity'),{value:next});
  else if(room)await control('activity',next);
  else {activity=next;enterActivity(preview);}
}
let localQuizIndex=0,localQuizAnswers:Record<number,number>={};
function showQuiz(preview:boolean){
  el('activityBody').innerHTML='<section class="quizPanel" id="studentQuiz"></section>';
  if(!room)renderQuiz(preview);
}
function renderQuiz(preview=false){
  const node=el('studentQuiz');if(!node)return;
  const remote=room?.quiz;
  const index=remote?.index??localQuizIndex;
  const item=quiz[index];
  const answer=localQuizAnswers[index];
  const show=remote?remote.reveal||mode==='teacher':preview||answer!=null;
  const submitted=remote?.submitted??(answer!=null);
  const key=[index,submitted,show,remote?.open,!!remote?.left,remote?.leaderboard?.length].join('|');
  if(node.dataset.key!==key){
    node.dataset.key=key;
    node.innerHTML=`<div class="quizStatus"><strong>Individual work · Work silently</strong><span>Question ${index+1} / ${quiz.length}</span><span id="quizClock"></span></div>
    <h2>${help(remote?.prompt??item[0])}</h2>${componentPhotos[index]?`<img class="componentPhoto" src="${componentPhotos[index][1]}" alt="${show?'Official LEGO Education photograph of '+componentPhotos[index][0]:'LEGO Education component photograph'}">`:''}<div class="quizChoices">${(remote?.options??item[1]).map((opt,i)=>`<button class="choice c${i}" data-answer="${i}" ${submitted||remote&&(!remote.open||remote.left)?'disabled':''}><span aria-hidden="true">${['▲','◆','●','■'][i]}</span>${esc(opt)}</button>`).join('')}</div>
    ${submitted?'<p role="status">Answer submitted.</p>':''}
    ${show?`<p>${remote?.result===undefined?'':remote.result?'Correct. ':'Try again next time. '}Answer: ${esc(item[1][remote?.correct??item[2]])}. ${esc(remote?.explanation??item[3])}</p>`:''}
    ${!room&&show&&index<quiz.length-1?'<button id="nextQuiz">Next Question</button>':''}${leaderboard(remote?.leaderboard)}`;
    action('nextQuiz',()=>{localQuizIndex++;renderQuiz(preview);});
    node.querySelectorAll<HTMLButtonElement>('[data-answer]').forEach(b=>b.onclick=async()=>{
      try{const option=Number(b.dataset.answer);if(room)await api(endpoint('quiz'),{index,option});else{localQuizAnswers[index]=option;renderQuiz(preview);}}
      catch(e){notice((e as Error).message);}
    });
  }
  if(el('quizClock'))el('quizClock').textContent=remote?(remote.left?'Paused':remote.open?Math.max(0,Math.ceil((remote.ends-Date.now())/1000))+' s':'Waiting for teacher'):'';
}
function showPhysical(preview:boolean){
  const final=activity===12;
  el('activityBody').innerHTML=`<section class="panel"><h2>${final?'Physical Robot Challenge':'Meet the robot tools'}</h2><p>${final?'Build with your class. You can return to virtual practice any time.':'Robots use tools to move objects in different ways.'}</p>
  ${final?`<img class="heroRobot" src="${robotImage}" alt="LEGO Education Advanced Driving Base with attachments">`:''}
  <div class="three">${tools.map(([name,description,steps,url],i)=>`<article><img src="${i===2?crateImage:toolImage}" alt="${i===2?'Official crate photograph':'Official photograph of the two attachment builds'}"><h3>${name}</h3><p>${description}</p>${final?`<p>${steps} building steps</p><a class="buildLink" href="${url}" target="_blank" rel="noopener">Official Building Instructions</a>`:''}</article>`).join('')}</div>
  ${final?'<div id="personalResults"></div><label>What would you change about your program?<textarea id="reflection" maxlength="500"></textarea></label><button id="saveReflection">Save reflection</button> <button id="built">Mark Physical Build Complete</button>':'<button id="answers">Knowledge check</button>'}</section>`;
  app.querySelectorAll<HTMLAnchorElement>('.buildLink').forEach(link=>link.onclick=()=>{externalUntil=Date.now()+30*60000;if(room&&mode!=='teacher')void api(endpoint('focus'),{away:false}).catch(()=>{});});
  action('answers',()=>assessment(preview));
  action('built',async()=>{if(room&&mode!=='teacher')await api(endpoint('physical'),{});else localStorage.setItem('academy-physical-build','complete');notice('Physical build marked complete.');});
  if(final){
    const answers=room?.answers??saved.answers??{};
    const finalAnswers=Object.values(answers[11]??{});
    const graded=finalAnswers.filter(a=>a.at(-1)?.correct!==undefined);
    const mastered=(questions[11]??[]).filter((_,i)=>answers[11]?.[i]?.at(-1)?.correct===true).map(q=>q.objective);
    const practice=(questions[11]??[]).filter((_,i)=>answers[11]?.[i]?.at(-1)?.correct===false).map(q=>q.objective);
    el('personalResults').innerHTML=`<h3>Your results</h3><p>Activities with submitted answers: ${Object.keys(answers).length}</p><p>Final assessment: ${graded.length?graded.filter(a=>a.at(-1)?.correct).length+' / '+questions[11].length:finalAnswers.length+' submitted'}</p>${mastered.length?`<p>Mastered: ${esc(mastered.join(', '))}</p>`:''}${practice.length?`<p>Practice: ${esc(practice.join(', '))}</p>`:''}`;
    const storageKey='academy-reflection-'+(room?.code??'independent');
    const field=el<HTMLTextAreaElement>('reflection');field.value=localStorage.getItem(storageKey)??'';
    field.oninput=()=>localStorage.setItem(storageKey,field.value);
    action('saveReflection',async()=>{if(room&&mode!=='teacher')await api(endpoint('reflection'),{value:field.value});notice('Reflection saved.');});
  }
}
function showLab(preview:boolean){
  const task=tasks[activity];
  el('activityBody').innerHTML=`<div class="toolbar labtools"><button id="task">Task</button><button id="hint">Reveal Hint</button><button id="guideButton">Step-by-Step Guide</button><button id="run">▶ Run</button><button id="stop">■ Stop</button><button id="reset">↺ Reset</button><button id="answers">Questions</button><span id="permissionStatus"></span><button id="draftDownload" hidden>Download draft</button><button id="discardDraft" hidden>Use shared program</button></div>
  <div class="split" id="split"><section id="blockArea" aria-label="Blockly programming"></section><section class="robotPanel"><div id="robotView" aria-label="Robot simulation"></div><div class="toolbar"><button id="camera">Top view</button><span id="telemetry" aria-live="off"></span></div></section></div>`;
  workspace=createWorkspace(el('blockArea'));
  const toolbox=lessonToolbox(true);
  workspace.updateToolbox({...toolbox,contents:[...toolbox.contents,{kind:'category',name:'Tools',colour:'#168d78',contents:['lab_tool_speed','lab_tool_move','lab_beep'].map(type=>({kind:'block',type}))}]});
  const ourWorkspace=workspace;
  const observer=new ResizeObserver(()=>{if(workspace===ourWorkspace)Blockly.svgResize(ourWorkspace);else observer.disconnect();});observer.observe(el('blockArea'));
  try{arena=createArena(el('robotView'),()=>{});arena.setUpgrade(true);arena.top();}catch{el('robotView').textContent='3D is unavailable. You can still run programs and read the measurements.';}
  loadWorkspace(preview?reference(activity):room?.workspace??saved.work?.[activity]??blankWorkspace());
  if(room){revision=room.revision;if(draft){conflict=true;draftButtons();}}
  workspace.addChangeListener(event=>{
    if(applying||event.isUiEvent||workspace!==ourWorkspace)return;
    if(!room){if(!preview){(saved.work??={})[activity]=Blockly.serialization.workspaces.save(ourWorkspace);saveLocal();}return;}
    if(!room.canEdit||conflict)return;
    if(!draft)draftRevision=revision;
    draft=Blockly.serialization.workspaces.save(ourWorkspace);persistDraft();
    clearTimeout(editTimer);editTimer=window.setTimeout(()=>void publish(),320);
  });
  const displayTask=()=>{
    const exact=activity===8?'<ol><li>When program starts</li><li>Motor D set speed to 100%</li><li>Motor D run counterclockwise for 1 second</li><li>Motor D run clockwise for 70 degrees</li><li>Play beep 60 for 0.2 seconds</li><li>Motor D run clockwise for 180 degrees</li></ol>':'';
    modal(`<h2>${activities[activity][0]}</h2><p>${help(task[0])}</p><p><strong>Success</strong> · ${help(task[1])}</p>${exact}<p>${room?rules(room.phase):''}</p><button id="startBuilding">Start Building</button>`);
    action('startBuilding',()=>el<HTMLDialogElement>('modal').close());
  };
  action('task',displayTask);
  action('hint',async()=>{if(room&&mode!=='teacher')await api(endpoint('hint'),{});const hints=task[2];modal(`<h2>Hint</h2><p>${help(hints[Math.min(hintStep,hints.length-1)])}</p>`);hintStep++;});
  action('guideButton',async()=>{if(room&&mode!=='teacher')await api(endpoint('guide'),{});showGuide();});
  action('answers',()=>assessment(preview));
  action('camera',()=>{const btn=el('camera');if(btn.textContent==='Top view'){arena?.top();btn.textContent='3D view';}else{arena?.iso();btn.textContent='Top view';}});
  action('run',()=>runAction('run'));action('stop',()=>runAction('stop'));action('reset',()=>runAction('reset'));
  action('discardDraft',()=>{draft=undefined;conflict=false;persistDraft();loadWorkspace(room?.workspace??blankWorkspace());revision=room?.revision??0;draftButtons();notice('Shared program loaded.');});
  action('draftDownload',()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(draft)],{type:'application/json'}));a.download='robot-academy-draft.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);});
  if(preview||room?.solution){
    const button=document.createElement('button');button.textContent='Reference program';
    button.onclick=()=>{if(room&&!room.canEdit){modal('<h2>Reference program</h2><pre>'+esc(JSON.stringify(reference(activity),null,2))+'</pre>');}else loadWorkspace(reference(activity));};el('permissionStatus').after(button);
  }
  const split=el('split');
  const slider=document.createElement('input');slider.type='range';slider.min='35';slider.max='72';slider.value='60';slider.setAttribute('aria-label','Programming workspace width');
  slider.oninput=()=>split.style.setProperty('--split',slider.value+'%');el('permissionStatus').after(slider);
  displayTask();
}
let guideRender=0;
function showGuide(){
  const render=++guideRender;
  const blocks=(reference(activity).blocks as {blocks:Block[]}).blocks;
  const steps:{block:Block;root:Block;position:number}[]=[];
  for(const root of blocks) {
    let position=0;
    for(let block:Block|undefined=root;block;block=block.next?.block)steps.push({block,root,position:position++});
  }
  guideStep=Math.min(guideStep,steps.length-1);
  const {block:expected,root,position}=steps[guideStep];
  const category=expected.type.startsWith('lab_tool')||expected.type==='lab_beep'?'Tools':
    expected.type.startsWith('procedures_')?'My Blocks':expected.type==='lab_start'?'Events':
    expected.type==='lab_until'?'Control':expected.type==='lab_zero'?'Sensors':'Movement';
  el('blockArea').querySelectorAll<HTMLElement>('.blocklyToolboxCategory').forEach(item=>item.classList.toggle('guideTarget',item.textContent?.trim()===category));
  const name=expected.type.replace(/^lab_/,'').replaceAll('_',' ');
  let panel=el('floatingGuide');
  if(!panel){panel=document.createElement('aside');panel.id='floatingGuide';panel.setAttribute('aria-label','Programming guide');el('activityBody').append(panel);}
  panel.innerHTML=`<h2>Guide · ${guideStep+1}/${steps.length}</h2><p>Open <strong>${category}</strong> and add or configure this block.</p><p class="blockChip">${esc(name)} ${esc(Object.values(expected.fields??{}).join(' · '))}</p><div class="toolbar"><button id="guidePrev" ${guideStep?'':'disabled'}>Previous</button><button id="guideNext">Next</button><button id="guideHide">Minimize</button><button id="guideClose">Close</button></div><p id="guideStatus"></p>`;
  action('guidePrev',()=>{guideStep--;showGuide();});
  action('guideHide',()=>panel.remove());action('guideClose',()=>panel.remove());
  action('guideNext',()=>{if(guideStep<steps.length-1){guideStep++;showGuide();}else panel.remove();});
  const validate=()=>{
    if(!panel.isConnected||render!==guideRender)return;
    const matches=(block:Blockly.Block|null,spec:Block)=>block?.type===spec.type &&
      Object.entries(spec.fields??{}).every(([field,value])=>String(block.getFieldValue(field))===String(value));
    const matched=workspace?.getTopBlocks(false).some(top=>{
      if(!matches(top,root))return false;
      let candidate:Blockly.Block|null=top;
      for(let index=0;index<position;index++)candidate=candidate?.getNextBlock()??null;
      return matches(candidate,expected);
    });
    el<HTMLButtonElement>('guideNext').disabled=!matched;
    el('guideStatus').textContent=matched?'Block found.':'Add the matching block and settings to continue.';
    requestAnimationFrame(validate);
  };validate();
}
function assessment(preview:boolean){
  const qs=questions[activity]??[];
  const answers=room?.answers??saved.answers??{};
  const draftKey='academy-answer-draft-'+(room?.code??'local')+'-'+activity;
  const responses=JSON.parse(localStorage.getItem(draftKey)||'{}') as Record<number,string>;
  modal(`<h2>Individual questions</h2><p>${rules('assessment')}</p><div class="answerList">${qs.map((q,i)=>{
    const last=answers[activity]?.[i]?.at(-1);
    return `<form data-question="${i}"><label>${i+1}. ${help(q.prompt)}<input name="answer" maxlength="180" required value="${esc(responses[i]??last?.original??'')}"></label>
    ${preview?`<p>Answer: ${esc(q.accepted?.[0]??q.value)} ${esc(q.unit)}. ${esc(q.explanation)}</p>`:'<button>Submit</button>'}<p role="status">${last?last.correct===undefined?'Submitted.':last.correct?'Correct. '+esc(q.explanation):'Try again. '+esc(q.explanation):''}</p></form>`;
  }).join('')}</div>`);
  el('modal').querySelectorAll<HTMLFormElement>('form').forEach(form=>{
    const i=Number(form.dataset.question),input=form.querySelector<HTMLInputElement>('input')!;
    input.oninput=()=>{responses[i]=input.value;localStorage.setItem(draftKey,JSON.stringify(responses));};
    form.onsubmit=async e=>{
      e.preventDefault();const original=input.value;const status=form.querySelector('[role=status]')!;
      try{
        if(room){await api(endpoint('answer'),{index:i,answer:original});status.textContent='Answer submitted.';}
        else{const ok=grade(qs[i],original);const list=((saved.answers??={})[activity]??={})[i]??=[];list.push({original,correct:ok,at:Date.now()});saveLocal();status.textContent=(ok?'Correct. ':'Try again. ')+qs[i].explanation;}
      }catch(e){status.textContent=(e as Error).message;}
    };
  });
}
function workspaceDraftKey(){return 'academy-shared-draft-'+code+'-'+activity;}
function persistDraft(){if(draft)localStorage.setItem(workspaceDraftKey(),JSON.stringify(draft));else localStorage.removeItem(workspaceDraftKey());}
function readDraft(){try{return JSON.parse(localStorage.getItem(workspaceDraftKey())??'null')??undefined;}catch{return undefined;}}
function draftButtons(){for(const id of ['draftDownload','discardDraft'])if(el(id))el(id).hidden=!conflict;}
function loadWorkspace(snapshot:Snapshot){
  if(!workspace)return;
  applying=true;Blockly.Events.disable();
  try{workspace.clear();Blockly.serialization.workspaces.load(snapshot,workspace);workspace.clearUndo();Blockly.svgResize(workspace);}
  finally{Blockly.Events.enable();applying=false;}
}
async function publish(){
  if(!draft||!room||sending||conflict)return;
  sending=true;const own=draft, current=activity;
  try{
    const reply=await api<{revision:number}>(endpoint('workspace'),{workspace:own,revision:draftRevision,activity:current});
    if(current!==activity)return;
    revision=draftRevision=reply.revision;
    if(draft===own){draft=undefined;persistDraft();}
  }catch(e){
    const failure=e as Error&{status?:number};
    if(failure.status===409||failure.status===403){conflict=true;draftButtons();}
    notice(failure.message);
  }finally{sending=false;}
  if(draft&&!conflict&&connected)editTimer=window.setTimeout(()=>void publish(),700);
}
function syncWorkspace(){
  if(!room||!workspace)return;
  if(room.revision>revision&&!sending){
    if(draft){conflict=true;draftButtons();}
    else {loadWorkspace(room.workspace??blankWorkspace());revision=room.revision;}
  }
  workspace.getAllBlocks(false).forEach(block=>{block.setMovable(room!.canEdit);block.setEditable(room!.canEdit);block.setDeletable(room!.canEdit);});
  const toolboxNode=el('blockArea').querySelector<HTMLElement>('.blocklyToolboxDiv');
  if(toolboxNode)toolboxNode.inert=!room.canEdit;
  const remote=room.playback;
  if(remote&&remote.num!==playback&&room.phase==='team'){
    playback=remote.num;
    try{runLocal(remote.action,remote.workspace??blankWorkspace());if(remote.action==='run')for(let i=0;i<Math.min(14400,Math.floor((Date.now()-remote.at)*.06));i++)simulator.tick(1/60);}
    catch(e){notice((e as Error).message);}
  }
}
function updateLive(){
  if(el('presence'))el('presence').textContent=room?(connected?`Connected · ${room.connected} students`:'Connection lost'):'Independent';
  if(el('modeLabel'))el('modeLabel').textContent=phaseName(room?.phase??'');
  if(el('studentQuiz')&&room)renderQuiz();
  if(el('permissionStatus')){
    el('permissionStatus').textContent=room&&!room.canEdit?'Read-only workspace':'Editing allowed';
    for(const id of ['run','stop','reset'])el<HTMLButtonElement>(id).disabled=!!room&&(!room.canRun||!connected);
    el<HTMLButtonElement>('hint').disabled=!!room&&!room.hints&&mode!=='teacher';
    el<HTMLButtonElement>('guideButton').disabled=!!room&&!room.guide&&mode!=='teacher';
  }
}
async function runAction(command:string){
  if(!workspace)return;
  if(room){
    if(!connected||!room.canRun)throw Error('The teacher has paused running.');
    if(room.phase==='team'){await publish();if(conflict||draft)throw Error('Resolve your pending edit before running.');await api(endpoint('play'),{action:command});return;}
    runLocal(command,room.workspace??blankWorkspace());return;
  }
  runLocal(command);
}
let audio:AudioContext|undefined, audioPlaying='';
function runLocal(command:string,snapshot?:Snapshot){
  if(command==='stop'){simulator.stop();return;}
  simulator.reset();arena?.clear();audioPlaying='';
  if(command==='reset')return;
  audio??=new AudioContext();void audio.resume().catch(()=>{});
  if(snapshot){
    const headless=new Blockly.Workspace();
    try{
      Blockly.serialization.workspaces.load(snapshot,headless);
      simulator.executeStream(compileMyBlocks(headless).run('start'));
    }finally{headless.dispose();}
  }else if(workspace)simulator.executeStream(compileMyBlocks(workspace).run('start'));
}
let previous=performance.now(), accumulator=0;
function animate(now:number){
  if(workspace){
    if(simulator.state==='running'){
      accumulator+=Math.min(.15,(now-previous)/1000);
      while(accumulator>=1/60&&simulator.state==='running'){
        const command=simulator.program[simulator.index];
        const signature=simulator.index+':'+command?.id;
        if(command?.kind==='beep'&&audio&&audio.state==='running'&&signature!==audioPlaying){
          audioPlaying=signature;const tone=audio.createOscillator(), gain=audio.createGain();gain.gain.value=.06;
          tone.frequency.value=440*2**((command.note-69)/12);tone.connect(gain).connect(audio.destination);tone.start();tone.stop(audio.currentTime+command.seconds);
        }
        simulator.tick(1/60);accumulator-=1/60;
      }
    }else accumulator=0;
    arena?.draw(simulator);
    const telemetry=el('telemetry');
    if(telemetry)telemetry.textContent=`Motor D ${simulator.shaft.toFixed(1)}° · Speed ${simulator.toolSpeed}% · Arm ${Math.round(simulator.arm*60)}° · ${simulator.time.toFixed(2)} s · ${simulator.state}`;
    if(simulator.state==='error')notice(simulator.message);
    if(activity===10&&simulator.state==='done'){
      const called=simulator.history.some(item=>item.command.kind==='control')&&workspace.getAllBlocks(false).some(b=>b.type==='procedures_callnoreturn');
      if(simulator.delivered&&called){notice('Mission complete. The crate is in the destination.');if(!room&&!(saved.done??=[]).includes(activity)){saved.done.push(activity);saveLocal();}}
      else notice('Move the crate into the green zone using a My Block.');
    }
  }
  previous=now;requestAnimationFrame(animate);
}
let enteredFull=false, away=false;
function focusChanged(){
  if(!room?.focus||mode!=='join')return;
  const current=Date.now()>=externalUntil&&(document.hidden||(enteredFull&&!document.fullscreenElement));
  if(current===away)return;
  away=current;
  void api(endpoint('focus'),{away}).catch(()=>{});
  if(!document.hidden && el('focusReminder')) el('focusReminder').hidden=!!document.fullscreenElement;
}
document.addEventListener('visibilitychange',focusChanged);
document.addEventListener('fullscreenchange',()=>{if(document.fullscreenElement){enteredFull=true;if(el('focusReminder'))el('focusReminder').hidden=true;}focusChanged();});
requestAnimationFrame(animate);
if(mode==='teacher'){
  if(signed&&code)connect(code);
  else if(signed)void teacherHome().catch(login);
  else void login();
}else if(mode==='join')join();
else if(mode==='student'){activity=saved.activity??0;enterActivity(false);}
else landing();

