export type ModelAnswers = { prediction: string; observation: string; reflection: string };
const model = (prediction: string, observation: string, reflection: string): ModelAnswers => ({ prediction, observation, reflection });

export const lessonFiveAnswers = [
  [
    ...['1.45', '0.72', '0.36'].map((time, index) => model(
      index === 0 ? 'On the orange target. It is 20 cm ahead, and the robot moves 20 cm straight forward.' :
        'Less time. Doubling the speed halves the travel time for the same 20 cm move.',
      `The robot’s center lines up with the orange target. **Run time** reads ${time} s.`,
      `${time} s. The center stopped on the orange target.`)),
  ],
  [
    ...[[20, 20], [10, 10], [30, 30], [30, 10]].map(([out, back]) => {
      const offset = out - back;
      const position = offset ? `${offset} cm ahead of the start` : 'at the start';
      return model(
        `The center will stop ${position}. ${out} cm − ${back} cm = ${offset} cm of forward displacement.`,
        `The robot changes to reverse ${out} cm ahead of the start. It stops ${position}, and **Distance** reads ${out + back}.0 cm.`,
        `**Distance**: ${out + back}.0 cm (${out} cm + ${back} cm). The robot stopped ${position}.`);
    }),
    model('No. Doubling the speed changes how long the move takes. The **Move** block still tells it to travel 20 cm.',
      'In **Top** view, the robot’s center lines up with the center of the orange target.',
      'Yes. Speed: 25%. Distance: 20.0 cm.'),
  ],
  [
    ...[
      ['Straight', '0.0', 'Both wheels turn forward at the same speed.'],
      ['Curve right', '+113.1', 'The right wheel moves forward more slowly than the left.'],
      ['Curve left', '−113.1', 'The left wheel moves forward more slowly than the right.'],
      ['Curve right', '−133.8', 'The right wheel stops while the left turns forward. The right turn passes +180°, so the yaw display wraps.'],
      ['Curve left', '+133.8', 'The left wheel stops while the right turns forward. The left turn passes −180°, so the yaw display wraps.'],
      ['Spin right', '+92.3', 'The wheels turn equally fast in opposite directions, so the center stays put. The heading makes a full revolution and continues, so the final reading is wrapped.'],
      ['Spin left', '−92.3', 'The wheels turn equally fast in opposite directions, so the center stays put. The heading makes a full revolution and continues, so the final reading is wrapped.'],
    ].map(([path, yaw, why]) => model(
      `${path}. ${why}`,
      `${path}. The final **Yaw angle** reads ${yaw}°.`,
      `${path}. Final yaw: ${yaw}°.`)),
  ],
  [
    ...[45, 90, 135, -90, null, null, 90].map((target, index) => {
      if (target === null) {
        const yaw = index === 4 ? '90.5' : '45.2';
        const rate = index === 4 ? '226.2' : '113.1';
        return model(
          `About +${yaw}°. The robot turns right at about ${rate}° per second for 0.4 seconds.`,
          `The center stays still. The heading arrow turns right and **Yaw angle** reads +${yaw}°.`,
          `Final yaw: +${yaw}°. Compared with the model prediction of +${yaw}°, the difference is 0.0°. For a different estimate, subtract it from the measured angle and report the absolute difference.`);
      }
      const yaw = target < 0 ? '−' + Math.abs(target) : '+' + target;
      return model(
        'No. At steering ±100 the wheels spin equally fast in opposite directions, so the base pivots about its center.',
        `The center stays in place. The heading arrow turns ${target < 0 ? 'left' : 'right'} and stops at ${yaw}.0°.`,
        `Final yaw: ${yaw}.0°. It stopped 0.0° from the target.`);
    }),
  ],
  [
    model('Back at the center of the blue start zone. The 20 cm forward and 20 cm backward moves cancel.',
      'After 1 second, the center travels 20 cm to the orange target, then 20 cm back. The trail curves left next. After the yaw reset, the robot turns right past +90°, then left past 0°.',
      'Right. Final yaw: approximately −3.8°.'),
    model('Less time. The speed is 1.5 times as high, so the same 20 cm takes about two-thirds as long (0.48 s instead of 0.72 s).',
      'The first straight move still reaches the orange target. The full program stops at about 15.85 s.',
      '15.85 s. At the end of the first straight move, the center was on the orange target.'),
    model('No. The **Wait** block delays the move by 1 more second. The **Move** block still sets the distance.',
      'The robot stays still for 2 seconds before the first move. It then reaches the orange target.',
      '24.26 s. Yes, the first straight move reached the orange target.'),
    model('Wider. Steering −25 produces a smaller difference between wheel speeds than steering −40.',
      'The robot returns to the start after the two straight moves, then curves left. The −25 curve is wider than the −40 curve.',
      'Left. The steering value was −25.'),
    model('No. The two drive motors are on A and E. Selecting A and B leaves one of them unselected.',
      'The robot stays at the start, **Distance** reads 0.0 cm, and the simulator reports a motor port error.',
      '0.0 cm. **Set movement motors** caused the fault because it was set to ports A and B.'),
    model('20.0 cm. Ports A and E control both drive wheels, so the robot can complete the requested move.',
      '**Distance** reads 20.0 cm, and the center is on the orange target.',
      'Ports A and E. Observed **Distance**: 20.0 cm.'),
    model('No. At the start, 0° is already less than 90°, so the program goes straight to **Stop moving**.',
      'The heading arrow stays in its starting direction. The robot stops at 0.0°.',
      '0.0°. Yes, the comparison was already true at 0° because 0 < 90.'),
    model('Larger. **Yaw angle > 90** is false at 0° and only becomes true after the right turn passes 90°.',
      'Yaw starts at 0.0°. The heading arrow turns right, and the motors stop at about +90.5°.',
      'About +90.5°. At 0°, the comparison 0 > 90 is false, so **Wait until** holds the program while the wheels keep turning.'),
  ],
];

