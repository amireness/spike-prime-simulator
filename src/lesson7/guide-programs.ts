import type { GuideBlock as Block } from './guide-validation.ts';

const speed=(value:number)=>({type:'lab_tool_speed',fields:{VALUE:value}});
const move=(direction:number,amount:number,unit='degrees')=>({type:'lab_tool_move',fields:{DIR:String(direction),AMOUNT:amount,UNIT:unit}});
const drive=(amount:number)=>({type:'lab_move',fields:{DIR:'1',AMOUNT:amount,UNIT:'cm'}});
const beep={type:'lab_beep',fields:{NOTE:60,SECONDS:.2}};

const chain=(items:Block[])=>items.reduceRight<Block|undefined>((next,block)=>next?{...block,next:{block:next}}:block,undefined);
const call=(name:string):Block=>({type:'procedures_callnoreturn',fields:{NAME:name},extraState:{name}});
const define=(name:string,items:Block[]):Block=>({type:'procedures_defnoreturn',fields:{NAME:name},inputs:{STACK:{block:chain(items)}},x:380,y:25});
export const reference=(index:number)=>{
  const turn:Block[]=[{type:'lab_zero'},{type:'lab_drive',fields:{STEER:100}},{type:'lab_until',inputs:{COND:{block:{type:'lab_eq',inputs:{LEFT:{block:{type:'lab_yaw'}},RIGHT:{shadow:{type:'lab_number',fields:{VALUE:90}}}}}}}},{type:'lab_stop'}];
  const programs:Record<number,Block[]>={2:[call('Move and Turn'),call('Move and Turn'),call('Move and Turn')],4:[speed(50),move(-1,1,'seconds'),move(1,1,'seconds')],5:[speed(25),move(-1,1,'seconds'),speed(50),move(-1,1,'seconds'),speed(100),move(-1,1,'seconds')],6:[speed(50),move(-1,70),move(-1,180)],7:[move(-1,70),beep,move(1,70)],8:[speed(100),move(-1,1,'seconds'),move(1,70),beep,move(1,180)],9:[call('Lift')],10:[call('Push crate')],11:[speed(100),move(-1,1,'seconds'),move(1,70),beep,move(1,180)]};
  const definitions:Record<number,Block>={2:define('Move and Turn',[drive(20),...turn]),9:define('Lift',[speed(50),move(-1,90)]),10:define('Push crate',[drive(44)])};
  return {blocks:{languageVersion:0,blocks:[{...chain([{type:'lab_start'},...(programs[index]??[])]),x:32,y:25},...(definitions[index]?[definitions[index]]:[])]}};
};
