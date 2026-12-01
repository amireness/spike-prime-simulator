import { guides, type Step } from './guides.ts';
import { START, type Simulator } from './simulator.ts';
import { validate } from './missions.ts';

export type Experiment = {
  title: string; steps: Step[]; edit: string; predict: string; observe: string; question: string;
  goal: string; check: (sim: Simulator) => boolean;
};
export type LessonQuestion = { question: string; options: string[]; explanation: string };
const movement = 'Movement';
const near = (a: number, b: number, tolerance = 0.6) => Math.abs(a - b) <= tolerance;
const move = (distance: number, backward = false): Step => ({
  category: movement, example: `move [${backward ? 'backward' : 'forward'}] for [${distance}] [cm]`,
  instruction: `Choose ${backward ? 'backward' : 'forward'}, enter ${distance}, and select cm.`,
  block: { type: 'lab_move', fields: { DIR: backward ? '-1' : '1', AMOUNT: distance, UNIT: 'cm' } },
});
const speed = (value: number): Step => ({
  category: movement, example: `set movement speed to [${value}] %`, instruction: `Set the speed to ${value}%.`,
  block: { type: 'lab_speed', fields: { VALUE: value } },
});
const wait = (seconds: number): Step => ({
  category: 'Control', example: `wait [${seconds}] seconds`, instruction: `Type ${seconds} in the seconds box.`,
  block: { type: 'lab_wait', fields: { VALUE: seconds } },
});
const curve = (steering: number, rotations = 2): Step => ({
  category: movement, example: `move with steering [${steering}] for [${rotations}] rotations`,
  instruction: `Set steering to ${steering} and rotations to ${rotations}.`,
  block: { type: 'lab_curve', fields: { STEER: steering, AMOUNT: rotations } },
});
const turns = (degrees: number, motorSpeed = 50, timed = false, exact = false): Step[] => {
  const right = degrees > 0;
  const [zero, startRight, waitRight, stop, startLeft, waitLeft] = guides[3].steps;
  const compare = exact ? '=' : right ? '>' : '<';
  const gate: Step = {
    ...(right ? waitRight : waitLeft), comparison: { operator: compare, threshold: degrees },
    block: { type: 'lab_until', inputs: { COND: { block: { type: exact ? 'lab_eq' : right ? 'lab_gt' : 'lab_lt', inputs: {
      LEFT: { block: { type: 'lab_yaw' } }, RIGHT: { shadow: { type: 'lab_number', fields: { VALUE: degrees } } },
    } } } } },
  };
  return [speed(motorSpeed), zero, right ? startRight : startLeft, timed ? wait(0.4) : gate, { ...stop, instruction: 'Stop both motors when the wait ends.' }];
};
const completed = (sim: Simulator) => sim.state === 'done';
const hasSpeed = (sim: Simulator, value: number) => sim.history.some(({ command }) => command.kind === 'speed' && command.value === value);
const moveAtSpeed = (sim: Simulator, value: number, distance: number) => {
  let motorSpeed = 50;
  return sim.history.some(({ command, before, after }) => {
    if (command.kind === 'speed') motorSpeed = command.value;
    return motorSpeed === value && near(after.travel - before.travel, distance) && before.z > after.z && near(after.x, before.x);
  });
};
const reach = (sim: Simulator, distance: number) => near(sim.pose.x, START.x) && near(START.z - sim.pose.z, distance);