export const lessonSixAnswers = [
  [
    model('No. Neither wheel will turn because the setup blocks configure the motors but do not command movement.',
      'Neither drive wheel turns. **Distance** stays at 0.0 cm.',
      'No. Add the **Move** block from [[Movement]], select **forward**, and enter a distance in cm.'),
    model('On the 50 cm line. The robot starts at the 0 cm line and moves 50 cm straight ahead.',
      'The center stops on the 50 cm line. **Distance** reads 50.0 cm.',
      '50.0 cm. The center stopped on the 50 cm line.'),
    model('55.26 cm. 2 rotations × 27.63 cm per rotation = 55.26 cm.',
      '**Distance** displays 55.3 cm (rounded from 55.26 cm). The center stops past the 50 cm line.',
      '5.26 cm past the line. 55.26 cm − 50.00 cm = 5.26 cm.'),
  ],
  [
    model('No. **Define Forward** stores a move, but **When program starts** never calls it.',
      'The robot stays at the start. **Distance** reads 0.0 cm.',
      '0.0 cm. Add a **Forward** call from [[My Blocks]] under **When program starts**.'),
    ...[[1, '55.26', '55.3'], [2, '110.52', '110.5'], [3, '165.78', '165.8']].map(([calls, exact, display]) => model(
      `${exact} cm. ${calls} × 2 rotations × 27.63 cm per rotation = ${exact} cm.`,
      `**Move** runs ${calls} ×. **Distance** displays ${display} cm, rounded from ${exact} cm.`,
      `${display} cm on the display. The **Move** block ran ${calls} ×.`)),
    model('82.89 cm. 3 calls × 1 rotation per call × 27.63 cm per rotation = 82.89 cm.',
      'After the third call, **Distance** displays 82.9 cm.',
      '1 block. Edit **Move** inside **Define Forward**. All three calls use the same definition.'),
    model('**ShortForward**. Blockly updates the linked call when its definition is renamed.',
      'The connected call now reads **ShortForward**. The final **Distance** display shows 27.6 cm, rounded from 27.63 cm.',
      '**ShortForward**. Final **Distance**: 27.6 cm.'),
  ],
  [
    model('After pressing the **Right hub button**. **Run** executes the setup only, and **When right hub button pressed** calls **Forward**.',
      '**Distance** after Run: 0.0 cm. After Right: 55.3 cm (2 × 27.63 cm = 55.26 cm before rounding).',
      'After Run: 0.0 cm. After Right: 55.3 cm. The block above **Forward** is **When right hub button pressed**.'),
    model('Behind the 0 cm line. The **Left hub button** moves the robot straight backward.',
      'The center stops about 55.26 cm behind the 0 cm line. **Distance** reads 55.3 cm.',
      'Behind the 0 cm line. **Distance**: 55.3 cm.'),
    model('At the 0 cm line. The 2 forward rotations and 2 backward rotations cancel in position.',
      'The robot returns to the 0 cm line. **Distance** displays 110.5 cm, rounded from 110.52 cm.',
      '110.5 cm. **Distance** adds both trips: 55.26 cm forward + 55.26 cm backward = 110.52 cm before rounding.'),
    model('27.63 cm ahead of the 0 cm line. (2 − 1) rotations × 27.63 cm per rotation = 27.63 cm.',
      'The center remains ahead of the 0 cm line by 1 rotation. The total path is 82.89 cm, so **Distance** displays 82.9 cm.',
      'Ahead of the 0 cm line by 27.63 cm. 2 × 27.63 cm − 1 × 27.63 cm = 27.63 cm.'),
    model('2 presses. 50 cm ÷ 25 cm per press = 2.',
      '**Distance** after the first Right press: 25.0 cm. After the second: 50.0 cm.',
      'First: 25.0 cm. Second: 50.0 cm. **When right hub button pressed** runs each time.'),
  ],
  [
    model('Turn in place. At steering +100 the wheels turn equally fast in opposite directions.',
      'The center stays still. The heading rotates right and **Yaw angle** reads +90.0° when the motors stop.',
      '+90.0°. **Set yaw angle to 0** uses the heading the robot is facing when that block runs, just before this turn.'),
    model('On the 50 cm line. **Forward** finishes the 50 cm move before **TurnRight** begins.',
      'The center reaches the 50 cm line and stays there as the robot turns right.',
      '**Forward** is the first call. Final **Distance**: 50.0 cm.'),
    model('An L shape. The two straight segments meet at a right angle (90°).',
      'The green trail has two 50 cm segments. The first right turn makes the corner between them.',
      '2 straight segments. The **TurnRight** call changes the robot’s direction.'),
    model('Final position: yes. Final heading: yes. The four sides return the center to the start, and 4 × 90° = 360°.',
      'The center returns to its starting point on the 0 cm line. The heading arrow points the same way as it did before Run.',
      'The robot finished at its starting point on the 0 cm line. Without the fourth call, the shortest turn from the original heading to the final heading would be 90° left.'),
    model('200 cm and 4 right turns. 4 × 50 cm = 200 cm, and each repeat runs one right turn.',
      'The robot traces a square with four 50 cm sides. **Distance** reads 200.0 cm.',
      '1. **Forward**. 2. **TurnRight**. Final **Distance**: 200.0 cm.'),
    model('At its starting point on the 0 cm line. Four 50 cm sides with right-angle corners make a closed square.',
      'The green trail ends where it began, on the 0 cm line.',
      '**TurnRight**. The repeat runs that call 4 times.'),
    model('4 straight segments change. Each will be 25 cm because each side uses the same **Forward** definition.',
      'The trail has four 25 cm sides, and **Distance** reads 100.0 cm.',
      'I changed **Move** inside **Define Forward** to 25 cm. Every side uses this same definition, so all four sides change.'),
  ],
  [
    model('50 cm. Selecting cm lets you enter the distance between the lines directly.',
      'The center stops on the 50 cm line and **Distance** reads 50.0 cm.',
      '50.0 cm. The marker separation is already in cm, so no conversion from wheel rotations is needed.'),
    model('Final line: 0 cm. Total **Distance**: 100 cm. The two moves cancel in position, and 50 cm + 50 cm = 100 cm of travel.',
      'The robot follows the same straight line back and stops on the 0 cm line. **Distance** reads 100.0 cm.',
      '**Define ToNearMarker** moves backward. Final line: 0 cm. Final **Distance**: 100.0 cm.'),
    model('50 cm, 25 cm, 50 cm, 25 cm. Each repetition runs the longer move first.',
      'The opposite long sides each measure 50 cm, and the opposite short sides each measure 25 cm. **Distance** reads 150.0 cm.',
      'Each repetition runs **LongSide** once and **ShortSide** once. That gives 2 straight segments per repetition, so 2 × 2 = 4 segments.'),
    model('50 cm, 35 cm, 50 cm, 35 cm. Each repeat uses the new **ShortSide** distance once.',
      'The two **ShortSide** segments are 35 cm each. The two **LongSide** segments are 50 cm each.',
      '170 cm (2 × 50 cm + 2 × 35 cm). I changed **Define ShortSide**, which affects 2 segments.'),
    model('0.0 cm. With **Forward** disconnected, Run configures the motors without calling the move.',
      'Disconnected: **Distance** reads 0.0 cm. Reconnected: it reads 50.0 cm.',
      'I reconnected the **Forward** call under **When program starts**. **Distance** was 0.0 cm before reconnecting and 50.0 cm after.'),
    model('Left, through 270°. Steering −100 makes yaw decrease. After yaw wraps at −180°, continuing left brings the signed display to +90°.',
      'Steering −100 makes a 270° left turn. Steering +100 makes a 90° right turn. The center stays still and both finish at the same displayed yaw, +90.0°.',
      '+100 reaches the target with less rotation. −100: 270° left. +100: 90° right.'),
  ],
];

