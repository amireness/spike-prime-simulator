import * as Blockly from 'blockly';
import type { GuideStep } from './guide-steps.ts';

export type GuideBlock={type:string;fields?:Record<string,unknown>;next?:{block:GuideBlock};inputs?:Record<string,{block?:GuideBlock;shadow?:GuideBlock}>;extraState?:object;x?:number;y?:number};

function inputShape(block:GuideBlock,parts:GuideStep['parts']) {
  const answer=structuredClone(block);
  const compare=answer.inputs?.COND?.block;
  if(parts==='empty') delete answer.inputs;
  else if(parts==='equals' && compare) compare.inputs={};
  else if(parts==='yaw' && compare?.inputs) delete compare.inputs.RIGHT;
  return answer;
}

export function guidePreview(roots:GuideBlock[], step:GuideStep) {
  const root=structuredClone(roots[step.target.stack]);
  if(!root)throw Error('Missing guide program');
  root.x=10;root.y=10;
  if(!step.target.body && step.target.position===0) {
    delete root.next;
    delete root.inputs;
    return root;
  }
  let item=step.target.body?root.inputs?.STACK.block:root;
  for(let index=0;index<step.target.position;index++) item=item?.next?.block;
  if(!item)throw Error('Missing guide block');
  delete item.next;
  const shaped=inputShape(item,step.parts);
  item.inputs=shaped.inputs;
  return root;
}

export function checkGuide(workspace:Blockly.Workspace,root:GuideBlock,step:GuideStep){
  const rootMatches=workspace.getTopBlocks(false).filter(block=>block.type===root.type &&
    (root.fields?.NAME===undefined || String(block.getFieldValue('NAME'))===root.fields.NAME));
  if(rootMatches.length!==1) return {message:step.target.stack===0?
    'Keep exactly one When program starts block. Find it in Events.':
    'Create one Define '+root.fields?.NAME+' block using My Blocks → Make a My Block.',anchor:null};
  let expected=step.target.body?root.inputs?.STACK.block:root;
  let actual=step.target.body?rootMatches[0].getInputTargetBlock('STACK'):rootMatches[0];
  let anchor:Blockly.Block|null=step.target.body?rootMatches[0]:null;
  for(let offset=0;offset<=step.target.position;offset++){
    if(!expected || !actual || actual.type!==expected.type || !actual.isEnabled())return {message:offset===step.target.position?step.missing:'An earlier block is missing or out of order. Use Previous to check it.',anchor};
    if(Object.entries(expected.fields??{}).some(([key,value])=>String(actual!.getFieldValue(key))!==String(value))){
      return {message:offset===step.target.position?step.fields:'An earlier block has different settings. Use Previous to check it.',anchor:actual};
    }
    if(expected.type==='lab_until'){
      const parts=offset===step.target.position?step.parts:undefined;
      if(parts!=='empty'){
        const compare=actual.getInputTargetBlock('COND');
        if(compare?.type!=='lab_eq')return {message:'Drag the = comparison from Operators into the opening in wait until.',anchor:actual};
        if(parts!=='equals'){
          if(compare.getInputTargetBlock('LEFT')?.type!=='lab_yaw')return {message:'Drag yaw angle from Sensors into the left side of =.',anchor:compare};
          const number=compare.getInputTargetBlock('RIGHT');
          if(parts!=='yaw' && (number?.type!=='lab_number'||Number(number.getFieldValue('VALUE'))!==90))return {message:'Enter 90 in the right box. If it is empty, drag a number from Operators into it first.',anchor:compare};
        }
      }
    }
    if(offset===step.target.position)return {message:'Ready.',anchor:actual};
    anchor=actual;actual=actual.getNextBlock();expected=expected.next?.block;
  }
  return {message:step.missing,anchor};
}
