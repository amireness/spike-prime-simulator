export const steps = [
  [
    'Brainstorm',
    5,
    'Your mission is to rescue two crates and bring them to the drop-off.',
    {
      directions: [
        'Find the robot’s starting spot, the gate and the crates on the field. The green Delivery area is the drop-off.',
        'Imagine giving the robot its first instruction. Where should it go, or what should it do?',
        'Write one sentence about what it should do first and why. Then click Send privately.',
      ],
      hint: 'The latch is the small catch that keeps the gate closed. An actuator makes something move. Here, it raises the robot’s arm to lift the latch.',
      placeholder: 'I think the robot should ___ first because ___.',
    },
    'Point to the gate. Ask “What would happen if we drove now?” Give everyone quiet thinking time. Students type and click Send privately. Expect “Lift the latch first or we hit the gate.” Trace the path between M1 and M2 to crates 2 and 3.',
  ],
  [
    'Write a Plan',
    8,
    'Pseudocode is a list of plain-English instructions.',
    {
      directions: [
        'Trace the route from the robot to the drop-off with your finger.',
        'Write 3–5 lines in your own words. Put one action on each line.',
        'Read your plan in order. Could someone follow it? Then click Send privately.',
      ],
      example: 'Example for parking at a blue line<br>1. Drive to the blue line.<br>2. Turn left.<br>3. Stop.',
      hint: 'What blocks the path? Where should the crates stop?',
      placeholder: '1. First, ...',
    },
    'Click Next to show the plan box. Say “Read your plan like a robot. Is anything missing?” Accept different wording. One plan is lift the latch, go straight past the markers, push the middle pair, stop inside Delivery. Students click Send privately. We test the code, not spelling.',
  ],
  [
    'Build & Test',
    15,
    'Only the current driver edits the shared blocks. Everyone helps plan the next move.',
    {
      directions: [
        'Find the starter blocks. They set speed to 40%, turn Motor D counterclockwise 90° to lift the latch, then drive forward 30 cm.',
        'Driver, click Run mission. Everyone, watch the gate, the markers and where the crates stop. Which check is missing?',
        'Plan how to finish the push. Driver, change the last move or add a Movement block. Click Run mission again and check Delivery.',
      ],
      hint: 'The blade starts 44 cm from the center of Delivery. How far does it still need to go after the first 30 cm?',
      placeholder: '',
    },
    'Click Run mission. Expect three checks and a short delivery. Ask “How much farther?” Choose a driver from the list. Have them click 30, type 44 and press Enter, or snap a forward 14 cm block underneath. Run again. Expect two center crates in Delivery. If the gate blocks you, check motor D direction and angle. Use Restore starter to retry.',
  ],
  [
    'Try Faster',
    7,
    'Can you rescue both crates in less time?',
    {
      directions: [
        'Start with a successful rescue. Pick one change, like a higher movement speed.',
        'Predict aloud. Will the robot finish faster? Will both crates still reach Delivery?',
        'Driver, change just that one setting and click Run again.',
        'Check all four goals. If they pass, compare Latest with Previous. Which time is shorter?',
      ],
      hint: 'Keep the distance the same when testing speed. Only a successful rescue can set a class best.',
      placeholder: '',
    },
    'Say “What should stay the same for a fair test?” Keep the 44 cm route. Change movement speed from 40% to 70% and click Run again. Expect about 2.5 s to 1.6 s with all four checks. Ask why motor time stayed the same. Hand control back to Teacher.',
  ],
  [
    'Reflect',
    5,
    'What did you change, and how did you know it helped?',
    {
      directions: [
        'Name one change your class made to the blocks.',
        'Explain what you saw before and after. Use a run time, a check mark or where the crates stopped.',
        'Write your answer in your own words. Then click Send privately.',
      ],
      hint: '',
      placeholder: 'We changed ___. I could tell it helped because ___.',
    },
    'Ask students to click Send privately. Example “We added 14 cm. Two crates ended in the green zone instead of zero.” Invite volunteers to share. Review Private responses after you stop projecting.',
  ],
] as const;

export const rules =
  'Open the gate. Pass at least one marker without touching that marker. Push two or more crates. Finish with two inside the green zone. Only a complete rescue counts toward class best.';
export const guide = `<p><b>40 minutes · Grades 6–7</b></p>
<p>Copy the student link. Students tap their name to join. Next brings everyone to your next step. On one laptop, project the field, take individual answers on paper or aloud and make the suggested edits yourself.</p>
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