export const lessonFiveRunBehaviors = [
  [25, 50, 100].map(speed => `The robot drives straight forward at ${speed}% speed and stops on the orange target.`),
  [...[[20, 20], [10, 10], [30, 30], [30, 10]].map(([out, back]) =>
    `It waits 1 second, drives forward ${out} cm, then backs up ${back} cm and stops.`),
    'It drives forward at 25% speed and stops with its center on the orange target.'],
  [
    'Both wheels turn forward together, so the robot drives straight.',
    'The right wheel turns more slowly, so the robot follows a right curve.',
    'The left wheel turns more slowly, so the robot follows a left curve.',
    'The right wheel stays still and the robot curves right around it.',
    'The left wheel stays still and the robot curves left around it.',
    'The wheels turn in opposite directions. The robot spins right without moving its center.',
    'The wheels turn in opposite directions. The robot spins left without moving its center.',
  ],
  [
    ...[45, 90, 135].map(angle => `The robot pivots right and stops when yaw reaches +${angle}°.`),
    'The robot pivots left and stops when yaw reaches −90°.',
    'The robot pivots right at 50% speed and stops when the 0.4-second wait ends.',
    'The robot pivots right at 25% speed and stops when the 0.4-second wait ends.',
    'The robot pivots right at 25% speed and stops when yaw reaches +90°.',
  ],
  [
    'It waits, drives out and back, curves left, then turns right and left using yaw.',
    'It follows the same sequence at 75% speed and finishes sooner.',
    'It stays still during the longer opening wait, then follows the original driving sequence.',
    'It drives out and back, follows a wider left curve, then performs both yaw-controlled turns.',
    'It stays at the start and reports a port error when it reaches the Move block.',
    'It drives straight forward and stops on the orange target.',
    'It stops immediately because the yaw comparison is already true.',
    'It pivots right until yaw goes past +90°, then stops.',
  ],
];

