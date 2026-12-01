import { guides, type Block } from './guides.ts';
import type { LessonQuestion } from './experiments';

const action = (type: string, fields?: Block['fields']): Block => ({ type: 'lab_' + type, fields });
const move = (amount: number, unit = 'cm', back = false) => action('move', { AMOUNT: amount, UNIT: unit, DIR: back ? '-1' : '1' });
const call = (name: string): Block => ({ type: 'procedures_callnoreturn', extraState: { name }, fields: { NAME: name } });
const chain = (blocks: Block[]): Block | undefined => blocks.reduceRight<Block | undefined>((next, block) => next ? { ...block, next: { block: next } } : block, undefined);
const define = (name: string, ...body: Block[]): Block => ({ type: 'procedures_defnoreturn', fields: { NAME: name }, inputs: { STACK: { block: chain(body) } } });
const event = (side: 'left' | 'right', ...body: Block[]) => chain([action(side), ...body])!;
const repeat = (times: number, ...body: Block[]): Block => ({ ...action('repeat', { VALUE: times }), inputs: { DO: { block: chain(body) } } });
const setup = guides[0].steps.map(step => step.block);
const build = (init: Block[], ...stacks: Block[]) => ({
  blocks: { languageVersion: 0, blocks: [chain([action('start'), ...setup, ...init])!, ...stacks].map((block, i) => ({
    ...block, x: 24 + (i % 2) * 330, y: 24 + Math.floor(i / 2) * 230,
  })) },
});
const forward = (amount = 2, unit = 'rot') => define('Forward', move(amount, unit));
const backward = (amount = 2, unit = 'rot') => define('Backward', move(amount, unit, true));
const turn = () => define('TurnRight', action('zero'), action('drive', { STEER: 100 }), {
  type: 'lab_until', inputs: { COND: { block: { type: 'lab_eq', inputs: {
    LEFT: { block: action('yaw') }, RIGHT: { shadow: action('number', { VALUE: 90 }) },
  } } } },
}, action('stop'));
const side = [call('Forward'), call('TurnRight')];
const square = () => define('Square', repeat(4, ...side));
const rectangle = () => define('Rectangle', repeat(2, call('LongSide'), call('TurnRight'), call('ShortSide'), call('TurnRight')));
const rect = (short = 25) => build([call('Rectangle')], define('LongSide', move(50)), define('ShortSide', move(short)), turn(), rectangle());
export const myBlocksReference = build([], forward(), event('right', call('Forward')));

