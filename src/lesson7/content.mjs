export const lessonTitle = 'Time for an Upgrade: Push, Pull & Lift';
export const activities = [
  ['Warm-up quiz', 5], ['Remember My Blocks?', 3], ['My Blocks practice', 4],
  ['Meet the robot tools', 4], ['Motor direction and duration', 6], ['Motor speed', 4],
  ['Motor rotation in degrees', 4], ['Sound and instruction sequence', 4],
  ['Reconstruct the tool-testing program', 5], ['My Blocks for attachments', 5],
  ['Crate transportation mission', 8], ['Final individual assessment', 6],
  ['Reflection and physical building', 2],
];
export const quiz = [
  ['Which part runs your program?', ['Hub', 'Wheel', 'Lift Arm', 'Crate'], 0, 'The Hub runs the program and sends instructions to connected parts.'],
  ['Which part makes an axle turn?', ['Crate', 'Motor', 'Port', 'Color Sensor'], 1, 'A motor turns its axle.'],
  ['Which sensor can tell red from blue?', ['Force Sensor', 'Gyro Sensor', 'Color Sensor', 'Distance Sensor'], 2, 'The Color Sensor can identify colors.'],
  ['Which sensor can tell how far away a wall is?', ['Color Sensor', 'Force Sensor', 'Gyro Sensor', 'Distance Sensor'], 3, 'The Distance Sensor measures the gap to objects.'],
  ['Which sensor measures how hard you press?', ['Force Sensor', 'Color Sensor', 'Distance Sensor', 'Gyro Sensor'], 0, 'The Force Sensor senses a press and its strength.'],
  ['Where do you plug a motor cable into the Hub?', ['Wheel', 'Port', 'Crate', 'Screen'], 1, 'A port is a socket for a motor or sensor cable.'],
  ['Which sensor helps tell how far the Hub has turned?', ['Color Sensor', 'Force Sensor', 'Gyro Sensor', 'Distance Sensor'], 2, 'The gyro inside the Hub measures rotation.'],
  ['How many lettered ports are on the SPIKE Prime Large Hub?', ['2', '4', '5', '6'], 3, 'The six ports are labeled A through F.'],
  ['Which block runs the same instructions a set number of times?', ['Repeat', 'Beep', 'Stop', 'Set speed'], 0, 'Repeat runs the blocks inside it again.'],
  ['What can a My Block do?', ['Change the shape of the Hub', 'Reuse a group of instructions', 'Add a port', 'Measure color'], 1, 'A My Block gives a name to instructions you can call again.'],
];
const word = (prompt, accepted, explanation, objective) => ({prompt, accepted, explanation, objective});
const number = (prompt, value, unit, explanation, objective) => ({prompt, value, unit, explanation, objective});
export const questions = {
  2: [word('A My Block helps us _____ a group of instructions.', ['reuse','repeat','use again'], 'Give the steps a name so you can call them again.', 'Reuse instructions'), number('How many times does Move and Turn run?',3,'times','There are three calls.','Count calls')],
  3: [word('Which attachment can push a crate?', ['dozer blade','blade','dozer'], 'The flat blade pushes against the crate.', 'Choose a tool'),word('Which attachment can raise an object?', ['lift arm','arm'], 'The Lift Arm raises objects.', 'Choose a tool'),word('What makes a powered tool move?', ['motor','a motor'], 'A motor turns an axle connected to the tool.', 'Identify a motor')],
  4: [word('We control the motor on port _____.',['d','port d'],'The test program uses port D.','Identify a port'),number('How many seconds does the motor run?',1,'s','The duration is one second.','Read duration'),word('The motor moves the _____ instead of driving the wheels.',['tool','attachment','lift arm','arm'],'The tool motor turns the attachment.','Explain attachment control'),word('Reversing makes the motor turn the _____ way.',['opposite','other','reverse'],'It turns the other way.','Compare directions'),word('If the tool moves up, reversing can make it move _____.',['down','downward','downwards'],'The opposite of up is down, within the tool’s travel.','Predict tool direction')],
  5: [number('What is the highest speed tested?',100,'%','100% is the highest setting.','Compare speeds'),number('What is the lowest speed tested?',25,'%','25 is less than 50 and 100.','Compare speeds'),word('For the same time, a faster motor usually turns _____ degrees.',['more','a greater number of'],'It covers more angle in the same time.','Relate speed and rotation')],
  6: [number('How many degrees are in a half turn?',180,'°','A half turn is 360 divided by two.','Read angles'),number('Which turn is larger, 70° or 180°?',180,'°','180 is larger than 70.','Compare angles'),word('The degree setting measures the motor _____.',['shaft','axle','motor shaft'],'It measures the axle, not the body of the robot.','Distinguish shaft and chassis')],
  7: [word('The beep comes _____ the first movement.',['after'],'The first move finishes before the beep starts.','Read a sequence'),number('How many seconds does the beep last?',0.2,'s','The beep block is set to 0.2 seconds.','Read sound duration'),word('The blocks run in _____ from top to bottom.',['order','sequence'],'Each block finishes before the next one runs.','Read a sequence')],
  8: [word('Which port is used in the reference program?',['d','port d'],'Every motor action uses port D.','Identify a port'),number('What speed is set?',100,'%','The first action sets the speed to 100%.','Read speed'),word('Which way does the first move turn?',['counterclockwise','counter clockwise','anticlockwise'],'The first action turns opposite to clock hands.','Identify direction'),number('How long is the first move?',1,'s','The first action lasts one second.','Read duration'),number('How many degrees is the first clockwise move?',70,'°','The block before the beep uses 70°.','Read angles'),word('Does the beep happen before or after the 180° move?',['before'],'The beep sits above the last move.','Read a sequence')],
  9: [word('What kind of block groups several tool commands?',['my block','my blocks','custom block'],'A My Block groups instructions under a name.','Identify reusable code'),word('When you call Lift, what happens to its instructions?',['run','execute','they run','they execute'],'Calling Lift runs the steps inside it.','Explain a call'),word('Why use the same tool My Block twice?',['reuse','reuse instructions','use the same instructions again','avoid repeating code'],'Reusing the block saves writing the same steps again.','Explain reuse')],
  10: [word('Which tool pushes a crate along the floor?',['dozer blade','blade'],'A blade pushes rather than raises.','Choose a mission tool')],
};
questions[11] = [questions[3][0], questions[3][1], questions[8][0], questions[8][2], questions[5][0], questions[8][3], questions[6][0], questions[8][5], questions[9][0], questions[10][0]];
export function grade(question, input) {
  const normalized = String(input).normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ');
  if (question.accepted) return question.accepted.includes(normalized.replace(/[.!?]$/, ''));
  const parsed = normalized.match(/^([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*([a-z%°]*)$/);
  if (!parsed) return false;
  const units = {'s':['s','sec','second','seconds'],'°':['°','deg','degree','degrees'],'%':['%','percent'],times:['time','times']};
  return (!parsed[2] || units[question.unit]?.includes(parsed[2])) && Math.abs(Number(parsed[1])-question.value) <= (question.tolerance ?? 1e-8);
}
