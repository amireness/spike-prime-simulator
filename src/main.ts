import * as Blockly from 'blockly';
import { blankWorkspace, compile, compileMyBlocks, createWorkspace, lessonToolbox } from './blocks';
import { createArena, robotComponents, type RobotComponent } from './arena';
import { missions, type Part } from './missions';
import { Simulator, START } from './simulator';
import { badges, levelIcons, remaining, finishClock, formatTime, totalXP, type Clock } from './adventure';
import { exampleProgram, championQuiz } from './guides';
import { experiments, comprehension, type Experiment, type LessonQuestion } from './experiments';
import { myExperiments, myBlocksReference, myQuiz, type MyExperiment } from './my-blocks-lesson';
import { buildTasks, previousBuildLength } from './classroom-guide';
import { lessonFiveAnswers, lessonSixAnswers, lessonFiveRunBehaviors, lessonSixRunBehaviors } from './teacher';
import { setupOffline } from './offline';
import './style.css';
import './game.css';

document.title = 'Robot Academy: SPIKE Prime Simulator';
const lessonTitles = { 5: 'Advanced Driving Base', 6: 'My Blocks' };
const myActivities = ['Movement Review', 'Create Your First My Block', 'Button Controller', 'Square Challenge', 'Robot Navigator', 'Championship Quiz'];
let lesson: 5 | 6 = 5;
const activities = () => lesson === 5 ? missions : myActivities.map(title => ({ title, objective: '' }));
const championship = () => lesson === 5 ? championQuiz : myQuiz;
const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <header class="masthead">
    <button id="home" class="brand" type="button" hidden>Change lesson</button>
    <button id="switchStudent" type="button">Switch Student</button>
    <span id="offlineStatus" role="status" hidden></span>
    <button id="appUpdate" type="button" hidden>Reload to update</button>
    <div id="gameStats" class="game-stats" hidden>
      <span id="identity"></span>
      <span id="timer" class="stat" role="timer" hidden></span>
      <button id="results" type="button">Results</button><button id="fullscreen" type="button">Fullscreen</button>
    </div>
  </header>
  <main id="welcome">
    <section class="lesson-chooser">
      <div class="welcome-copy">
        <h1>Choose a lesson</h1>
        <nav id="lessonSelect" class="lesson-select" aria-label="Lessons"></nav>
        <a class="lesson-seven-link" href="./lesson7.html"><span>Lesson 7</span> Robot Attachments</a>
        <a class="lesson-seven-link" href="./lesson8.html?mode=teacher"><span>Lesson 8</span> Mission Ready</a>
        <form id="startForm">
          <label>Student nickname<input id="studentName" maxlength="30" required autocomplete="off" placeholder="e.g. Alex"></label>
          <label>Robot name<input id="robotName" maxlength="24" required placeholder="e.g. Bolt"></label>
          <label class="mode-choice"><input id="timedChoice" type="checkbox" checked> Student Challenge Mode</label>
          <button id="start" type="submit" class="primary">Start lesson</button>
        </form>
        <button id="teacher" type="button" class="teacher-link">Teacher mode</button>
      </div>
    </section>
  </main>
  <main id="lab" hidden>
    <div id="lessonProgress">
      <label class="activity-label">Activity <select id="activitySelect"></select></label>
      <div class="progress-reading"><progress id="completionBar" max="100" value="0" aria-label="Lesson completion"></progress><output id="completionValue">0%</output></div>
      <button id="continueActivity" class="primary" type="button" hidden>Next activity</button>
    </div>
    <div id="returnNote" class="return-note" role="status" hidden></div>
    <div class="lab-grid">
      <section class="mission" aria-label="Experiment instructions">
        <div id="missionText"></div>
      </section>
      <section class="lab-card editor" aria-label="Programming workspace">
        <div class="card-head"><button id="clearProgram" class="quiet" type="button">Clear blocks</button><button id="resetMission" class="quiet" type="button">Reset activity</button></div>
        <div id="workspace" aria-label="Blockly programming workspace"></div>
        <div class="runbar"><button id="run" class="primary" type="button">▶ Run Robot</button><button id="pause" type="button">Pause</button><button id="step" type="button">Step</button><button id="stop" type="button">Stop</button><button id="resetRobot" type="button">Reset Robot</button></div>
        <p id="programMessage" role="status" hidden></p>
      </section>
      <section class="lab-card simulator" aria-label="Robot simulator">
        <div class="card-head"><span class="state" id="simState">Ready</span></div>
        <div id="arena">
          <div class="camera"><button id="iso" aria-pressed="true" type="button">3D</button><button id="top" aria-pressed="false" type="button">Top</button><button id="inspectRobot" type="button" title="Center and zoom in on the robot" hidden>Inspect</button><button id="zoomIn" aria-label="Zoom in" type="button">+</button><button id="zoomOut" aria-label="Zoom out" type="button">−</button></div>
          <div id="previousTrail" class="arena-legend" hidden><span><i class="legend-trail"></i>This run</span><span><i class="legend-previous"></i>Previous run</span></div>
        </div>
        <div id="hubButtons" class="hub-buttons" hidden><button id="hubLeft" type="button" disabled>◀ Left hub button</button><button id="hubRight" type="button" disabled>Right hub button ▶</button></div>
        <div class="telemetry">
          <div><span>Yaw angle</span><b id="yaw">0.0°</b><button id="explainYaw" class="reading-help" type="button" aria-label="Explain yaw angle" title="Explain yaw angle"></button></div>
          <div><span>Motor speed L / R</span><b id="speed">0 / 0%</b><button id="explainSpeed" class="reading-help" type="button" aria-label="Explain motor speed" title="Explain motor speed"></button></div>
          <div><span>Distance</span><b id="distance">0.0 cm</b><button id="explainDistance" class="reading-help" type="button" aria-label="Explain distance" title="Explain distance"></button></div>
          <div><span>Run time</span><b id="runTime">0.00 s</b><button id="explainTime" class="reading-help" type="button" aria-label="Explain run time" title="Explain run time"></button></div>
        </div>
        <div id="inspection">
          <label>Robot component <select id="componentPicker"><option value="">Choose a component</option>${(['hub', 'motorA', 'motorE', 'leftWheel', 'rightWheel', 'yaw'] as const).map(id => `<option value="${id}">${robotComponents[id][0]}</option>`).join('')}</select></label>
          <p id="componentDescription" role="status" hidden><strong id="componentName"></strong> <span id="componentFunction"></span></p>
        </div>
      </section>
    </div>
  </main>
  <dialog id="celebration"><div class="confetti" aria-hidden="true"></div><div class="modal-inner"><div id="earnedIcon" class="earned-icon" aria-hidden="true"></div><p class="eyebrow">BADGE EARNED</p><h2>ACTIVITY COMPLETE</h2><p id="earnedBadge"></p><p id="earnedDetails"></p><div class="modal-actions"><button id="keepPractice" type="button">Keep practicing</button><button id="celebrateNext" class="primary" type="button">Next activity</button></div></div></dialog>
  <dialog id="summary"><div class="modal-inner"><p class="eyebrow">ADVENTURE RESULTS</p><h2 id="summaryTitle"></h2><div id="summaryBody"></div><div class="modal-actions"><button id="summaryClose" class="primary" type="button">Continue practice</button></div></div></dialog>
  <dialog id="studentPanel"><div class="modal-inner"><h2>Switch Student</h2>
    <div id="studentList" class="teacher-levels"></div>
    <form id="studentForm"><label>New student nickname <input id="newNickname" maxlength="30" required autocomplete="off"></label>
    <button class="primary" type="submit">Create student profile</button></form>
    <div class="modal-actions"><button id="studentClose" type="button">Close</button></div>
  </div></dialog>
  <dialog id="teacherPanel"><div class="modal-inner"><p class="eyebrow">INSTRUCTOR TOOLS</p><h2>Teacher mode</h2>
    <h3>Student progress on this device</h3><div id="teacherProgress"></div>
    <button id="exportResults" type="button">Download CSV</button>
    <p>Settings apply on this browser. Previews have their own workspace.</p>
    <div class="teacher-settings"><label>Challenge duration (minutes)<input id="teacherDuration" type="number" min="1" max="180" required></label>
    <label><input id="teacherSound" type="checkbox"> Celebration sound</label><button id="saveSettings" class="primary" type="button">Save settings</button></div>
    <h3>Preview an activity</h3><div id="teacherLevels" class="teacher-levels"></div>
    <button id="teacherReference" type="button">View quiz answer key</button><div id="referenceContent" hidden></div>
    <div class="modal-actions"><button id="resetSession" class="danger" type="button">Reset student session</button><button id="teacherClose" type="button">Close</button></div>
  </div></dialog>`;

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const button = (id: string) => get<HTMLButtonElement>(id);
const input = (id: string) => get<HTMLInputElement>(id);
const dialog = (id: string) => get<HTMLDialogElement>(id);
const legacyKey = 'spike-prime-lab-v1';
const lessons = [5, 6] as const;
type Lesson = typeof lessons[number];
type MissionSave = {
  code?: object; complete: boolean; attempts: number; hints: number; inspected: Part[]; started: number;
  best?: number; elapsed?: number; bonus?: boolean; improved?: boolean; experimentIndex?: number; observations?: { prediction?: string; answer?: string; result?: string }[];
  guideStep?: number; guideVersion?: number; quizStep?: number; quizPassed?: number[]; questionAnswers?: Record<number, number>; questionOrder?: number[][]; runNote?: string;
};
type Save = {
  current: number; missions: MissionSave[]; student?: string; robot?: string;
  timed?: boolean; screen?: 'welcome' | 'lab'; clock?: Clock; away?: boolean;
};
type Settings = { minutes: number; sound: boolean };
function read<T>(key: string, fallback: T): T {
  try { return (JSON.parse(localStorage.getItem(key) ?? 'null') as T | null) ?? fallback; }
  catch { return fallback; }
}
const fresh = (): MissionSave => ({ complete: false, attempts: 0, hints: 0, inspected: [], started: 0 });
const defaultSave = (): Save => ({ current: 0, missions: missions.map(fresh) });
type Profile = { id: string; nickname: string };
const profilesKey = 'robot-academy-profiles';
const activeKey = 'robot-academy-active-profile';
const profileLessonKey = (id: string, number: Lesson) => `robot-academy-profile-${id}-lesson-${number}`;
const profileSelectionKey = (id: string) => `robot-academy-profile-${id}-selected-lesson`;
const validSave = (value: Save | undefined) =>
  value?.missions?.length === missions.length && missions[value.current] ? value : undefined;
let saved = true;
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { saved = false; return false; }
}
function migrateProfiles(): Profile[] {
  const existing = read<Profile[] | undefined>(profilesKey, undefined);
  if (existing) return existing;
  const old = {
    5: validSave(read<Save | undefined>('robot-academy-lesson-5', undefined)) ?? validSave(read<Save | undefined>(legacyKey, undefined)),
    6: validSave(read<Save | undefined>('robot-academy-lesson-6', undefined)),
  };
  const selected = read<number>('robot-academy-active-lesson', 5) === 6 ? 6 : 5;
  const hasWork = (value?: Save) => !!value && (!!value.student || value.missions.some(item => item.started || item.complete || item.code));
  if (!lessons.some(number => hasWork(old[number]))) return [];
  const profile = { id: 'legacy', nickname: old[selected]?.student || old[selected === 5 ? 6 : 5]?.student || 'Saved student' };
  if (lessons.every(number => !old[number] || write(profileLessonKey(profile.id, number), old[number]))
    && write(profileSelectionKey(profile.id), selected) && write(activeKey, profile.id)) write(profilesKey, [profile]);
  return [profile];
}
function loadLesson(id: string | undefined, number: Lesson) {
  return (id && validSave(read<Save | undefined>(profileLessonKey(id, number), undefined))) || defaultSave();
}
let profiles = migrateProfiles();
let profile = profiles.find(item => item.id === read<string | undefined>(activeKey, undefined));
let saves = { 5: loadLesson(profile?.id, 5), 6: loadLesson(profile?.id, 6) };
if (profile && read<number>(profileSelectionKey(profile.id), 5) === 6) lesson = 6;
let data = saves[lesson];
const settingsKey = 'robot-academy-settings';
let settings = read<Settings>(settingsKey, { minutes: 60, sound: false });
let current = data.current;
let teaching = false, inLab = false, loading = false;
let preview = defaultSave();
const session = () => teaching ? preview : data;
const record = () => session().missions[current];
const completeCount = () => session().missions.filter(level => level.complete).length;
const unlocked = (index: number) => teaching || index === 0 || data.missions[index - 1]?.complete || data.missions[index]?.complete;
function persist() {
  if (profile) write(profileLessonKey(profile.id, lesson), data);
}

const workspace = createWorkspace(get('workspace'));
let saveTimer: number | undefined;
function saveCode() {
  if (loading || !inLab) return;
  const code = Blockly.serialization.workspaces.save(workspace);
  record().code = code;
  if (!teaching) persist();
}
function loadCode() {
  clearTimeout(saveTimer);
  loading = true;
  workspace.clear();
  try { Blockly.serialization.workspaces.load(record().code ?? blankWorkspace(), workspace); }
  catch {
    workspace.clear();
    Blockly.serialization.workspaces.load(blankWorkspace(), workspace);
  }
  workspace.clearUndo();
  workspace.getToolbox()?.clearSelection();
  Blockly.svgResize(workspace);
  const start = workspace.getTopBlocks(false).find(block => block.type === 'lab_start');
  if (teaching || (lesson === 6 && workspace.getTopBlocks(false).length > 1)) workspace.zoomToFit();
  else if (start) workspace.centerOnBlock(start.id, true);
  else workspace.scrollCenter();
  loading = false;
}
workspace.addChangeListener(event => {
  if (loading || !inLab) return;
  if (event.isUiEvent) return;
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(saveCode, 100);
});
new ResizeObserver(() => Blockly.svgResize(workspace)).observe(get('workspace'));
window.addEventListener('pagehide', saveCode);

const sim = new Simulator();
let controller: ReturnType<typeof compileMyBlocks> | undefined;
let eventSequence: ('start' | 'left' | 'right')[] = [];
let arena: ReturnType<typeof createArena> | undefined;
try { arena = createArena(get('arena'), componentInfo); }
catch {
  get('arena').querySelector('.camera')?.remove();
  get('arena').insertAdjacentHTML('afterbegin', '<p class="arena-error">The 3D view needs WebGL. You can still use the live readings and program your robot.</p>');
}
if (arena) {
  function camera(top: boolean) {
    if (top) arena!.top(); else arena!.iso();
    button('top').setAttribute('aria-pressed', String(top));
    button('iso').setAttribute('aria-pressed', String(!top));
  }
  button('top').onclick = () => camera(true);
  button('iso').onclick = () => camera(false);
  button('zoomIn').onclick = () => arena!.zoom(0.83);
  button('zoomOut').onclick = () => arena!.zoom(1.2);
  button('inspectRobot').onclick = () => {
    arena!.inspect();
    button('iso').setAttribute('aria-pressed', 'false');
    button('top').setAttribute('aria-pressed', 'false');
  };
}
function inspectionInfo(name: string, description: string) {
  get('componentName').textContent = name;
  get('componentFunction').textContent = description;
  get('componentDescription').hidden = false;
}
const componentPicker = get<HTMLSelectElement>('componentPicker');
function componentInfo(component: RobotComponent) {
  componentPicker.value = component;
  const [name, description] = robotComponents[component];
  inspectionInfo(name, description);
  const part: Part | undefined = component === 'motorA' || component === 'motorE' ? 'motors' :
    component === 'leftWheel' || component === 'rightWheel' ? 'wheels' :
    component === 'hub' || component === 'yaw' ? component : undefined;
  if (part && lesson === 5 && current === 0 && inLab && !record().inspected.includes(part)) {
    record().inspected.push(part);
    if (!teaching) persist();
    updateExperimentReady();
  }
}
componentPicker.onchange = () => {
  if (!componentPicker.value) {
    arena?.clearSelection();
    get('componentDescription').hidden = true;
    return;
  }
  const component = componentPicker.value as RobotComponent;
  if (arena) { arena.inspect(component); arena.selectComponent(component); }
  else componentInfo(component);
};
button('explainYaw').onclick = () => inspectionInfo('Yaw angle', 'The robot’s heading in degrees relative to the last time yaw was set to 0. Right turns increase yaw, left turns decrease it, and the display wraps at ±180°.');
button('explainSpeed').onclick = () => inspectionInfo('Motor speed', 'The left and right drive motor speeds as percentages of full speed. Negative values mean the motor is turning backward.');
button('explainDistance').onclick = () => inspectionInfo('Distance', 'The total path length in centimeters since Run, including backward motion. Turning in place does not add distance.');
button('explainTime').onclick = () => inspectionInfo('Run time', 'Seconds the program has run in the simulator, including time spent in Wait blocks.');
function clearTrails() { arena?.clear(); get('previousTrail').hidden = true; }
function report(message: string, tone = '') {
  const note = get('programMessage');
  note.textContent = [tone === 'retry' ? message : '', saved ? '' : 'Progress can only be kept in this tab.'].filter(Boolean).join(' ');
  note.hidden = !note.textContent;
}

function navigation() {
  const select = get<HTMLSelectElement>('activitySelect');
  select.replaceChildren(...activities().map(({ title }, index) => {
    const option = new Option(title, String(index), false, index === current);
    option.disabled = !unlocked(index);
    return option;
  }));
  const percentage = lessonProgress(session(), lesson);
  get<HTMLProgressElement>('completionBar').value = percentage;
  get('completionValue').textContent = percentage + '%';
  button('continueActivity').hidden = !record().complete || current >= missions.length - 1;
}
function lessonProgress(save: Save, number: Lesson) {
  const guides = number === 5 ? experiments : myExperiments;
  const quizzes = number === 5 ? [...comprehension, [], championQuiz] : [[], [], [], [], [], myQuiz];
  let done = 0, total = 0;
  for (const [index, level] of save.missions.entries()) {
    const tasks = guides[index]?.length ?? 0;
    const questions = quizzes[index].length;
    total += tasks + questions;
    done += level.complete ? tasks + questions : Math.min(tasks, level.experimentIndex ?? 0) +
      Math.min(Math.max(questions - 1, 0), level.quizPassed?.length ?? 0);
  }
  return Math.min(save.missions.every(level => level.complete) ? 100 : 99, Math.floor(done * 100 / total));
}
get<HTMLSelectElement>('activitySelect').onchange = event => switchMission(Number((event.target as HTMLSelectElement).value));
button('continueActivity').onclick = () => switchMission(current + 1);

const controlIcons = {
  run: ['▶', 'Run'], pause: ['Ⅱ', 'Pause'], step: ['▸❘', 'Step'], stop: ['■', 'Stop'],
  resetRobot: ['↺', 'Reset robot'], hubLeft: ['◀', 'Left hub button'], hubRight: ['▶', 'Right hub button'],
} as const;
function setControl(id: keyof typeof controlIcons, resume = false) {
  const control = button(id);
  const [icon, label] = resume ? ['▶', 'Resume'] : controlIcons[id];
  if (control.getAttribute('aria-label') === label) return;
  control.textContent = icon;
  control.setAttribute('aria-label', label);
  control.title = label;
}
function welcome() {
  if (inLab) saveCode();
  controller = undefined; sim.reset(); clearTrails();
  inLab = false;
  teaching = false;
  button('home').hidden = true;
  get('lab').hidden = true;
  delete app.dataset.lesson;
  get('gameStats').hidden = true;
  get('welcome').hidden = false;
  get('lessonSelect').innerHTML = lessons.map(number => `<button type="button" data-lesson="${number}" aria-pressed="${lesson === number}"><span class="lesson-number">Lesson ${number}</span><strong>${lessonTitles[number]}</strong><span class="lesson-percent" aria-label="${lessonProgress(saves[number], number)} percent complete">${lessonProgress(saves[number], number)}%</span></button>`).join('');
  get('lessonSelect').querySelectorAll<HTMLButtonElement>('button').forEach(item => item.onclick = () => {
    const student = input('studentName').value, robot = input('robotName').value;
    lesson = item.dataset.lesson === '6' ? 6 : 5;
    data = saves[lesson];
    if (profile) write(profileSelectionKey(profile.id), lesson);
    welcome();
    input('studentName').value ||= student;
    input('robotName').value ||= robot;
    get('lessonSelect').querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({ preventScroll: true });
  });
  input('studentName').value = profile?.nickname ?? '';
  input('studentName').readOnly = !!profile;
  input('robotName').value = data.robot ?? saves[lesson === 5 ? 6 : 5].robot ?? '';
  input('timedChoice').checked = data.timed ?? true;
  input('timedChoice').disabled = !!data.clock;
  button('start').textContent = data.student || data.missions.some(item => item.started || item.complete || item.code) ? 'Resume lesson' : 'Start lesson';
  window.scrollTo(0, 0);
}
function openLab(index: number) {
  current = index;
  controller = undefined; sim.reset(); clearTrails();
  get('returnNote').hidden = true;
  inLab = true;
  get('welcome').hidden = true;
  get('lab').hidden = false;
  app.dataset.lesson = String(lesson);
  const inspect = document.getElementById('inspectRobot');
  if (inspect) inspect.hidden = false;
  get('componentDescription').hidden = true;
  componentPicker.value = '';
  arena?.clearSelection();
  for (const id of Object.keys(controlIcons) as (keyof typeof controlIcons)[]) setControl(id);
  get('gameStats').hidden = false;
  button('home').hidden = false;
  get('identity').textContent = teaching ? 'Teacher preview' : `${data.student} · ${data.robot}`;
  button('home').title = 'Save and return to lesson selection';
  workspace.updateToolbox(lessonToolbox(lesson === 6));
  arena?.setCourse(lesson === 6);
  get('hubButtons').hidden = lesson !== 6;
  updateHubButtons();
  if (!teaching) {
    data.current = current;
    data.screen = 'lab';
    if (!record().started) record().started = Date.now();
    startClock();
    persist();
  } else if (!record().started) record().started = Date.now();
  if (teaching) record().code = referenceCode(activeExperiment());
  loadCode();
  syncSimulatorControls();
  renderMission();
  get('missionText').closest('.mission')!.scrollTop = 0;
  report(record().runNote || (current === 5 ? 'Choose an answer for each question, then check your answers.' : 'Follow the steps, run your robot, then answer the question.'), record().complete ? 'success' : record().runNote ? 'observed' : '');
  updateClock();
  window.scrollTo(0, 0);
}
function switchMission(index: number) {
  if (index === current || !unlocked(index)) return;
  saveCode();
  openLab(index);
}
button('home').onclick = welcome;
get<HTMLFormElement>('startForm').onsubmit = event => {
  event.preventDefault();
  const student = input('studentName').value.trim(), robot = input('robotName').value.trim();
  if (!student || !robot) {
    const field = input(student ? 'robotName' : 'studentName');
    field.setCustomValidity('Enter a name to start.');
    field.reportValidity();
    return;
  }
  if (!profile) createProfile(student, lesson);
  data.student = profile!.nickname;
  data.robot = robot;
  data.timed = data.clock ? true : input('timedChoice').checked;
  teaching = false;
  openLab(data.current);
  if (data.away) { remind(returnReminder()); data.away = false; persist(); }
};
for (const id of ['studentName', 'robotName']) input(id).oninput = () => input(id).setCustomValidity('');

function startClock() {
  if (!teaching && data.timed && !data.clock) {
    data.clock = { startedAt: Date.now(), durationMs: settings.minutes * 60_000 };
  }
}
function updateClock() {
  const clock = teaching ? undefined : data.clock;
  const timer = get('timer');
  timer.hidden = !clock || !inLab;
  button('fullscreen').hidden = !document.fullscreenEnabled;
  button('results').hidden = teaching;
  if (!clock) return;
  const left = remaining(clock, Date.now());
  timer.textContent = clock.finishedAt ? 'Practice' : '◷ ' + formatTime(left);
  timer.dataset.urgent = String(!clock.finishedAt && left < 5 * 60_000);
  if (!clock.finishedAt && left === 0) {
    data.clock = finishClock(clock, Date.now());
    captureTimedResults();
    persist();
    if (inLab) showSummary('Time is up! Your progress is saved.');
  }
}
type LevelResult = Pick<MissionSave, 'complete' | 'elapsed' | 'best' | 'attempts' | 'bonus' | 'improved'>;
function captureTimedResults() {
  const snapshot = data as Save & { results?: LevelResult[] };
  snapshot.results ??= data.missions.map(({complete, elapsed, best, attempts, bonus, improved}) => ({complete, elapsed, best, attempts, bonus, improved}));
}
function showSummary(title?: string) {
  const snapshot = (data as Save & { results?: LevelResult[] }).results;
  const levels = snapshot ?? data.missions;
  const count = levels.filter(level => level.complete).length;
  const bests = data.missions.map(level => level.best);
  const percentage = lessonProgress(data, lesson);
  get('summaryTitle').textContent = title ?? (snapshot ? 'Timed challenge results' : lesson === 5 && count === 6 ? 'Robotics Champion' : 'Your progress');
  const lessonSixScore = data.missions[5].complete ? myQuiz.length : (data.missions[5].quizPassed?.length ?? 0);
  get('summaryBody').innerHTML = (lesson === 6
    ? `<p class="summary-score"><strong>${percentage}%</strong> complete · Quiz ${lessonSixScore}/${myQuiz.length}</p>`
    : `<p class="summary-score"><strong>${percentage}%</strong> complete · ${count}/6 badges · ${totalXP(levels)} XP</p>
    ${snapshot ? '<p>These results are saved for your timed session. Practice can still earn badges on your adventure map.</p>' : ''}
    `) + `<ul class="result-list">${levels.map((level, i) => `<li><span>${level.complete ? '✓' : '○'} ${activities()[i].title}</span><span>${level.elapsed == null ? (level.complete ? 'Cleared' : 'In progress') : formatTime(level.elapsed)}${bests[i] == null ? '' : ' · Best ' + formatTime(bests[i]!)}</span></li>`).join('')}</ul>`;
  button('summaryClose').textContent = data.clock && !data.clock.finishedAt ? 'Back to challenge' : 'Continue practice';
  if (!dialog('summary').open) dialog('summary').showModal();
}
button('results').onclick = () => showSummary();
button('summaryClose').onclick = () => dialog('summary').close();
let wasFullscreen = !!document.fullscreenElement;
button('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { remind('Fullscreen is unavailable in this browser window. You can keep playing here.'); }
};
function remind(message: string) {
  get('returnNote').textContent = message;
  get('returnNote').hidden = false;
}
function returnReminder() {
  return data.clock?.finishedAt ? 'Welcome back! Your challenge results are saved. You can keep practicing.' :
    'Welcome back! Your work is saved and the countdown keeps going.';
}
document.addEventListener('fullscreenchange', () => {
  const entered = !!document.fullscreenElement;
  button('fullscreen').textContent = entered ? 'Exit fullscreen' : 'Fullscreen';
  if (wasFullscreen && !entered && inLab && !teaching) {
    saveCode();
    remind(data.clock ? 'You left fullscreen. ' + returnReminder() : 'You left fullscreen. Your work is saved.');
  }
  wasFullscreen = entered;
});
document.addEventListener('visibilitychange', () => {
  if (!inLab || teaching || !data.clock) return;
  if (document.hidden) { data.away = true; saveCode(); }
  else if (data.away) {
    data.away = false;
    updateClock();
    remind(returnReminder());
    persist();
  }
});

function selectProfile(next: Profile, selected?: Lesson) {
  if (inLab) saveCode();
  inLab = false;
  clearTimeout(saveTimer);
  profile = next;
  saves = { 5: loadLesson(next.id, 5), 6: loadLesson(next.id, 6) };
  lesson = selected ?? (read<number>(profileSelectionKey(next.id), 5) === 6 ? 6 : 5);
  data = saves[lesson];
  write(activeKey, next.id);
  write(profileSelectionKey(next.id), lesson);
  welcome();
}
function createProfile(nickname: string, selected?: Lesson) {
  const next = { id: crypto.randomUUID(), nickname };
  profiles = [...read(profilesKey, profiles), next];
  write(profilesKey, profiles);
  selectProfile(next, selected);
}
button('switchStudent').onclick = () => {
  profiles = read(profilesKey, profiles);
  const list = get('studentList');
  list.replaceChildren(...profiles.map(item => {
    const resume = document.createElement('button');
    resume.type = 'button';
    resume.textContent = `Resume ${item.nickname}${item.id === profile?.id ? ' (current)' : ''}`;
    resume.onclick = () => { selectProfile(item); dialog('studentPanel').close(); };
    return resume;
  }));
  input('newNickname').value = '';
  input('newNickname').setCustomValidity('');
  dialog('studentPanel').showModal();
};
button('studentClose').onclick = () => dialog('studentPanel').close();
input('newNickname').oninput = () => input('newNickname').setCustomValidity('');
get<HTMLFormElement>('studentForm').onsubmit = event => {
  event.preventDefault();
  const field = input('newNickname');
  const nickname = field.value.trim();
  if (!nickname || profiles.some(item => item.nickname.toLowerCase() === nickname.toLowerCase())) {
    field.setCustomValidity(nickname ? 'This nickname already has a profile. Choose it above or use a different nickname.' : 'Enter a nickname.');
    field.reportValidity();
    return;
  }
  createProfile(nickname);
  dialog('studentPanel').close();
};

const progressColumns = ['Student nickname', 'Lesson', 'Selected lesson', 'Experiments completed', 'Quiz score', 'Completion percentage'];
function progressRows() {
  return read(profilesKey, profiles).flatMap(student => lessons.map(number => {
    const save = student.id === profile?.id ? saves[number] : loadLesson(student.id, number);
    const guides = number === 5 ? experiments : myExperiments;
    const quiz = number === 5 ? championQuiz : myQuiz;
    const completed = guides.reduce((count, items, index) => {
      const level = save.missions[index];
      return count + (level.complete ? items.length : Math.min(items.length, level.experimentIndex ?? 0));
    }, 0);
    const total = guides.reduce((count, items) => count + items.length, 0);
    const final = save.missions[5];
    const passed = final.quizPassed?.length ?? (final.complete ? quiz.length : 0);
    const lastLesson = student.id === profile?.id ? lesson : read(profileSelectionKey(student.id), 5);
    return [student.nickname, `Lesson ${number} — ${lessonTitles[number]}`, lastLesson === number ? 'Yes' : '',
      `${completed}/${total}`, `${passed}/${quiz.length}`, `${lessonProgress(save, number)}%`];
  }));
}
function downloadResults() {
  const csv = [progressColumns, ...progressRows()].map(row => row.map((value, index) => {
    // Keep student-entered nicknames literal when opened in a spreadsheet.
    const cell = index === 0 && /^[\s]*[=+@-]/.test(value) ? "'" + value : value;
    return '"' + cell.replaceAll('"', '""') + '"';
  }).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv, '\r\n'], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'robot-academy-results.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
button('exportResults').onclick = downloadResults;
function openTeacher() {
  const rows = progressRows();
  get('teacherProgress').innerHTML = rows.length ? `<table><thead><tr>${progressColumns.map(title => `<th scope="col">${title}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${row.map(cell => `<td>${escape(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '<p>No student profiles yet.</p>';
  button('resetSession').disabled = !profile;
  input('teacherDuration').value = String(settings.minutes);
  input('teacherSound').checked = settings.sound;
  get('teacherLevels').innerHTML = activities().map((m, i) => `<button type="button" data-preview="${i}">${m.title}</button>`).join('');
  get('referenceContent').hidden = true;
  get('referenceContent').textContent = '';
  button('teacherReference').textContent = 'View quiz answer key';
  get('teacherLevels').querySelectorAll<HTMLButtonElement>('button').forEach(b => b.onclick = () => {
    dialog('teacherPanel').close();
    teaching = true;
    preview = defaultSave();
    openLab(Number(b.dataset.preview));
  });
  button('teacherReference').onclick = () => {
    const panel = get('referenceContent');
    panel.hidden = !panel.hidden;
    panel.innerHTML = panel.hidden ? '' : quizKey(championship());
  };
  dialog('teacherPanel').showModal();
}
button('teacher').onclick = openTeacher;
button('teacherClose').onclick = () => dialog('teacherPanel').close();
button('saveSettings').onclick = () => {
  const field = input('teacherDuration');
  if (!field.reportValidity()) return;
  settings = { minutes: field.valueAsNumber, sound: input('teacherSound').checked };
  try { localStorage.setItem(settingsKey, JSON.stringify(settings)); } catch { saved = false; }

  dialog('teacherPanel').close();
};
function resetSession() {
  if (!profile || !confirm(`Clear ${profile.nickname}'s saved programs, progress, quizzes, and timers for both lessons?`)) return;
  for (const number of lessons) {
    const clean = defaultSave();
    if (write(profileLessonKey(profile.id, number), clean)) saves[number] = clean;
  }
  data = saves[lesson];
  current = 0;
  dialog('teacherPanel').close();
  welcome();
}
button('resetSession').onclick = resetSession;

const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const experimentIndex = () => record().experimentIndex ?? 0;
const activityExperiments = () => lesson === 5 ? experiments[current] ?? [] : myExperiments[current] ?? [];
const activeExperiment = () => activityExperiments()[experimentIndex()];
const activityQuiz = () => current === 5 ? championship() : lesson === 5 ? comprehension[current] ?? [] : [];
function currentObservation() {
  return ((record().observations ??= [])[experimentIndex()] ??= {});
}
function quizKey(questions: LessonQuestion[]) {
  return '<ol>' + questions.map(q => `<li><p>${instructionText(q.question)}</p>${quizModelAnswer(q)}</li>`).join('') + '</ol>';
}
function modelAnswer(text: string, reasoning?: string) {
  return `<div class="model-answer"><strong class="model-answer-label">Answer</strong><p>${instructionText(text)}</p>
    ${reasoning ? `<p>${instructionText(reasoning)}</p>` : ''}</div>`;
}
function quizModelAnswer(question: LessonQuestion) {
  return modelAnswer(question.options[0], question.explanation);
}
function teacherExperimentPicker() {
  const experiments = activityExperiments();
  if (!experiments.length) return '';
  const option = (title: string, index: number) =>
    `<option value="${index}" ${index === experimentIndex() ? 'selected' : ''}>${escape(title)}</option>`;
  return `<label for="experimentPreview">Preview</label>
    <select id="experimentPreview">${experiments.map((item, index) => option(item.title, index)).join('')}
    ${activityQuiz().length ? option('Activity quiz', experiments.length) : ''}</select>`;
}
function bindTeacherExperimentPicker() {
  const picker = document.querySelector<HTMLSelectElement>('#experimentPreview');
  if (picker) picker.onchange = () => {
    openTeacherExperiment(Number(picker.value));
    document.getElementById('experimentPreview')?.focus();
  };
}
function renderMission() {
  const activity = activeExperiment();
  if (activity) renderExperiment(activity);
  else renderQuiz(activityQuiz());
  navigation();
}
function instructionText(value: string) {
  return value.split(/(\*\*[^*]+\*\*|\[\[[^\]]+\]\])/).map(part => {
    if (part.startsWith('**')) return '<strong class="block-name">' + escape(part.slice(2, -2)) + '</strong>';
    if (part.startsWith('[[')) return '<span class="block-category">' + escape(part.slice(2, -2)) + '</span>';
    return escape(part).replace(/(?<![\p{L}\d])[+−-]?\d+(?:\.\d+)?(?:%|°|\s(?:cm|rotations?|seconds?))?(?![\p{L}\d])/gu, '<strong class="task-value">$&</strong>');
  }).join('');
}
function renderExperiment(activity: Experiment | MyExperiment) {
  const index = experimentIndex();
  const level = record();
  const result = currentObservation();
  const legacy = 'steps' in activity;
  const inspect = legacy && current === 0 && index === 0;
  const build = buildTasks(activity);
  const entries = legacy ? [] : activity.entry.slice(1);
  const steps = [
    { stage: 'Predict', text: activity.predict },
    ...(inspect ? [{ stage: 'Inspect', text: 'Select the **hub**, either **motor**, either **drive wheel**, and the **yaw sensor marker**. Read what each part does. Use **Inspect** for a close-up or choose parts from the **Robot component** menu.' }] : []),
    ...build.map((task, i) => ({ ...task, stage: 'Build', reuse: i === 0 })),
    ...(!legacy && activity.debug ? [{ stage: 'Debug', text: 'Try the fault, then make the repair.', actions: activity.debug }] : []),
    { stage: 'Run', text: teaching ? 'What will the robot do when you run this program?' : activity.observe,
      actions: ['Select **Run (▶)** and wait for the robot to stop.', ...entries.map((side, i) =>
        'Select **' + (side === 'left' ? 'Left hub button (◀)' : 'Right hub button (▶)') + '** once. Wait for **Finished**.' +
        (entries[i + 1] === side ? ' Record the **Distance** reading now.' : ''))] },
    ...(teaching ? [{ stage: 'Observe', text: activity.observe }] : []),
    { stage: 'Answer', text: activity.question },
  ];
  if (level.guideVersion !== 2) {
    const old = level.guideStep ?? 0;
    const prefix = inspect ? 2 : 1;
    const priorBuild = previousBuildLength(activity, index);
    const priorDebug = legacy ? 0 : (activity.debug?.length ?? 0);
    const oldRun = prefix + priorBuild + priorDebug;
    const newRun = prefix + build.length + Number(priorDebug > 0);
    if (old < prefix) level.guideStep = old;
    else if (old < prefix + priorBuild) level.guideStep = prefix + Math.min(build.length - 1, Math.floor((old - prefix) * build.length / priorBuild));
    else if (old < oldRun) level.guideStep = newRun - 1;
    else level.guideStep = newRun + Number(old >= oldRun + entries.length + 2);
    level.guideVersion = 2;
    if (!teaching) persist();
  }
  const stepNumber = Math.min(level.guideStep ?? 0, steps.length - 1);
  const step = steps[stepNumber];
  const showExample = !teaching && legacy && step.stage === 'Build';
  const field = step.stage === 'Predict' ? 'prediction' : step.stage === 'Answer' ? 'answer' : undefined;
  const answers = teaching ? (legacy ? lessonFiveAnswers : lessonSixAnswers)[current][index] : undefined;
  const solution = answers && ({
    Predict: answers.prediction, Run: (legacy ? lessonFiveRunBehaviors : lessonSixRunBehaviors)[current][index],
    Observe: answers.observation, Answer: answers.reflection,
    Debug: answers.observation,
    Inspect: 'The **hub** runs the program. The **motor** turns its drive wheel. The **drive wheel** pushes against the mat to move or turn the robot. The **yaw sensor** measures how far the robot has turned from its reference heading.',
  } as Record<string, string>)[step.stage];
  get('missionText').innerHTML = `
    ${teaching ? teacherExperimentPicker() : ''}
    <h2>${escape(activity.title)}</h2>
    <div class="step-card">
      <p class="step-progress" tabindex="-1">Step ${stepNumber + 1} of ${steps.length} · ${step.stage}</p>
      <p>${instructionText(step.text)}</p>
      ${solution ? modelAnswer(solution) : ''}
      ${!teaching && 'reuse' in step && step.reuse ? '<p>Reuse blocks that match. Remove any extra blocks before Run.</p>' : ''}
      ${step.actions ? `<ol class="task-actions">${step.actions.map(action => `<li>${instructionText(action)}</li>`).join('')}</ol>` : ''}
      ${field && !teaching ? `<textarea id="studentResponse" aria-label="${step.stage}" rows="2" maxlength="400"></textarea>` : ''}
      <div class="step-actions"><button id="previousStep" type="button" ${stepNumber === 0 ? 'disabled' : ''}>Previous</button>
      <button id="nextStep" class="primary" type="button">${stepNumber < steps.length - 1 ? 'Next' : index + 1 < activityExperiments().length ? 'Next experiment' : 'Finish experiments'}</button></div>
    </div>
    ${showExample ? '<button id="showExample" type="button">Show me how</button>' : ''}
    ${teaching ? '' : '<p id="experimentReady" aria-live="polite"></p>'}`;
  function go(n: number) {
    level.guideStep = n;
    if (!teaching) persist();
    renderExperiment(activity);
    get('missionText').querySelector<HTMLElement>('.step-progress')?.focus();
  }
  button('previousStep').onclick = () => go(stepNumber - 1);
  button('nextStep').onclick = () => {
    if (stepNumber < steps.length - 1) { go(stepNumber + 1); return; }
    if (teaching) { openTeacherExperiment(index + 1); return; }
    level.experimentIndex = index + 1;
    level.guideStep = 0;
    delete level.runNote;
    if (!teaching) persist();
    if (activeExperiment() || activityQuiz().length) {
      renderMission();
      report(activeExperiment() ? 'Make your next prediction.' : 'Answer the questions about your experiments.');
    } else finishLesson();
  };
  if (showExample) button('showExample').onclick = () => loadExample(activity);
  if (field && !teaching) {
    const response = get<HTMLTextAreaElement>('studentResponse');
    response.value = result[field] ?? '';
    response.oninput = () => { result[field] = response.value; if (!teaching) persist(); updateExperimentReady(); };
  }
  if (teaching) bindTeacherExperimentPicker();
  updateExperimentReady();
}
function referenceCode(activity?: Experiment | MyExperiment) {
  if (activity && 'code' in activity) return activity.code;
  if (lesson === 6) return myBlocksReference;
  const lastExperiment = current < 5 ? experiments[current].at(-1) : undefined;
  return exampleProgram(Math.min(current, 4), activity?.steps ?? lastExperiment?.steps);
}
function openTeacherExperiment(index: number) {
  const level = record();
  level.experimentIndex = index;
  level.guideStep = 0;
  level.quizStep = 0;
  delete level.runNote;
  if (!activeExperiment() && !activityQuiz().length) { finishLesson(); return; }
  controller = undefined;
  sim.reset();
  clearTrails();
  updateHubButtons();
  level.code = referenceCode(activeExperiment());
  loadCode();
  syncSimulatorControls();
  report('');
  renderMission();
}
function loadExample(activity?: Experiment | MyExperiment) {
  const hasWork = workspace.getAllBlocks(false).some(block => block.type !== 'lab_start');
  if (hasWork && !confirm('Replace the blocks in this workspace with the example?')) return;
  if (lesson === 5 && current === 2 && sim.travel > 0.14) {
    arena?.clear(true);
    get('previousTrail').hidden = false;
  } else clearTrails();
  controller = undefined;
  sim.reset();
  updateHubButtons();
  record().code = referenceCode(activity);
  loadCode();
  if (!teaching) persist();
  report('Example loaded. Press Run Robot to test it.');
  updateExperimentReady();
}
function updateExperimentReady() {
  const note = document.getElementById('experimentReady');
  if (!note || teaching) return;
  const next = button('nextStep');
  if (!next) return;
  const stage = get('missionText').querySelector('.step-progress')?.textContent;
  if (stage?.endsWith('Predict')) {
    next.disabled = !currentObservation().prediction?.trim();
    return;
  }
  if (next.textContent === 'Next') return;
  const result = currentObservation();
  const missingParts = lesson === 5 && current === 0 && experimentIndex() === 0 && record().inspected.length < 4;
  next.disabled = missingParts || !result.prediction?.trim() || !result.result || !result.answer?.trim();
  note.textContent = missingParts ? 'Complete the Inspect step before continuing.' :
    !result.prediction?.trim() ? 'Write your prediction on the Predict step.' :
    !result.result ? 'The run has not matched this experiment. Check your blocks and run it again.' :
    !result.answer?.trim() ? 'Write your answer using what you saw.' : '';
}
function finishLesson() {
  if (teaching) {
    if (current < missions.length - 1) switchMission(current + 1);
    else { welcome(); openTeacher(); }
    return;
  }
  if (record().complete && current < 5) switchMission(current + 1);
  else if (record().complete) showSummary();
  else completeLevel();
}
function renderQuiz(questions: LessonQuestion[]) {
  const level = record();
  if (!questions.length) {
    get('missionText').innerHTML = '<p>All experiments are recorded.</p><button id="finishLesson" class="primary" type="button">Finish activity</button>';
    button('finishLesson').onclick = finishLesson;
    return;
  }
  if (teaching) {
    const index = Math.min(level.quizStep ?? 0, questions.length - 1);
    const question = questions[index];
    get('missionText').innerHTML = `
      ${teacherExperimentPicker()}
      <p class="step-progress">Question ${index + 1} of ${questions.length}</p>
      <p class="quiz-question">${instructionText(question.question)}</p>
      ${quizModelAnswer(question)}
      <div class="step-actions"><button id="quizBack" type="button" ${index === 0 ? 'disabled' : ''}>Previous</button>
      <button id="quizNext" class="primary" type="button">${index + 1 < questions.length ? 'Next' : current < missions.length - 1 ? 'Next activity' : 'Done'}</button></div>`;
    function go(next: number) {
      level.quizStep = next;
      renderQuiz(questions);
      button('quizNext').focus();
    }
    button('quizBack').onclick = () => go(index - 1);
    button('quizNext').onclick = () => index + 1 < questions.length ? go(index + 1) : finishLesson();
    bindTeacherExperimentPicker();
    return;
  }
  if (level.questionOrder?.length !== questions.length) {
    level.questionAnswers = {};
    level.quizPassed = [];
    level.questionOrder = questions.map(({ options }) => {
      const order = options.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      return order;
    });
    if (!teaching) persist();
  }
  const i = Math.min(level.quizStep ?? 0, questions.length - 1);
  const q = questions[i];
  const showReference = current === 5 && level.complete;
  const answers = level.questionAnswers ??= {};
  const passed = level.quizPassed ??= level.complete ? questions.map((_, j) => j) : [];
  get('missionText').innerHTML = `
    <p class="step-progress">Question ${i + 1} of ${questions.length}</p>
    <form id="quizForm"><fieldset><legend>${instructionText(q.question)}</legend>
    ${level.questionOrder![i].map(j => `<label><input type="radio" name="answer" value="${j}" ${answers[i] === j ? 'checked' : ''} required> ${instructionText(q.options[j])}</label>`).join('')}
    </fieldset><p id="quizResult" class="quiz-note" role="status">${passed.includes(i) ?
      (level.complete ? '✓ Correct. ' + instructionText(q.explanation) : '✓ Correct') : ''}</p>
    <button type="submit" class="primary">Check answer</button></form>
    <div class="step-actions"><button id="quizBack" type="button" ${i === 0 ? 'disabled' : ''}>Previous</button>
    <button id="quizNext" type="button">${i < questions.length - 1 ? 'Next' : 'Finish quiz'}</button></div>
     ${showReference ? '<button id="showExample" type="button">Show reference program</button>' : ''}`;
  if (showReference) button('showExample').onclick = () => loadExample();
  const form = get<HTMLFormElement>('quizForm');
  form.onchange = event => {
    answers[i] = Number((event.target as HTMLInputElement).value);
    if (passed.includes(i) && answers[i] !== 0 && !level.complete) passed.splice(passed.indexOf(i), 1);
    navigation();
    get('quizResult').textContent = passed.includes(i) ? '✓ Correct' : '';
    if (!teaching) persist();
  };
  form.onsubmit = event => {
    event.preventDefault();
    level.attempts++;
    const correct = answers[i] === 0;
    if (correct && !passed.includes(i)) passed.push(i);
    get('quizResult').dataset.correct = String(correct);
    get('quizResult').textContent = !teaching && !level.complete ? (correct ? '✓ Correct' : 'Try again.') :
      correct ? '✓ Correct. ' + q.explanation : 'Try again. ' + q.explanation;
    navigation();
    if (!teaching) persist();
  };
  function go(n: number) { level.quizStep = n; if (!teaching) persist(); renderQuiz(questions); }
  button('quizBack').onclick = () => go(i - 1);
  button('quizNext').onclick = () => {
    if (i < questions.length - 1) go(i + 1);
    else if (passed.length === questions.length || teaching) finishLesson();
    else {
      go(questions.findIndex((_, j) => !passed.includes(j)));
      get('quizResult').textContent = 'Check an answer for each question to finish.';
    }
  };
}

function playCelebration() {
  if (!settings.sound) return;
  try {
    const audio = new AudioContext();
    void audio.resume().then(() => {
      [523.25, 659.25, 783.99].forEach((hz, i) => {
        const note = audio.createOscillator(), volume = audio.createGain(), start = audio.currentTime + i * 0.1;
        note.frequency.value = hz;
        volume.gain.setValueAtTime(0.08, start);
        volume.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
        note.connect(volume).connect(audio.destination);
        note.start(start);
        note.stop(start + 0.25);
      });
      setTimeout(() => { void audio.close(); }, 650);
    }).catch(() => { void audio.close(); });
  } catch { /* Sound is optional. */ }
}
function completeLevel() {
  const level = record();
  updateClock();
  report('You earned the ' + badges[current] + ' badge.', 'success');
  if (level.complete) return;
  level.complete = true;
  level.elapsed = Math.max(0, Date.now() - (level.started || Date.now()));
  level.best = Math.min(level.best ?? Infinity, level.elapsed);
  if (!teaching) persist();
  navigation();
  if (lesson === 6) {
    playCelebration();
    if (teaching) return;
    if (current < 5) switchMission(current + 1);
    else { renderQuiz(championship()); showSummary(); }
    return;
  }
  get('earnedIcon').textContent = levelIcons[current];
  get('earnedBadge').textContent = badges[current];
  get('earnedDetails').textContent = `+100 XP · Level time ${formatTime(level.elapsed)} · Personal best ${formatTime(level.best)}`;
  button('celebrateNext').textContent = current === 5 ? 'View results' : 'Next activity';
  dialog('celebration').querySelector('.confetti')!.innerHTML = Array.from({ length: 24 }, (_, i) =>
    `<i style="--x:${(i * 43) % 100}%;--d:${(i % 7) * 70}ms;--c:${['#ffb740','#42cbba','#a485ff','#ff68a2'][i % 4]}"></i>`).join('');
  dialog('celebration').showModal();
  playCelebration();
}
button('keepPractice').onclick = () => dialog('celebration').close();
button('celebrateNext').onclick = () => {
  dialog('celebration').close();
  if (current < 5) switchMission(current + 1);
  else showSummary();
};
const referenceRuns = new WeakMap<MyExperiment, ReturnType<Simulator['sample']>>();
function matchesReference(activity: MyExperiment) {
  if (eventSequence.length !== activity.entry.length) return false;
  if (activity.title === 'Define Forward' && !controller?.unused.some(name => name.toLowerCase() === 'forward')) return false;
  if ((activity.title === 'Set up the base' || activity.code === myBlocksReference) &&
      !['ports', 'speed', 'calibrate'].every(kind => sim.history.some(({ command }) => command.kind === kind))) return false;
  let expected = referenceRuns.get(activity);
  if (!expected) {
    const source = new Blockly.Workspace();
    try {
      Blockly.serialization.workspaces.load(activity.code, source);
      const program = compileMyBlocks(source);
      const reference = new Simulator();
      for (const entry of activity.entry) {
        reference.executeStream(program.run(entry));
        for (let tick = 0; tick < 15000 && reference.state === 'running'; tick++) reference.tick(1 / 60);
        if (reference.state !== 'done') return false;
      }
      expected = reference.sample();
      referenceRuns.set(activity, expected);
    } finally {
      source.dispose();
    }
  }
  const actual = sim.sample();
  return Math.hypot(actual.x - expected.x, actual.z - expected.z) < 1.5 &&
    Math.abs(actual.travel - expected.travel) < 1.5 && Math.abs(actual.angle - expected.angle) < 0.08 &&
    Math.abs(actual.left - expected.left) < 0.15 && Math.abs(actual.right - expected.right) < 0.15 &&
    sim.ports === 'A+E' && sim.speed === 50 && Math.abs(sim.circumference - 27.63) < 0.05;
}
function updateHubButtons() {
  const ready = !!controller && sim.state === 'done';
  button('hubLeft').disabled = !ready || !controller?.hasButton('left');
  button('hubRight').disabled = !ready || !controller?.hasButton('right');
}
function runButton(side: 'left' | 'right') {
  if (!controller?.hasButton(side) || sim.state !== 'done') return;
  eventSequence.push(side);
  sim.executeStream(controller.run(side));
  priorState = 'running';
  updateHubButtons();
  report('Running the ' + side + ' button stack.', 'running');
}
button('hubLeft').onclick = () => runButton('left');
button('hubRight').onclick = () => runButton('right');
function finishRun(stopped = false) {
  updateHubButtons();
  updateClock();
  const moved = Math.abs(sim.wheelLeft) + Math.abs(sim.wheelRight) > 0.0001;
  const observation = moved
    ? `The robot traveled ${sim.travel.toFixed(1)} cm and finished at yaw ${sim.yaw.toFixed(1)}°. The wheels are stopped.`
    : 'The robot stayed at the start.';
  const settingsOnly = sim.history.length > 0 && sim.history.every(entry => ['ports', 'speed', 'calibrate'].includes(entry.command.kind));
  const setupNote = settingsOnly ? ` Current settings: ${sim.ports}, ${sim.speed}%, ${sim.circumference} cm per rotation.` : '';
  const offset = START.z - sim.pose.z;
  let positionNote = '';
  if (current === 1 && moved) {
    positionNote = Math.hypot(sim.pose.x - START.x, offset) < 0.05 ? 'Final position: back at the start.' :
      `Final position: ${Math.abs(offset).toFixed(1)} cm ${offset >= 0 ? 'ahead of' : 'behind'} the start line.`;
  }
  const activity = activeExperiment();
  const unused = controller?.unused;
  const hubNote = sim.state === 'done' && controller && (controller.hasButton('left') || controller.hasButton('right')) ? 'Connected hub buttons are ready.' : '';
  const message = [stopped ? 'You stopped the program.' : sim.message, observation + setupNote, positionNote,
    unused?.length ? `Defined but never called: ${unused.join(', ')}. Add a call from a start or button stack.` : '', hubNote,
    'Simulated run time: ' + sim.time.toFixed(2) + ' s.'].filter(Boolean).join(' ');
  if (activity) {
    record().runNote = message;
    const result = currentObservation();
    const matches = 'check' in activity ? activity.check(sim) : sim.state === 'done' &&
      activity.entry.every((entry, i) => eventSequence[i] === entry) && matchesReference(activity);
    if (!stopped && matches) result.result = message;
    if (lesson === 6 && !teaching) {
      persist();
      updateExperimentReady();
      report(sim.message || 'Check the blocks and run the program again.', sim.state === 'error' ? 'retry' : '');
      return;
    }
    const guidance = result.result ? '' : 'check' in activity ? ' Try this goal: ' + activity.goal :
      ' Use the Build and Run steps to check the program.';
    if (!teaching) persist();
    updateExperimentReady();
    report(message + guidance, stopped ? 'stopped' : sim.state === 'error' && !result.result ? 'retry' : 'observed');
    return;
  }
  report(message, stopped ? 'stopped' : sim.state === 'error' ? 'retry' : 'observed');
}
function startRun(step: boolean) {
  const keepPrevious = lesson === 5 && current === 2;
  if (keepPrevious && arena && sim.travel > 0.14) get('previousTrail').hidden = false;
  sim.reset();
  controller = undefined;
  eventSequence = ['start'];
  updateHubButtons();
  arena?.clear(keepPrevious);
  record().attempts++;
  saveCode();
  try {
    if (lesson === 6) {
      controller = compileMyBlocks(workspace);
      sim.executeStream(controller.run('start'));
    } else sim.start(compile(workspace, { runUntilUnfinishedBlock: true }));
    priorState = 'running';
    if (step) sim.step();
    report('Watch the highlighted block and the arena.', 'running');
    updateExperimentReady();
  } catch (error) {
    report(error instanceof Error ? error.message : 'Check your block connections.', 'retry');
  }
}

button('run').onclick = () => startRun(false);
button('step').onclick = () => {
  if (sim.state === 'paused' || sim.state === 'running') sim.step();
  else startRun(true);
};
button('pause').onclick = () => {
  sim.pause();
  if (sim.state === 'paused') report('Resume or step through the program.', 'paused');
  if (sim.state === 'running') report('Watch the highlighted block.', 'running');
};
button('stop').onclick = () => {
  controller = undefined;
  sim.stop();
  finishRun(true);
};
button('resetRobot').onclick = () => {
  controller = undefined;
  sim.reset();
  updateHubButtons();
  clearTrails();
  report('Robot returned to the start.');
  updateExperimentReady();
};
button('resetMission').onclick = () => {
  if (!confirm('Reset this level’s program and progress? Your personal best stays saved.')) return;
  const best = record().best;
  session().missions[current] = { ...fresh(), best };
  openLab(current);
};
button('clearProgram').onclick = () => {
  if (!confirm('Clear the blocks in this activity? Your progress and answers will stay saved.')) return;
  delete record().code;
  loadCode();
  if (!teaching) persist();
};

let previous = performance.now(), accumulator = 0, active: string | undefined;
let lastDisplay = 0, priorState = sim.state;
const status = { idle: 'Ready', running: 'Running', paused: 'Paused', stopped: 'Stopped', done: 'Finished', error: 'Check run' };
function syncSimulatorControls() {
  get('yaw').textContent = sim.yaw.toFixed(1) + '°';
  get('distance').textContent = sim.travel.toFixed(1) + ' cm';
  get('runTime').textContent = sim.time.toFixed(2) + ' s';
  const percent = (rate: number) => Math.round(rate / (2 * sim.circumference) * 100);
  get('speed').textContent = percent(sim.left) + ' / ' + percent(sim.right) + '%';
  get('simState').textContent = status[sim.state];
  get('simState').dataset.state = sim.state;
  const canPause = sim.state === 'paused' || sim.state === 'running';
  button('pause').disabled = !canPause;
  setControl('pause', sim.state === 'paused');
  button('stop').disabled = !canPause && !(controller && sim.state === 'done');
  button('run').disabled = canPause;
}
function frame(now: number) {
  const step = 1 / 60;
  if (inLab && sim.state === 'running') {
    accumulator += Math.min((now - previous) / 1000, 0.15);
    while (accumulator >= step && sim.state === 'running') { sim.tick(step); accumulator -= step; }
  } else accumulator = 0;
  previous = now;
  if (inLab) {
    if (active !== sim.active?.id) {
      active = sim.active?.id;
      workspace.highlightBlock(active && workspace.getBlockById(active) ? active : null);
    }
    if (now - lastDisplay > 80 || sim.state !== priorState) {
      lastDisplay = now;
      syncSimulatorControls();
      if (sim.state !== priorState && (sim.state === 'done' || sim.state === 'error')) finishRun();
      priorState = sim.state;
    }
    arena?.draw(sim);
  }
  requestAnimationFrame(frame);
}
setInterval(updateClock, 300);
welcome();
setupOffline(get('offlineStatus'), button('appUpdate'));
requestAnimationFrame(frame);
