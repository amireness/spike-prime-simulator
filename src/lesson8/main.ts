import * as Blockly from 'blockly';
import { createWorkspace, lessonToolbox, compileMyBlocks } from '../blocks';
import '../lesson7/tool-blocks';
import { createArena } from '../arena';
import { RescueRun, type summarize } from './mission';
import { draw } from './field';
import { guide, rules, steps, starter } from './content';
import { request, SharedWorkspace, type Room } from './classroom';
import './style.css';

const params = new URLSearchParams(location.search);
const teacher = params.get('mode') !== 'join';
const code = params.get('code');
const storage = teacher ? sessionStorage : localStorage;
const key = teacher ? 'academy-teacher' : 'mission-seat-' + code;
let token = storage.getItem(key) || '';
const main = document.querySelector('main')!;
const el = (id: string) => document.getElementById(id)!;
const button = (id: string) => el(id) as HTMLButtonElement;
const report = (e: Error) => {
  el('notice').textContent = e.message;
};
const post = (path: string, data: object) => request(token, 'rooms/' + code + '/' + path, data);
const link = (mode: string, id: string) =>
  new URL('?mode=' + mode + '&code=' + encodeURIComponent(id), location.href).href;
type State = Room<ReturnType<typeof summarize>>;
let room: State, shared: SharedWorkspace, workspace: Blockly.WorkspaceSvg;
let step = -1,
  teacherStep = -1,
  sequence = 0,
  playing = false;
let run = new RescueRun();
let arena: ReturnType<typeof createArena> | undefined;

/** Route action failures to the visible status line, including clipboard failures. */
function on(id: string, action: () => unknown) {
  el(id).onclick = () => {
    el('notice').textContent = '';
    Promise.resolve().then(action).catch(report);
  };
}

/** Claim a seat with one tap and save its token for the existing reconnect flow. */
function showNamePicker() {
  const names = ['Addison', 'Tyler', 'Leo', 'Aiden'];
  main.innerHTML = `<section class="name-picker"><h1>Tap your name to join</h1>
    ${names.map((name) => `<button class="primary" type="button">${name}</button>`).join('')}
  </section>`;
  const buttons = main.querySelectorAll('button');
  for (const choice of buttons) {
    choice.onclick = async () => {
      // A second tap during the request would create another seat.
      buttons.forEach((item) => (item.disabled = true));
      el('notice').textContent = '';
      try {
        const { token } = await request<{ token: string }>('', 'rooms/' + code + '/join', {
          name: choice.textContent,
        });
        storage.setItem(key, token);
        location.reload();
      } catch (error) {
        buttons.forEach((item) => (item.disabled = false));
        report(error as Error);
      }
    };
  }
}

/** Resume the saved room session before showing either sign-in screen. */
async function enter() {
  if (!teacher && !code) throw Error('Open the full student link from your teacher.');
  if (!token) {
    if (!teacher) return showNamePicker();
    main.innerHTML = `<form><h1>Teacher sign in</h1>
      <label>Classroom password <input required id="entry" type="password" maxlength="256"></label>
      <button class="primary">Sign in</button></form>`;
    main.querySelector('form')!.onsubmit = (event) => {
      event.preventDefault();
      const value = (el('entry') as HTMLInputElement).value;
      request<{ token: string }>('', 'login', { password: value })
        .then((reply) => {
          storage.setItem(key, reply.token);
          location.reload();
        })
        .catch(report);
    };
    return;
  }
  if (!code) {
    const { rooms } = await request<{ rooms: { code: string }[] }>(token, 'rooms?lesson=8');
    main.innerHTML =
      '<section><h1>Mission Ready · 40 min</h1><button class="primary" id="create">Create student link</button></section>';
    on('create', async () => {
      const reply = await request<{ code: string }>(token, 'rooms', {
        lesson: 8,
        name: 'Mission Ready',
      });
      location.href = link('teacher', reply.code);
    });
    for (const item of rooms) {
      const a = document.createElement('a');
      a.href = link('teacher', item.code);
      a.textContent = 'Reopen room ' + item.code;
      main.append(a);
    }
    return;
  }
  room = await request<State>(token, 'rooms/' + code);
  if (room.lesson !== 8) throw Error('Use a Mission Ready room link.');
  mount();
  sync(room);
  setTimeout(poll, 600);
}