export const lessonSixRunBehaviors = [
  ['The program sets up the motors. The robot stays still.',
    'The robot drives straight and stops with its center on the 50 cm line.',
    'The robot moves forward two rotations and stops past the 50 cm line.'],
  ['Run configures the motors. The Forward definition has no call, so the robot stays still.',
    ...[1, 2, 3].map(count => `The robot runs the Forward move ${count} ${count === 1 ? 'time' : 'times'} in sequence, traveling two rotations per call.`),
    'The robot runs Forward three times. Each call now moves one rotation.',
    'The renamed ShortForward call runs the same one-rotation move.'],
  ['Run leaves the robot still. Pressing the right hub button runs Forward.',
    'Run leaves the robot still. The left hub button runs Backward and the robot reverses.',
    'The robot moves forward on Right and retraces its route on Left, ending at the start.',
    'The robot moves forward on Right and reverses half that distance on Left, ending ahead of the start.',
    'Each completed right-button press adds one forward move. The robot stops after each press.'],
  ['The robot pivots right on the spot and stops at the target yaw.',
    'The robot drives forward to the 50 cm line, then pivots right.',
    'The robot drives two straight sides with a right turn between them, then pivots right again.',
    'The robot drives four sides and returns to its starting point and heading.',
    'The repeat runs Forward and TurnRight four times, forming a square.',
    'A single Square call runs the complete square route.',
    'The robot makes a smaller square because every Forward call uses the shorter move.'],
  ['The robot drives straight from the 0 cm line to the 50 cm line.',
    'The robot drives to the 50 cm line, then backs up along the same path to the start.',
    'The robot alternates long and short sides with a right turn after each, returning to the start.',
    'The robot drives the wider rectangle. The long sides keep their original length.',
    'The disconnected program stays still. Reconnecting Forward restores the forward move.',
    'The −100 setting takes the long way left. The repaired +100 setting takes the shorter right turn.'],
];