type Entry = 'start' | 'left' | 'right';
export type MyExperiment = {
  title: string; code: ReturnType<typeof build>; entry: Entry[]; predict: string; expected: string;
  concept: string; mistake: string; observe: string; question: string; debug?: string[];
};
function experiment(title: string, code: MyExperiment['code'], predict: string, expected: string, concept: string, mistake: string,
  observe: string, question: string, entry: Entry[] = ['start'], debug?: string[]): MyExperiment {
  return { title, code, predict, expected, concept, mistake, observe, question, entry, debug };
}
const calls = (count: number) => Array.from({ length: count }, () => call('Forward'));
export const myExperiments: MyExperiment[][] = [
  [
    experiment('Set up the base', build([]), 'Under **When program starts**, you set ports A and E, speed to 50%, and 1 rotation to 27.63 cm. Will either wheel turn when you run this stack? Write yes or no and give one reason.', 'The robot stays still at 50% speed setting.', 'Setup configures the robot for later actions.', 'Adding a move during setup.', 'Watch both drive wheels until the simulator stops.', 'Did either wheel turn? Name the Movement block with the cm/rotations menu that you would add for a straight move.'),
    experiment('Measure in centimeters', build([move(50)]), '**When program starts** ends with **Move** set to forward for 50 cm. Will the center of the robot stop before, on, or past the 50 cm line? Choose one.', 'The robot advances 50 cm to the far marker line.', 'Centimeters specify distance directly.', 'Leaving the units set to rotations.', 'Open Top view and compare the center of the robot with the 50 cm line. Read Distance when the robot stops.', 'Record the final Distance in cm. Did the center of the robot stop before, on, or past the 50 cm line?'),
    experiment('Measure in rotations', build([move(2, 'rot')]), '**Move** is set to forward for 2 rotations. The calibration is 27.63 cm per rotation. Calculate the expected distance in cm to two decimal places.', 'Two rotations move 55.26 cm, 5.26 cm past the line.', 'Multiply rotations by the calibrated distance per rotation.', 'Assuming two rotations equal exactly 50 cm.', 'Read Distance when the robot stops. Use Top view to locate the center of the robot relative to the 50 cm line.', 'The robot starts at the 0 cm line. Subtract 50 cm from your calculated distance. State the difference in cm to two decimal places and say whether the robot stopped before or past the 50 cm line.'),
  ],
  [
    experiment('Define Forward', build([], forward()), 'Define Forward contains move forward for 2 rotations. **When program starts** only sets up the motors. Will the robot move when you select Run? Write yes or no and explain your choice.', 'The robot stays still. Forward has no caller.', 'A definition stores instructions for later.', 'Expecting the definition stack to run immediately.', 'Watch the robot and read Distance after the program stops.', 'Record the final Distance in cm. Name the block you would add under **When program starts** to run **Define Forward**.'),
    ...[1, 2, 3].map(n => experiment(['', 'Call Forward once', 'Call Forward twice', 'Call Forward three times'][n],
      build(calls(n), forward()), `**When program starts** calls **Forward** ${n} ${n === 1 ? 'time' : 'times'}. Each call moves forward 2 rotations. One rotation moves the robot 27.63 cm. Calculate the total distance in cm to two decimal places.`,
      'The robot advances ' + (55.26 * n).toFixed(2) + ' cm.', 'Each call runs the same definition from its first instruction.',
      'Dragging another definition instead of a call.', 'Count the times the Move block inside Define Forward runs. Read Distance at the end of the run.', 'Record the final Distance in cm. Give the number of times the Move block inside Define Forward ran.')),
    experiment('Edit the definition', build(calls(3), forward(1)), '**When program starts** calls **Forward** three times. Each Forward call runs move forward for 1 rotation. One rotation moves the robot 27.63 cm. Calculate the total distance in cm to two decimal places.', 'All three calls now move 27.63 cm each, totaling 82.89 cm.', 'Changing one definition changes every call.', 'Editing or adding blocks at all three call sites.', 'Read Distance after all three Forward calls finish.', 'How many **Move** blocks must you edit to change the distance of all three **Forward** calls? Write a number. Name the definition that contains the block or blocks you would edit.'),
    experiment('Use a clearer name', build([call('ShortForward')], define('ShortForward', move(1, 'rot'))),
      '**When program starts** calls **Forward**. You change the name of **Define Forward** to **ShortForward**. What text do you expect on the existing call block after the rename? Write the exact block name.', 'The call updates to ShortForward and advances 27.63 cm.', 'The definition and calls refer to the same named action.',
      'Creating a second definition instead of renaming the first.', 'Read the label on the call block in When program starts after renaming its definition. Then read Distance after the run.', 'Write the exact text you saw on the call block and record the final Distance in cm.'),
  ],
  [
    experiment('Official three-stack program', myBlocksReference, '**When program starts** only sets up the motors. When right hub button pressed calls Forward, which contains move forward for 2 rotations. When will the robot first move: after you select Run or after you press the Right hub button?', 'Run Robot initializes the base. Right then moves it 55.26 cm.', 'An event runs its stack when the button is pressed.', 'Putting Forward under When program starts.', 'Compare Distance after Run finishes with Distance after the Right hub button action finishes.', 'Record both Distance readings in cm. Write the full name of the block directly above the **Forward** call.', ['start', 'right']),
    experiment('Add a reverse button', build([], forward(), backward(), event('right', call('Forward')), event('left', call('Backward'))),
      'When left hub button pressed calls Backward, which contains move backward for 2 rotations. After Run and one press of Left, on which side of the 0 cm line will the center of the robot stop: ahead of it or behind it? Choose one.', 'Left backs up 55.26 cm.', 'Each button can run a different action.', 'Leaving Backward set to forward.', 'Use Top view to compare the center of the robot with the 0 cm line after the **Left** hub button action finishes.', 'State whether the robot finished ahead of or behind the 0 cm line. Record the Distance reading in cm.', ['start', 'left']),
    experiment('Out and back', build([], forward(), backward(), event('right', call('Forward')), event('left', call('Backward'))),
      'The **Right** hub button moves forward 2 rotations. The **Left** hub button moves backward 2 rotations. After one press of Right followed by one press of Left, where do you expect the center of the robot to stop relative to the 0 cm line? Give the position in words.', 'The robot returns to start after traveling 110.52 cm.', 'Equal moves in opposite directions cancel their displacement.', 'Pressing Run Robot again between buttons.', 'Use Top view after both button actions finish. Compare the final position with the 0 cm line and read Distance.', 'Record the final Distance in cm. Explain how the Distance reading treats backward motion.', ['start', 'right', 'left']),
    experiment('Change the reverse distance', build([], forward(), backward(1), event('right', call('Forward')), event('left', call('Backward'))),
      'Right moves the robot forward 2 rotations and Left moves it backward 1 rotation. At 27.63 cm per rotation, calculate where the robot will finish after Right then Left. Give the distance in cm and state ahead of or behind the 0 cm line.', 'It ends 27.63 cm ahead of start.', 'A new definition setting changes the behavior of its event.', 'Changing Forward instead of Backward.', 'In Top view, compare the final position with the 0 cm line after both actions finish.', 'State which side of the 0 cm line the robot finished on. Use both rotation counts and the calibration to calculate its final offset in cm to two decimal places.', ['start', 'right', 'left']),
    experiment('Two short presses', build([], forward(25, 'cm'), event('right', call('Forward'))),
      'Each finished Right hub button action moves the robot forward 25 cm. How many presses, with each action allowed to finish, should move the robot 50 cm from the 0 cm line to the 50 cm line? Write a whole number.', 'Two completed Right presses advance 50 cm.', 'An event can run again after it finishes.', 'Pressing the second time while the first stack is still busy.', 'Read Distance after each Right hub button action finishes.', 'Record the first and second Distance readings in cm. Name the event stack that runs on each press.', ['start', 'right', 'right']),
  ],
  [
    experiment('Make a right-angle turn', build([call('TurnRight')], turn()), 'TurnRight sets yaw to 0°, uses steering +100, waits for yaw to equal 90°, and stops the motors. Will the robot turn in place or move along a curve? Choose one.', 'The base pivots in place to +90°.', 'A live yaw comparison releases the wait at the target angle.', 'Using a negative steering value for this target.', 'Watch the center of the robot in Top view and read Yaw angle after the robot stops.', 'Record the final yaw in degrees. Explain what heading the set yaw angle to 0 block uses as its new reference.'),
    experiment('Drive then turn', build(side, forward(50, 'cm'), turn()), '**When program starts** calls **Forward** for 50 cm and then **TurnRight**. Where will the robot begin turning: before, on, or past the 50 cm line? Choose one.', 'It drives to the 50 cm line and faces right.', 'Calls execute in the order they are connected.', 'Putting TurnRight before Forward.', 'In **Top** view, find the point where the robot begins turning.', 'Name the first call under **When program starts**. Record **Distance** in cm when the turn finishes.'),
    experiment('Drive two sides', build([...side, ...side], forward(50, 'cm'), turn()), '**When program starts** calls **Forward**, TurnRight, Forward, TurnRight. Forward moves 50 cm and TurnRight pivots right 90°. What shape will the two straight segments form? Describe the angle between them.', 'Two perpendicular 50 cm sides form an L.', 'Two calls can be used as a sequence and reused.', 'Leaving out the second Forward call.', 'In Top view, follow the green trail from the starting point. Note where the robot turns.', 'How many straight segments are visible, and which My Blocks call makes the robot change direction between them?'),
    experiment('Drive four sides', build([...side, ...side, ...side, ...side], forward(50, 'cm'), turn()), 'When program starts runs Forward for 50 cm and TurnRight for 90° four times in that order. Will the robot finish at the 0 cm line and face its original direction? Give a separate yes or no for its final position and heading.', 'The robot returns to start facing its original direction.', 'Four right-angle turns add up to one full turn.', 'Turning only three times.', 'In Top view, compare the final position and heading arrow with their positions before Run.', 'State where the robot finished. If the fourth TurnRight call were removed, how would its final heading differ? Give the direction and angle of the shortest turn from its original heading to its final heading.'),
    experiment('Repeat the pair', build([repeat(4, ...side)], forward(50, 'cm'), turn()), 'The repeat 4 times block contains Forward for 50 cm followed by TurnRight for 90°. Predict the total distance in cm and the number of right turns.', 'The same 50 cm square uses two call blocks inside Repeat.', 'Repeat runs every block in its body each time.', 'Putting TurnRight outside Repeat.', 'Follow the trail in Top view. Read Distance when the repeat block finishes.', 'Write the exact names of the two calls inside repeat 4 times, in execution order. Record the final Distance in cm.'),
    experiment('Define Square', build([call('Square')], forward(50, 'cm'), turn(), square()), '**When program starts** calls **Square** once. Define Square repeats Forward for 50 cm and TurnRight for 90° four times. Where will the center of the robot finish relative to the 0 cm line?', 'Square calls Forward and TurnRight four times and returns to start.', 'My Blocks can call other My Blocks.', 'Defining Square and leaving it uncalled.', 'In Top view, check where the green trail ends after the Square call finishes.', 'Name the custom block called inside Define Square to make each corner. State the number of times that call runs.'),
    experiment('Shrink the square', build([call('Square')], forward(25, 'cm'), turn(), square()),
      'Square repeats Forward and TurnRight four times. If Define Forward changes from 50 cm to 25 cm, how many straight segments will change length? Predict their new length in cm.', 'The robot travels 100 cm around a smaller square.', 'One definition can control every side of a route.', 'Changing the repeat count instead of Forward.', 'Inspect the new trail in Top view and read Distance after the robot stops.', 'Name the definition and block you edited. Explain why that one edit changes every side.'),
  ],
  [
    experiment('Reach the far marker', build([call('ToFarMarker')], define('ToFarMarker', move(50))), 'The robot starts at the 0 cm line facing the 50 cm line. In **Define ToFarMarker**, set one **Move** block to forward. Give a whole number and a unit that will bring the center to the 50 cm line.',
      'The robot advances 50 cm along the marker line.', 'A block name can describe a navigation goal.', 'Using two rotations for an exact 50 cm move.', 'Use Top view to compare the center of the robot with the 50 cm line after ToFarMarker finishes.', 'Record the final Distance in cm. Explain why the unit you selected allows you to enter the marker separation directly.'),
    experiment('Drive out and back', build([call('ToFarMarker'), call('ToNearMarker')], define('ToFarMarker', move(50)), define('ToNearMarker', move(50, 'cm', true))),
      'From the 0 cm line, ToFarMarker moves forward 50 cm and ToNearMarker moves backward 50 cm. Predict the final line (0 cm or 50 cm) and the total Distance in cm.', 'The robot finishes at A with 100 cm traveled.', 'A route can be built from named navigation actions.', 'Making both moves forward.', 'In Top view, check the final line and whether the return trip follows the outward trail.', 'Name the definition that moves the robot backward. Record the line where the robot finished (0 cm or 50 cm) and Distance in cm.'),
    experiment('Drive a rectangle', rect(), 'Define Rectangle repeats LongSide, TurnRight, ShortSide, TurnRight twice. LongSide moves 50 cm, ShortSide moves 25 cm, and TurnRight pivots 90° right. List the length in cm of each straight segment, in order.', 'The robot drives 50, 25, 50, 25 cm and returns to start.', 'A rectangle repeats a long side, turn, short side, and turn.', 'Repeating the long side four times.', 'Use Top view to compare opposite sides. Read Distance when the Rectangle call finishes.', 'Explain why repeat 2 times gives four straight segments. State how many LongSide and ShortSide calls each repetition runs.'),
    experiment('Make the rectangle wider', rect(35), 'Define Rectangle runs LongSide and ShortSide twice each, with a 90° right turn after each move. LongSide stays at 50 cm and ShortSide changes from 25 cm to 35 cm. List the four new side lengths in order, in cm.', 'Both short sides widen to 35 cm, for 170 cm total.', 'One definition can update two separated parts of a route.', 'Changing LongSide or Repeat instead.', 'In Top view, compare the length of the two ShortSide segments with the two LongSide segments.', 'Calculate the new total Distance in cm. Name the definition that changed and state how many segments it affects.'),
    experiment('Debug the missing call', build([call('Forward')], forward(50, 'cm')), 'When program starts contains setup and a Forward call. Define Forward moves forward 50 cm. If you disconnect the Forward call but keep Define Forward, what will Distance read after Run? Predict a number in cm.',
      'Without the call it stays still. Reconnecting Forward sends it 50 cm.', 'Start by identifying the entry point and tracing its calls.',
      'Adding another definition to fix an uncalled block.', 'Compare Distance from the run with the disconnected call and the run after reconnecting it.', 'Identify the block you reconnected and name the stack it belongs to. Give the Distance reading in cm for both runs.',
      ['start'], ['Detach the Forward call from the bottom of When program starts and leave it disconnected. Keep Define Forward in the workspace.', 'Select Run. Wait for the program to finish and note Distance in cm.', 'Snap the Forward call back beneath the calibration block in When program starts.']),
    experiment('Debug the turn direction', build([call('TurnRight')], turn()), 'TurnRight sets yaw to 0°, starts moving with steering −100, waits until yaw equals +90°, and stops. Predict the direction the robot will begin turning and how far it must rotate, in degrees, before that yaw reading appears.',
      'The wrong setting reaches +90° by turning 270° left. Steering +100 reaches +90° by turning 90° right.',
      'Signed yaw wraps, so the same reading can represent different paths.', 'Assuming equal final yaw guarantees equal motion.',
      'For both steering settings, note the initial turn direction and track the turn until the motors stop.', 'Which steering setting reaches +90° with a smaller turn: −100 or +100? Choose one. Give the turn direction and the angle turned in degrees for both settings.',
      ['start'], ['In Define TurnRight, set start moving with steering to −100. Keep the wait until condition set to yaw angle = 90.', 'Select Run. Note which way the robot starts turning and watch the heading arrow until the motors stop.', 'In Define TurnRight, change start moving with steering from −100 to +100. Leave the wait until condition unchanged.']),
  ],
];

