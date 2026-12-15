export const steps = [
  [
    'Brainstorm',
    5,
    'Rescue two crates! What should the robot do first and why?',
    'An actuator makes something move. Motor D is our actuator. A latch is a catch that holds the gate shut. Lift it to open the gate.',
    'Point to the gate. Ask “What would happen if we drove now?” Give everyone quiet thinking time. Students type and click Send privately. Expect “Lift the latch first or we hit the gate.” Trace the path between M1 and M2 to crates 2 and 3.',
  ],
  [
    'Write Pseudocode',
    8,
    'Write 3–5 short lines in everyday words. Put one action on each line.',
    'Pseudocode is a plan in words. Example for parking a bus<br>1. Drive to the curb.<br>2. Stop by the sign.<br>3. Open the doors.',
    'Click Next to show the plan box. Say “Read your plan like a robot. Is anything missing?” Accept different wording. One plan is lift the latch, go straight past the markers, push the middle pair, stop inside Delivery. Students click Send privately. We test the code, not spelling.',
  ],
  [
    'Build & Test',
    15,
    'Run the starter. Where did the crates stop? Finish the push by editing the last move or adding a Movement block.',
    'The driver edits. Everyone else suggests one change and watches. Motor D lifts the latch at 90° counterclockwise. The blade pushes straight ahead.',
    'Click Run mission. Expect three checks and a short delivery. Ask “How much farther?” Choose a driver from the list. Have them click 30, type 44 and press Enter, or snap a forward 14 cm block underneath. Run again. Expect two center crates in Delivery. If the gate blocks you, check motor D direction and angle. Use Restore starter to retry.',
  ],
  [
    'Try Faster',
    7,
    'Predict aloud. If we change one speed block, what will happen to time and delivery? Change it and run again.',
    'Keep distances the same. Compare Previous and Latest. A faster failed rescue cannot win.',
    'Say “What should stay the same for a fair test?” Keep the 44 cm route. Change movement speed from 40% to 70% and click Run again. Expect about 2.5 s to 1.6 s with all four checks. Ask why motor time stayed the same. Hand control back to Teacher.',
  ],
  [
    'Reflect',
    5,
    'What did you change, and how did you know it helped?',
    'Use a time, a check mark or a crate position as evidence.',
    'Ask students to click Send privately. Example “We added 14 cm. Two crates ended in the green zone instead of zero.” Invite volunteers to share. Review Private responses after you stop projecting.',
  ],
] as const;

export const rules =
  'Open the gate. Pass at least one marker without touching that marker. Push two or more crates. Finish with two inside the green zone. Only a complete rescue counts toward class best.';
export const guide = `<p><b>40 minutes · Grades 6–7</b></p>
<p>Copy the student link. Students enter a nickname and click Join. Next brings everyone to your next step. On one laptop, project the field, take individual answers on paper or aloud and make the suggested edits yourself.</p>
${steps.map(([title, time, , , notes]) => `<h3>${title} · ${time} min</h3><p>${notes}</p>`).join('')}
<p>The simulator checks the route and final positions. Listen for an ordered plan, a prediction and evidence. The model uses a sliding blade and a spring gate. It does not model tipping or slipping.</p>
<a href="https://education.lego.com/en-us/lessons/prime-competition-ready/mission-ready/">LEGO Education lesson</a>`;

/** The starter reaches the center crates but stops 14 cm short of the target center. */
export function starter() {
  const blocks = [
    { type: 'lab_start', x: 20, y: 24 },
    { type: 'lab_speed', fields: { VALUE: 40 } },
    { type: 'lab_tool_move', fields: { DIR: '-1', AMOUNT: 90, UNIT: 'degrees' } },
    { type: 'lab_move', fields: { DIR: '1', AMOUNT: 30, UNIT: 'cm' } },
  ];
  const stack = blocks.reduceRight<object>(
    (next, b) => ({ ...b, next: { block: next } }),
    blocks.pop()!,
  );
  return { blocks: { languageVersion: 0, blocks: [stack] } };
}
