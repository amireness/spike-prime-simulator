import type { Experiment } from './experiments';
import type { Block } from './guides';
import type { MyExperiment } from './my-blocks-lesson';

type Task = { text: string; actions?: string[] };
const blockName = (name: string) => '**' + name + '**';
const category = (name: string) => '[[' + name + ']]';
function chain(first?: Block) {
  const blocks: Block[] = [];
  for (let block = first; block; block = block.next?.block) blocks.push(block);
  return blocks;
}
function instruction(block: Block): string {
  const field = block.fields ?? {};
  const named = (name: string, group: string) => blockName(name) + ' from ' + category(group);
  switch (block.type) {
    case 'lab_ports': return named('Set movement motors', 'Movement') + '. Select ports **' + String(field.VALUE).replace('+', ' and ') + '**.';
    case 'lab_speed': return named('Set movement speed', 'Movement') + ' to ' + field.VALUE + '%.';
    case 'lab_calibrate': return named('Set 1 motor rotation', 'Movement') + ' to ' + field.VALUE + ' cm.';
    case 'lab_move': return named('Move', 'Movement') + '. Select **' + (field.DIR === '-1' ? 'backward' : 'forward') + '** and set the distance to ' + field.AMOUNT + (field.UNIT === 'rot' ? ' rotations.' : ' cm.');
    case 'lab_curve': return named('Move with steering', 'Movement') + '. Set steering to ' + field.STEER + ' and rotations to ' + field.AMOUNT + '.';
    case 'lab_wait': return named('Wait', 'Control') + ' for ' + field.VALUE + ' seconds.';
    case 'lab_zero': return named('Set yaw angle to 0', 'Sensors') + '.';
    case 'lab_drive': return named('Start moving with steering', 'Movement') + '. Set steering to ' + field.STEER + '.';
    case 'lab_until': {
      const test = block.inputs?.COND?.block;
      const symbol = test?.type === 'lab_gt' ? '>' : test?.type === 'lab_lt' ? '<' : '=';
      return named('Wait until', 'Control') + '. Snap **' + symbol + '** from [[Operators]] into it. Put **Yaw angle** from [[Sensors]] on the left and enter ' + test?.inputs?.RIGHT?.shadow?.fields?.VALUE + ' on the right.';
    }
    case 'lab_stop': return named('Stop moving', 'Movement') + '.';
    case 'lab_repeat': return named('Repeat', 'Control') + ' and set it to ' + field.VALUE + ' times. Inside it, add these calls from [[My Blocks]] in order: ' + chain(block.inputs?.DO?.block).map(call => blockName(String(call.fields?.NAME))).join(', ') + '.';
    case 'procedures_callnoreturn': return 'The ' + named(String(field.NAME), 'My Blocks') + ' call.';
    default: throw new Error('Missing classroom instruction for ' + block.type);
  }
}

function actionsFor(blocks: Block[]) {
  let group: string | undefined;
  return blocks.map(block => {
    const action = instruction(block);
    const nextGroup = action.match(/ from \[\[([^\]]+)\]\]/)?.[1];
    const text = nextGroup && nextGroup === group ? action.replace(' from [[' + group + ']]', '') : action;
    group = nextGroup;
    return text;
  });
}

export function buildTasks(experiment: Experiment | MyExperiment): Task[] {
  const lessonFive = 'steps' in experiment;
  const tasks: Task[] = [];
  const rename = !lessonFive && experiment.title === 'Use a clearer name';
  const definitions = lessonFive ? [] : experiment.code.blocks.blocks.filter(block => block.type === 'procedures_defnoreturn');
  if (rename) {
    tasks.push({ text: 'Rename a My Block with its call attached.', actions: [
      'If **Define Forward** is missing, use **Make a My Block** in [[My Blocks]] to create **Forward**.',
      'Keep one **Forward** call at the end of **When program starts**. Add it from [[My Blocks]] if it is missing.',
      'Change the name on **Define Forward** to **ShortForward**. Leave its call attached.',
    ] });
  }
  for (const definition of definitions) {
    const name = String(definition.fields?.NAME);
    if (definition === definitions[0] && definitions.length > 1) {
      tasks.push({ text: 'Create any missing definitions before adding their calls.', actions: [
        'Use **Make a My Block** in [[My Blocks]] for each missing name: ' + definitions.map(item => blockName(String(item.fields?.NAME))).join(', ') + '.',
      ] });
    }
    const body = chain(definition.inputs?.STACK?.block);
    tasks.push({
      text: 'Add these blocks inside **Define ' + name + '**, in order.',
      actions: [
        ...(definitions.length === 1 && !rename ? ['If **Define ' + name + '** is missing, use **Make a My Block** in [[My Blocks]] to create **' + name + '**.'] : []),
        ...actionsFor(body),
      ],
    });
  }

  const start = lessonFive ? experiment.steps.map(step => step.block) : chain(experiment.code.blocks.blocks[0].next?.block);
  for (let index = 0; index < start.length;) {
    // Keep the setup, each group of moves, and each sensor-controlled turn together.
    let end = index + 1;
    const setup = ['lab_ports', 'lab_speed', 'lab_calibrate'];
    const move = ['lab_wait', 'lab_move', 'lab_curve'];
    const group = start[index].type;
    if (setup.includes(group)) while (end < start.length && setup.includes(start[end].type)) end++;
    else if (move.includes(group)) while (end < start.length && move.includes(start[end].type)) end++;
    else if (group === 'lab_zero' || group === 'lab_drive') {
      while (end < start.length) if (start[end++].type === 'lab_stop') break;
    } else if (group === 'procedures_callnoreturn') {
      while (end < start.length && start[end].type === group) end++;
    }
    const blocks = start.slice(index, end);
    const calls = group === 'procedures_callnoreturn' && blocks.map(block => String(block.fields?.NAME));
    tasks.push({
      text: index ? 'Add to the end of **When program starts**, in this order.' : 'Under **When program starts**, add these blocks in order.',
      actions: calls ? ['From [[My Blocks]], add these calls in order: ' + calls.map(blockName).join(', ') + '.'] : actionsFor(blocks),
    });
    index = end;
  }
  if (!lessonFive) {
    for (const event of experiment.code.blocks.blocks.filter(stack => stack.type === 'lab_left' || stack.type === 'lab_right')) {
      const side = event.type === 'lab_left' ? 'left' : 'right';
      tasks.push({ text: 'Set up the ' + side + ' hub button.', actions: [
        'Put **When ' + side + ' hub button pressed** from [[Events]] in its own space.',
        'Under it, add the **' + event.next?.block.fields?.NAME + '** call from [[My Blocks]].',
      ] });
    }
  }
  return tasks;
}

// Older saves used one page per category, block, or setting.
export function previousBuildLength(experiment: Experiment | MyExperiment, index: number) {
  if ('steps' in experiment) {
    return Number(index > 0) + experiment.steps.reduce((count, step, i) => count + 1 +
      Number(step.category !== experiment.steps[i - 1]?.category) +
      (step.comparison ? 3 : Number(step.example.includes('['))), 0);
  }
  function count(first?: Block): number {
    return chain(first).reduce((total, block) => total + 1 + (block.inputs?.COND?.block ? 3 : 0) +
      count(block.inputs?.STACK?.block ?? block.inputs?.DO?.block), 0);
  }
  return Number(experiment.title === 'Use a clearer name') + experiment.code.blocks.blocks.reduce((sum, stack) => sum + count(stack), 0);
}