export function blockLabel(block: Block): string {
  const f = block.fields ?? {};
  switch (block.type) {
    case 'lab_start': return 'When program starts';
    case 'lab_right': return 'When right hub button pressed';
    case 'lab_left': return 'When left hub button pressed';
    case 'procedures_defnoreturn': return 'Define ' + f.NAME;
    case 'procedures_callnoreturn': return String(f.NAME);
    case 'lab_ports': return 'set movement motors to [A + E]';
    case 'lab_speed': return 'set movement speed to [50] %';
    case 'lab_calibrate': return 'set 1 motor rotation to [27.63] cm moved';
    case 'lab_move': return 'move [' + (f.DIR === '-1' ? 'backward' : 'forward') + '] for [' + f.AMOUNT + '] [' + (f.UNIT === 'rot' ? 'rotations' : 'cm') + ']';
    case 'lab_repeat': return 'repeat [' + f.VALUE + '] times';
    case 'lab_zero': return 'set yaw angle to 0';
    case 'lab_drive': return 'start moving with steering [' + f.STEER + ']';
    case 'lab_until': return 'wait until';
    case 'lab_stop': return 'stop moving';
    default: return block.type;
  }
}
const quiz = (question: string, correct: string, a: string, b: string, explanation: string): LessonQuestion => ({question, options: [correct, a, b], explanation});
export const myQuiz = [
  quiz('When a workspace contains Define Forward with a Move block inside it and has no Forward call, what does Define Forward do?', 'Stores a set of instructions', 'Moves the robot immediately', 'Starts the timer', 'The definition stores the actions. A call starts them.'),
  quiz('After creating Define Forward, which toolbox category contains the Forward call block?', 'My Blocks', 'Sensors', 'Operators', 'My Blocks holds calls for the custom blocks you create.'),
  quiz('Define Forward contains move forward for 10 cm. **When program starts** calls **Forward** three times. What total distance does the robot travel?', 'Move 30 cm', 'Move 10 cm', 'Move 3 cm', 'Each of the three calls runs the 10 cm action.'),
  quiz('Two stacks each contain a Forward call. If you change the distance in Define Forward, which calls use the new distance?', 'All calls use the new distance', 'Only the first call changes', 'Every call needs to be replaced', 'The calls all look up the same definition.'),
  quiz('**When program starts** only sets up the motors. When right hub button pressed contains a Forward call. What does the right-button program do when you select **Run** and leave both hub buttons alone?', 'Waits for a press after setup', 'Runs as soon as setup starts', 'Deletes the Forward block', 'Run Robot starts initialization. Press Right to run the event stack.'),
  quiz('Define Forward contains a Move block. The robot must execute the Forward call only when the right hub button is pressed. Where should you attach the Forward call?', 'Beneath the right button event', 'Inside its own definition', 'Beneath the motor setup', 'The right button event calls the definition.'),
  quiz('One motor rotation moves the robot 27.63 cm. What distance does a move forward for 2 rotations block request?', '55.26 cm', '50 cm', '29.63 cm', '2 × 27.63 = 55.26 cm.'),
  quiz('Marker B is 50 cm ahead of the 0 cm line. You enter 50 in the Move block. Which unit makes the robot move exactly from the 0 cm line to the 50 cm line?', 'Centimeters', 'Rotations', 'Degrees of yaw', 'A 50 cm move uses the centimeter setting directly.'),
  quiz('A repeat 4 times block contains one Forward call followed by one TurnRight call. How many times does the program execute TurnRight?', '4', '1', '8', 'Both blocks run once during each of the four repetitions.'),
  quiz('A robot traces a square and turns right in place at each corner. How many degrees should each turn cover?', '90°', '45°', '135°', 'Four 90° turns make one complete turn.'),
  quiz('At the start of a corner, the program runs set yaw angle to 0. What happens to the yaw reference?', 'Sets the current heading to zero', 'Moves back to the start', 'Changes the motor ports', 'Yaw becomes relative to the heading at the start of that corner.'),
  quiz('Define Square needs to run the actions already stored in Define TurnRight. Which block belongs inside Define Square?', 'Put a TurnRight call inside Square', 'Put a second TurnRight definition inside Square', 'Rename Square to TurnRight', 'A custom block can call another custom block.'),
  quiz('LongSide moves the robot along a long side, ShortSide moves it along a short side, and TurnRight pivots 90° right. Which sequence forms a rectangle when repeated twice?', 'Long side, turn, short side, turn', 'Long side, short side, turn', 'Turn, long side, long side', 'Each pair contains a long side and a short side with a corner after each.'),
  quiz('When program starts finishes its setup. Define Forward contains a valid Move block, but the robot stays still. What should you look for to find out why the **Move** block inside **Define Forward** never runs?', 'Whether a start or button stack calls Forward', 'Whether Forward has a capital letter', 'Whether there are two copies of Define Forward', 'A definition needs a reachable call to execute.'),
  quiz('**When program starts** calls **Square**, and Define Square contains a call to Square itself. Why does this program fail to finish the route?', 'The calls keep nesting without an end', 'The robot can only draw triangles', 'Repeat automatically becomes zero', 'A circular call keeps entering the same definition. Break the cycle to finish the route.'),
];