/** Keep one Blockly instance across both coding steps and independent writing. */
function mount() {
  main.innerHTML = `<section class="bar">${
    teacher
      ? `<button id="copy">Copy student link</button><input readonly aria-label="Student link" id="url">
    <button id="guide">Teaching guide</button><button id="review">Private responses</button>
    <label>Driver <select id="driver"></select></label>`
      : ''
  }
    <strong id="who"></strong><span id="people"></span></section>
    <dialog><button id="close">Close</button><article></article></dialog>
    <section class="bar"><button id="back">← Back</button><h2 id="title"></h2><button id="next">Next →</button></section>
    <div class="grid"><section><h2 id="prompt"></h2><div id="help"></div>
    <p id="paper" hidden>Give everyone time to answer privately, on paper or aloud. Then click Next.</p>
    <div id="writing"><textarea maxlength="1200" rows="6" aria-labelledby="prompt"></textarea>
    <p id="check"></p><button class="primary" id="send">Send privately</button> <span id="sent" role="status"></span></div>
    <div id="lab"><div class="bar"><button class="primary" id="run"></button><button id="reset">Restore starter</button>
    <span id="access"></span></div><div id="blocks"></div></div>
    <details id="hint"><summary>Show a hint</summary><p id="clue"></p></details>
    </section><section><b>Advanced Driving Base · Rescue field</b>
    <div id="field"></div><b>Simulator checks</b><div id="goals"></div>
    <p id="feedback" role="status"></p><strong id="times"></strong><p>${rules}</p>
    <details id="inspect"><summary>Inspect the 3D base and tools</summary><p>Equipment preview only. Follow the rescue on the map above.</p><div id="model"></div></details></section></div>`;
  workspace = createWorkspace(el('blocks'));
  const toolbox = lessonToolbox(true);
  workspace.updateToolbox({
    ...toolbox,
    contents: [
      ...toolbox.contents,
      {
        kind: 'category',
        name: 'Tools',
        colour: '#168d78',
        contents: ['lab_tool_speed', 'lab_tool_move', 'lab_beep'].map((type) => ({
          kind: 'block',
          type,
        })),
      },
    ],
  });
  new ResizeObserver(() => {
    if (el('blocks').offsetWidth) Blockly.svgResize(workspace);
  }).observe(el('blocks'));
  shared = new SharedWorkspace(
    workspace,
    (snapshot, revision) =>
      request(token, 'rooms/' + code + '/workspace', { workspace: snapshot, revision, activity: 0 }),
    report,
  );
  el('inspect').ontoggle = () => {
    if (!(el('inspect') as HTMLDetailsElement).open) return;
    try {
      arena ??= createArena(el('model'), () => {});
      arena.setUpgrade(true);
      const preview = new RescueRun().sim;
      const render = () => {
        if (!(el('inspect') as HTMLDetailsElement).open) return;
        arena?.draw(preview, false);
        requestAnimationFrame(render);
      };
      render();
    } catch {
      el('model').textContent = '3D unavailable. Use the overhead field.';
    }
  };
  on('back', () => navigate(step - 1));
  on('next', () => navigate(step + 1));
  on('run', async () => {
    button('run').disabled = true;
    shared.queue(Blockly.serialization.workspaces.save(workspace));
    await shared.flush();
    await post('play', { action: 'run', revision: shared.revision });
  });
  on('reset', () => Blockly.serialization.workspaces.load(starter(), workspace));
  const area = main.querySelector('textarea')!;
  area.oninput = () => {
    sessionStorage.setItem(draftKey(), area.value);
    el('sent').textContent = 'Draft';
  };
  on('send', async () => {
    const index = step,
      answer = area.value;
    await post('answer', { index, answer });
    if (index === step && area.value === answer) el('sent').textContent = 'Sent to teacher ✓';
  });
  if (!teacher) return;
  const url = el('url') as HTMLInputElement;
  url.value = link('join', code!);
  on('copy', async () => {
    url.select();
    await navigator.clipboard.writeText(url.value);
    el('notice').textContent = 'Student link copied.';
  });
  const dialog = main.querySelector('dialog')!,
    article = main.querySelector('article')!;
  on('close', () => dialog.close());
  on('guide', () => {
    article.innerHTML = guide;
    dialog.showModal();
    dialog.scrollTop = 0;
  });
  on('review', () => {
    article.innerHTML = '<h2>Private responses</h2><div id="responses"></div>';
    updateResponses();
    dialog.showModal();
    dialog.scrollTop = 0;
  });
  el('driver').onchange = async (event) => {
    const value = (event.target as HTMLSelectElement).value;
    try {
      await shared.flush();
      await post('control', { action: 'assign-programmer', value });
    } catch (e) {
      report(e as Error);
    }
  };
}

/** Refresh an open teacher review when submissions arrive between polls. */
function updateResponses() {
  const panel = el('responses');
  if (!panel) return;
  const text = room.roster
    .map(
      (p) =>
        p.label +
        '\n' +
        [0, 1, 4].map((i) => steps[i][0] + ' — ' + (p.answers?.[i] || 'Pending')).join('\n'),
    )
    .join('\n\n');
  if (panel.textContent !== text) panel.textContent = text;
}

/** Scope unsent drafts to this seat and question. */
function draftKey() {
  return 'rescue-' + code + '-' + room.self + '-' + step;
}