const configuration: Experiment[] = [25, 50, 100].map((value, i) => ({
  title: `Drive at ${value}% speed`, steps: [guides[0].steps[0], speed(value), guides[0].steps[2], move(20)],
  edit: i ? `Change the number in set movement speed to ${value}. Leave the move at 20 cm.` : 'Explore the four parts first. Build the setup stack, then add a 20 cm move.',
  predict: i ? `Compare two straight 20 cm moves, one at ${[25, 50][i - 1]}% and one at ${value}%. Will the second take more, less, or the same time? Choose one.` :
    'The robot starts in the blue zone and drives 20 cm straight ahead at 25%. Will its center stop before, on, or past the orange target? Choose one.',
  observe: 'Open **Top** and locate the center of the robot. Read **Run time** when it stops.',
  question: 'Record **Run time** in seconds. State whether the center stopped before, on, or past the orange target.',
  goal: `Run a straight 20 cm drive with the speed set to ${value}%.`,
  check: sim => completed(sim) && sim.ports === 'A+E' && near(sim.circumference, 27.63, 0.05) &&
    sim.history.some(({ command }) => command.kind === 'ports' && command.value === 'A+E') &&
    sim.history.some(({ command }) => command.kind === 'calibrate' && near(command.value, 27.63, 0.05)) &&
    hasSpeed(sim, value) && moveAtSpeed(sim, value, 20) && reach(sim, 20),
}));
const distance: Experiment[] = [[20, 20], [10, 10], [30, 30], [30, 10], [20, 0]].map(([out, back], i) => {
  const parking = i === 4;
  return {
    title: parking ? 'Precision parking' : `Out ${out} cm, back ${back} cm`,
    steps: parking ? [speed(25), move(out)] : [wait(1), move(out), move(back, true)],
    edit: parking ? 'Remove the backward block. Add a Movement speed block set to 25%, then park on the orange target.' :
      `Set the forward block to ${out} cm and the backward block to ${back} cm. Keep the 1-second wait.`,
    predict: parking ? 'The robot drives 20 cm forward from the blue start zone at 25% speed. If you double the speed and keep the distance at 20 cm, will the stopping position change? Write yes or no.' :
      `The robot drives ${out} cm forward and ${back} cm backward. Where will its center stop relative to the start? Write “at the start” or give a distance in cm and say ahead or behind.`,
    observe: parking ? 'In **Top** view, compare the center of the robot with the center of the orange target.' :
      'In **Top** view, watch where the robot reverses and where it stops. Read **Distance** at the end.',
    question: parking ? 'Did the centers line up? Write yes or no. Record the speed in percent and the distance in cm.' :
      'Record **Distance** in cm. Then state where the robot stopped relative to the blue start zone.',
    goal: parking ? 'Park within 0.5 cm of the orange target.' : `Drive forward ${out} cm and backward ${back} cm in the same run.`,
    check: sim => completed(sim) && reach(sim, out - back) && (parking
      ? Math.hypot(sim.pose.x - START.x, sim.pose.z - (START.z - 20)) <= 0.5
      : near(sim.travel, out + back) && sim.history.some(({ after }) => near(START.z - after.z, out))),
  };
});
const steering: Experiment[] = [0, 25, -25, 50, -50, 100, -100].map(value => ({
  title: `Steering ${value}`, steps: [curve(value)],
  edit: `Enter ${value} in the steering box. Keep the rotation count at 2 so you can compare runs.`,
  predict: `A **Move with steering** block uses steering ${value} for 2 rotations. Choose the path you expect: straight, curve left, curve right, spin left, or spin right.`,
  observe: 'Open **Top** to see the green trail. If the robot stays in one spot, watch which way its heading arrow turns.',
  question: 'Describe the observed path using one label: straight, curve left, curve right, spin left, or spin right. Record the final yaw in degrees.',
  goal: `Run a steering move at ${value} for 2 rotations.`,
  check: sim => completed(sim) && sim.history.some(({ command, before, after }) =>
    command.kind === 'move' && command.steering === value && near(Math.max(Math.abs(after.left - before.left), Math.abs(after.right - before.right)), 2, 0.05)),
}));
const yawRuns: Experiment[] = [[45, 50, 0], [90, 50, 0], [135, 50, 0], [-90, 50, 0], [90, 50, 1], [90, 25, 1], [90, 25, 0]].map(([degrees, value, timing]) => ({
  title: timing ? `Timed turn at ${value}%` : `Turn ${Math.abs(degrees)}° ${degrees < 0 ? 'left' : 'right'}${value === 25 ? ' at 25%' : ''}`,
  steps: turns(degrees, value, !!timing, true),
  edit: timing ? `Set speed to ${value}%. Use a plain wait of 0.4 seconds between start moving and stop moving.` :
    `Set speed to ${value}%, steering to ${degrees < 0 ? '-100' : '100'}, and wait until yaw = ${degrees}.`,
  predict: timing ? `With steering +100 and speed ${value}%, the robot turns for 0.4 seconds. Estimate its final yaw in degrees.` :
    `The program uses steering ${degrees < 0 ? '−100' : '+100'} and stops when yaw reaches ${degrees}°. Will the center move across the mat during the turn? Write yes or no.`,
  observe: 'In **Top** view, watch the center and heading arrow. Read **Yaw angle** when the motors stop.',
  question: timing ? 'Record the final **Yaw angle** in degrees. How many degrees does it differ from your estimate?' :
    `Record the final **Yaw angle** in degrees, including its sign. How many degrees away from ${degrees}° did it stop?`,
  goal: timing ? `Run a turn at ${value}% with a 0.4-second wait.` : `Use yaw to stop near ${degrees}° at ${value}% speed.`,
  check: sim => completed(sim) && hasSpeed(sim, value) && Math.abs(sim.yaw) > 5 && (timing
    ? sim.history.some(({ command, before, after }) => command.kind === 'wait' && near(command.value, 0.4, 0.001) && after.yaw > before.yaw)
    : near(sim.yaw, degrees, 4) && sim.history.some(entry => entry.sensor)),
}));
const official = guides[4].steps;
const replace = (index: number, step: Step) => official.map((original, i) => i === index ? step : original);
const finalRuns: Experiment[] = [
  { title: 'Build the official program', steps: official, edit: 'Build every block in order, or use Show me how to check your stack.',
    predict: 'The full program opens with a 1-second wait, then drives out and back. Where will the center be just before the steering move begins? Give its position relative to the blue start zone.',
    observe: 'Watch the two straight moves, the steering move, and the two turns. Use **Top** to follow the trail.',
    question: 'After the steering move, which way did the robot turn first? Record the final **Yaw angle** in degrees.', goal: 'Run the trip out and back, the left curve, and both yaw-controlled turns.',
    check: sim => validate(4, sim, 0).ok },
  { title: 'Change the speed', steps: replace(1, speed(75)), edit: 'In the full test, change speed from 50% to 75%. Leave the other blocks alone.',
    predict: 'In the full driving program, only the speed changes from 50% to 75%. Will the 20 cm forward move take more, less, or the same time? Choose one.',
    observe: 'Watch the first straight move and read **Run time** when the full program stops.',
    question: 'Record the total **Run time** in seconds at 75%. At the end of the first straight move, was the center before, on, or past the orange target?', goal: 'Run the full test at 75%.',
    check: sim => completed(sim) && moveAtSpeed(sim, 75, 20) && sim.travel > 350 && sim.history.filter(entry => entry.sensor).length === 2 },
  { title: 'Change the opening wait', steps: replace(3, wait(2)), edit: 'Return speed to 50%. Change only the opening wait from 1 to 2 seconds.',
    predict: 'In the full driving program, the opening wait changes from 1 second to 2 seconds. The Move blocks stay the same. Will the longer wait change the distance of the first straight move? Write yes or no.',
    observe: 'Watch the robot during the opening wait and at the end of the first straight move.',
    question: 'Record the new **Run time** in seconds. Did the first straight move reach the orange target? Write yes or no.', goal: 'Run the full test with a 2-second opening pause.',
    check: sim => completed(sim) && sim.history.some(({ command, before }) => command.kind === 'wait' && near(command.value, 2, 0.01) && before.travel === 0) && sim.travel > 350 && sim.history.filter(entry => entry.sensor).length === 2 },
  { title: 'Change the curve', steps: replace(6, curve(-25, 20)), edit: 'Return the wait to 1 second. Change steering on the 20-rotation move from -40 to -25.',
    predict: 'A **Move with steering** block uses 20 rotations. If steering changes from −40 to −25, will the curve get tighter or wider? Choose one.',
    observe: 'In **Top** view, follow the curve after the robot returns from the first straight trip.',
    question: 'Did the 20-rotation move curve left or right? Record the steering value you tested, including its sign.', goal: 'Run the full test with the 20-rotation curve set to -25.',
    check: sim => completed(sim) && sim.history.some(({ command }) => command.kind === 'move' && command.steering === -25 && command.amount === 20) && sim.history.filter(entry => entry.sensor).length === 2 },
  { title: 'Debug 1 · Find the motor problem', steps: [{ ...guides[0].steps[0], example: 'set movement motors to [A + B]', instruction: 'Leave A + B for this diagnostic run.', block: { type: 'lab_ports', fields: { VALUE: 'A+B' } } }, move(20)],
    edit: 'Load or build this short broken program. Leave the suspicious motor setting in place for one run.',
    predict: 'The movement motors are set to A and B. The next block asks the robot to move forward 20 cm. Will the robot reach the orange target? Write yes or no.',
    observe: 'Watch the robot and read the message under the programming controls.',
    question: 'Record **Distance** in cm. Name the block and the port setting that caused the fault.', goal: 'Run the broken test with ports A + B so you can see the fault.',
    check: sim => sim.state === 'error' && sim.ports === 'A+B' && sim.program[sim.index]?.kind === 'move' },
  { title: 'Debug 1 · Fix the motor problem', steps: [guides[0].steps[0], move(20)], edit: 'Switch the port menu from A + B to A + E.',
    predict: 'Change the movement motor ports from A and B to A and E. The **Move** block still asks for 20 cm forward. Predict the final **Distance** reading in cm.',
    observe: 'Read **Distance** at the end of the run. In **Top** view, find the center of the robot.',
    question: 'Write the two ports you used. Record the observed **Distance** in cm.', goal: 'Drive 20 cm with A + E selected.',
    check: sim => completed(sim) && sim.ports === 'A+E' && reach(sim, 20) },
  { title: 'Debug 2 · Find the comparison problem', steps: turns(90).map((step, i) => i === 3 ? {
      ...step, comparison: { operator: '<', threshold: 90 }, block: { type: 'lab_until', inputs: { COND: { block: { type: 'lab_lt', inputs: {
        LEFT: { block: { type: 'lab_yaw' } }, RIGHT: { shadow: { type: 'lab_number', fields: { VALUE: 90 } } },
      } } } } },
    } : step),
    edit: 'Load or build this short broken program. Keep the less-than sign while testing.',
    predict: 'The robot sets yaw to 0°, starts turning right, and uses **Wait until** with **Yaw angle < 90**. Will the robot turn through about 90° before stopping? Write yes or no.',
    observe: 'Watch the heading arrow and read **Yaw angle** when the robot stops.',
    question: 'Record the final yaw in degrees. Explain whether the comparison was already true at 0°.', goal: 'Run the test that checks yaw < 90 during a right turn.',
    check: sim => completed(sim) && Math.abs(sim.yaw) < 5 && sim.history.some(({ command }) => command.kind === 'until' && command.condition.op === 'lt') },
  { title: 'Debug 2 · Fix the comparison', steps: turns(90), edit: 'Replace the < comparison with > from Operators. Put yaw on the left and 90 on the right.',
    predict: 'The earlier right-turn program used **Yaw angle < 90**. This run uses **Yaw angle > 90** instead. Will the robot turn through a larger, smaller, or equal angle? Choose one.',
    observe: 'Read **Yaw angle** before Run and after the motors stop.',
    question: 'Record the stopping yaw in degrees. Explain why **Yaw angle > 90** keeps the program waiting at 0°.', goal: 'Use the yaw reading to stop just past 90°.',
    check: sim => completed(sim) && sim.yaw > 90 && sim.yaw < 98 && sim.history.some(entry => entry.sensor) },
];
export const experiments = [configuration, distance, steering, yawRuns, finalRuns];

