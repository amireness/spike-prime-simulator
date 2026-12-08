type Target = {stack:number; position:number; body?:boolean};
export type GuideStep = {
  category:string; name:string; instruction:string; missing:string; fields:string; target:Target;
  parts?:'empty'|'equals'|'yaw';
};
const start:GuideStep = {
  category:'Events',name:'When program starts',target:{stack:0,position:0},
  instruction:'Look for the yellow When program starts block already on the workspace. If it is missing, click Events and drag When program starts onto an empty part of the workspace. Leave it by itself at the top. This block has no settings.',
  missing:'Keep exactly one When program starts block in the workspace. Remove any extra copies.',
  fields:'This block has no settings.',
};
const step=(category:string,name:string,target:Target,instruction:string,missing:string,fields='This block has no settings.'):GuideStep=>({category,name,target,instruction,missing,fields});
const main=(position:number):Target=>({stack:0,position});
const inside=(position:number):Target=>({stack:1,position,body:true});
function definition(name:string){
  return step('My Blocks','Make a My Block',{stack:1,position:0},
    'Click My Blocks, then click Make a My Block. Type “'+name+'” and confirm. Leave the new Define '+name+' block by itself beside When program starts. This makes a separate place for its instructions.',
    'Create one Define '+name+' block. Keep it separate from When program starts.','Click its name and enter exactly “'+name+'”.');
}
function call(name:string,position:number,where:string){
  return step('My Blocks',name,main(position),
    'Click My Blocks. Drag the '+name+' block without the word Define. Snap it '+where+'. It has no settings.',
    'Snap a '+name+' call '+where+'. If you only see Make a My Block, create Define '+name+' first.');
}
function drive(amount:number,where:string){
  return step('Movement','move … for …',inside(0),
    'Click Movement. Drag move … for … '+where+'. Choose forward in the first menu. Type '+amount+' in the number box and choose cm in the last menu.',
    'Snap the move block '+where+'.','Choose forward, type '+amount+', and choose cm.');
}
function speed(value:number,target:Target,where:string){
  return step('Tools','motor D set speed to … %',target,
    'Click Tools. Drag motor D set speed to … % and snap it '+where+'. Click its number and type '+value+'. The % is already on the block. Port D is fixed.',
    'Snap motor D set speed to … % '+where+'.','Set the speed number to '+value+'%.');
}
function motor(direction:'clockwise'|'counterclockwise',amount:number,unit:'seconds'|'degrees',target:Target,where:string){
  return step('Tools','motor D run … for …',target,
    'Click Tools. Drag motor D run … for … and snap it '+where+'. Choose '+direction+' in the first menu, type '+amount+' in the number box, and choose '+unit+' in the last menu. Port D is fixed.',
    'Snap motor D run … for … '+where+'.','Choose '+direction+', enter '+amount+', and select '+unit+'.');
}
function sound(position:number,where:string){
  return step('Tools','play beep … for … seconds',main(position),
    'Click Tools. Drag play beep … for … seconds and snap it '+where+'. Type 60 in the first box and 0.2 in the time box. The time is in seconds.',
    'Snap the play beep block '+where+'.','Set the first number to 60 and the time to 0.2 seconds.');
}
const wait=step('Control','wait until',inside(3),'Click Control. Drag wait until and snap it below start moving with steering 100, inside Define Move and Turn. Leave its six-sided opening empty for now.','Snap wait until below start moving with steering 100.');
const compare=step('Operators','= comparison',inside(3),'Click Operators. Drag the comparison with an = sign into the six-sided opening in wait until. Leave both number boxes as they are for now.','Put the = comparison inside wait until. Do not use < or >.');
const yaw=step('Sensors','yaw angle',inside(3),'Click Sensors. Drag yaw angle into the left side of the = comparison. Drop it over the left number box so it replaces that number.','Put yaw angle on the left side of =.');
const angle=step('Operators','= comparison',inside(3),'The = block came from Operators and is already in wait until. Keep yaw angle on the left. Click the number on the right and type 90. This is 90 degrees. If the right box is missing, drag a number block from Operators into it first.','Enter 90 in the right box of =. Keep yaw angle on its left.','Enter 90 degrees on the right of =.');

const referenceSequence=[
  start,speed(100,main(1),'directly below When program starts'),
  motor('counterclockwise',1,'seconds',main(2),'below the 100% speed block'),
  motor('clockwise',70,'degrees',main(3),'below the 1-second counterclockwise move'),
  sound(4,'below the 70-degree clockwise move'),
  motor('clockwise',180,'degrees',main(5),'below play beep 60 for 0.2 seconds'),
];
export const lessonSevenGuides:Record<number,GuideStep[]>={
  2:[start,definition('Move and Turn'),drive(20,'inside the opening in Define Move and Turn'),
    step('Sensors','set yaw angle to 0',inside(1),'Click Sensors. Drag set yaw angle to 0 below move forward for 20 cm, inside Define Move and Turn. It has no settings.','Connect set yaw angle to 0 below the 20 cm move.'),
    step('Movement','start moving with steering …',inside(2),'Click Movement. Drag start moving with steering … below set yaw angle to 0. Click the number and type 100 for a right turn.','Connect start moving with steering … below the yaw reset.','Enter 100 for steering.'),
    {...wait,parts:'empty'},{...compare,parts:'equals'},{...yaw,parts:'yaw'},angle,
    step('Movement','stop moving',inside(4),'Click Movement. Drag stop moving below wait until, inside Define Move and Turn. It has no settings.','Connect stop moving below wait until, inside Define Move and Turn.'),
    call('Move and Turn',1,'directly below When program starts'), call('Move and Turn',2,'below the first Move and Turn call'),call('Move and Turn',3,'below the second Move and Turn call')],
  4:[start,speed(50,main(1),'directly below When program starts'),motor('counterclockwise',1,'seconds',main(2),'below the 50% speed block'),motor('clockwise',1,'seconds',main(3),'below the 1-second counterclockwise move')],
  5:[start,speed(25,main(1),'directly below When program starts'),motor('counterclockwise',1,'seconds',main(2),'below the 25% speed block'),
    speed(50,main(3),'below the first 1-second move'),motor('counterclockwise',1,'seconds',main(4),'below the 50% speed block'),
    speed(100,main(5),'below the second 1-second move'),motor('counterclockwise',1,'seconds',main(6),'below the 100% speed block')],
  6:[start,speed(50,main(1),'directly below When program starts'),motor('counterclockwise',70,'degrees',main(2),'below the 50% speed block'),motor('counterclockwise',180,'degrees',main(3),'below the 70-degree counterclockwise move')],
  7:[start,motor('counterclockwise',70,'degrees',main(1),'directly below When program starts'),sound(2,'below the 70-degree counterclockwise move'),motor('clockwise',70,'degrees',main(3),'below play beep 60 for 0.2 seconds')],
  8:referenceSequence,
  9:[start,definition('Lift'),speed(50,inside(0),'inside the opening in Define Lift'),motor('counterclockwise',90,'degrees',inside(1),'below the 50% speed block inside Define Lift'),call('Lift',1,'directly below When program starts')],
  10:[start,definition('Push crate'),drive(44,'inside the opening in Define Push crate'),call('Push crate',1,'directly below When program starts')],
  11:referenceSequence,
};