/** Students browse independently until the teacher moves the class forward. */
async function navigate(index: number) {
  if (teacher) await post('control', { action: 'step', value: index });
  show(index);
}

/** Change prompts without rebuilding the field or losing an in-progress run. */
function show(index: number) {
  step = index;
  const [title, time, prompt, help] = steps[index];
  const coding = index === 2 || index === 3;
  el('title').textContent = index + 1 + '/5 · ' + title + ' · ' + time + ' min';
  el('prompt').textContent = prompt;
  el('help').innerHTML = `<ol>${help.directions.map((line) => `<li>${line}</li>`).join('')}</ol>` +
    ('example' in help ? `<p>${help.example}</p>` : '');
  button('back').disabled = !index;
  button('next').disabled = index === 4;
  button('next').classList.toggle('primary', teacher && !coding);
  el('lab').hidden = !coding;
  el('writing').hidden = coding || teacher;
  el('paper').hidden = !teacher || coding;
  if (teacher)
    el('paper').textContent =
      index === 4
        ? 'Take individual answers on paper or aloud. Stop projecting before opening Private responses.'
        : 'Everyone answers privately, on paper or aloud. Then click Next.';
  el('hint').hidden = !help.hint;
  (el('hint') as HTMLDetailsElement).open = false;
  el('clue').textContent = help.hint;
  el('check').textContent = 'Only you and your teacher can read this.';
  const area = main.querySelector('textarea')!;
  area.placeholder = help.placeholder;
  area.value = sessionStorage.getItem(draftKey()) ?? room.answers?.[index] ?? '';
  el('sent').textContent = '';
  el('run').textContent = index === 3 ? '▶ Run again' : '▶ Run mission';
  if (coding) requestAnimationFrame(() => Blockly.svgResize(workspace));
}

/** Poll in sequence so a slow response cannot replace newer room state. */
async function poll() {
  try {
    sync(await request<State>(token, 'rooms/' + code));
  } catch (e) {
    report(e as Error);
  } finally {
    setTimeout(poll, 650);
  }
}

/** Apply public presence and controls. The server independently enforces ownership. */
function sync(state: State) {
  room = state;
  if (teacherStep !== room.step) {
    teacherStep = room.step;
    show(room.step);
  }
  shared.receive(room, starter());
  const driver = room.roster.find((p) => p.id === room.programmer)?.label ?? 'Teacher';
  el('people').textContent =
    'Room ' +
    code +
    ' · ' +
    room.roster
      .map((p) => p.label + (p.id === room.self ? ' (you)' : '') + (p.online ? '' : ' (offline)'))
      .join(', ');
  el('who').textContent = 'Driving · ' + driver;
  if (teacher) {
    updateResponses();
    const select = el('driver') as HTMLSelectElement;
    if (select.options.length !== room.roster.length + 1)
      select.replaceChildren(
        new Option('Teacher', ''),
        ...room.roster.map((p) => new Option(p.label, p.id)),
      );
    if (document.activeElement !== select) select.value = room.programmer;
  }
  el('blocks').inert = !room.canEdit;
  el('access').textContent = room.canEdit ? 'You drive' : 'Watch ' + driver + ' edit';
  if (room.playback && room.playback.num !== sequence) replay(room.playback);
  button('run').disabled = button('reset').disabled =
    !room.canEdit || playing || !!(room.playback && room.now < room.playback.until);
  if (!sequence) draw(run);
}

/** Replay the immutable run snapshot against server elapsed time, including after refresh. */
function replay(play: NonNullable<State['playback']>) {
  const source = new Blockly.Workspace();
  Blockly.serialization.workspaces.load(play.workspace, source);
  run = new RescueRun(compileMyBlocks(source).run('start'));
  sequence = play.num;
  playing = true;
  const start = performance.now() - (room.now - play.at);
  el('feedback').textContent = 'Rescue in progress…';
  el('times').textContent = '';
  const frame = () => {
    if (sequence !== play.num) {
      source.dispose();
      return;
    }
    run.advance(Math.floor((performance.now() - start) * 0.06));
    draw(run);
    if (run.sim.state === 'running') {
      requestAnimationFrame(frame);
      return;
    }
    source.dispose();
    playing = false;
    const result = room.result!;
    const time = (n?: number) => (n === undefined ? '—' : n.toFixed(2) + ' s');
    el('feedback').textContent = result.feedback + (result.record ? ' ★ New class best!' : '');
    el('times').textContent =
      'Previous ' +
      time(result.previous) +
      ' · Latest ' +
      time(result.seconds) +
      ' · Class best ' +
      time(result.best);
  };
  frame();
}

enter().catch((e) => {
  if (/sign in|join this classroom/i.test(e.message) && token) {
    storage.removeItem(key);
    location.reload();
  } else report(e);
});