export const comprehension: LessonQuestion[][] = [
  [
    { question: 'Which part of the SPIKE Prime driving base runs the Blockly program?', options: ['The hub', 'A wheel', 'The yaw sensor'], explanation: 'The hub is the robot’s computer.' },
    { question: 'Which pair of hub ports connects to the two drive motors on this base?', options: ['A + E', 'A + B', 'C + D'], explanation: 'The two drive motors plug into A and E.' },
    { question: 'You run the same 20 cm forward move at 25% and then at 50%. Which measurement changes?', options: ['The time it took', 'The target distance', 'The motor ports'], explanation: 'Speed changes how fast the robot reaches the same target.' },
  ],
  [
    { question: 'The robot drives 10 cm forward, then 10 cm backward along the same line. Where does its center stop relative to the start?', options: ['At the start', '10 cm ahead', '20 cm ahead'], explanation: 'Equal distances in opposite directions cancel.' },
    { question: 'The robot drives 30 cm forward, then 10 cm backward along the same line. Where does its center stop relative to the start?', options: ['20 cm ahead of the start', '40 cm ahead', '10 cm behind'], explanation: 'Subtract the backward distance from the forward distance.' },
    { question: 'The robot starts at the blue zone facing the orange target, 20 cm away. Which **Move** setting parks it at the target?', options: ['20 cm forward', '20 cm backward', '30 cm forward'], explanation: 'The orange target is 20 cm in front of the start.' },
  ],
  [
    { question: 'A **Move with steering** block uses steering 0 at 50% speed. How do the drive wheels turn during the move?', options: ['Both wheels drive forward equally', 'Both wheels stop', 'One wheel reverses'], explanation: 'Equal forward speeds make a straight path.' },
    { question: 'Which type of steering value makes the robot turn left?', options: ['Negative', 'Positive', 'Zero'], explanation: 'Negative steering slows the left wheel or reverses it.' },
    { question: 'The robot uses steering +100 at 50% speed. How do its two wheels turn?', options: ['Turn at equal speeds in opposite directions', 'Turn forward together', 'Stop together'], explanation: 'Opposite wheel directions spin the robot in place.' },
  ],
  [
    { question: 'The robot is facing right when **Set yaw angle to 0** runs. What does this block change?', options: ['Which heading counts as zero', 'The robot’s position', 'The motor ports'], explanation: 'Resetting yaw uses the current heading as the new reference.' },
    { question: 'The robot turns right from 0° until yaw reads 136°. Which comparison is true at 136°?', options: ['yaw > 135', 'yaw < 135', 'yaw < 0'], explanation: 'Right turns increase yaw.' },
    { question: 'The robot turns in place for 0.4 seconds. You lower the motor speed but keep the same wait. How does the angle turned change?', options: ['It turns through a smaller angle', 'It always stops at the same angle', 'It automatically switches direction'], explanation: 'A slower robot turns less in the same time.' },
    { question: 'The robot turns right from 0°. Why use **Wait until** with **Yaw angle > 90** before **Stop moving** instead of waiting a fixed time?', options: ['The robot checks its actual heading', 'The robot skips the stop block', 'The robot always uses full speed'], explanation: 'The angle controls when the program continues, even if the speed changes.' },
  ],
];
