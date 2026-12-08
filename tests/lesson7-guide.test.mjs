import test from 'node:test';
import assert from 'node:assert/strict';
import * as Blockly from 'blockly';
import '../src/blocks.ts';
import '../src/lesson7/tool-blocks.ts';
import { lessonSevenGuides } from '../src/lesson7/guide-steps.ts';
import { reference } from '../src/lesson7/guide-programs.ts';
import { checkGuide, guidePreview } from '../src/lesson7/guide-validation.ts';

function load(roots) {
  const workspace=new Blockly.Workspace();
  Blockly.serialization.workspaces.load({blocks:{languageVersion:0,blocks:roots}},workspace);
  return workspace;
}
test('every Lesson 7 programming activity has individually authored, valid Blockly guide steps',()=>{
  assert.deepEqual(Object.keys(lessonSevenGuides).map(Number),[2,4,5,6,7,8,9,10,11]);
  for(const [number,steps] of Object.entries(lessonSevenGuides)){
    const {blocks:{blocks:roots}}=reference(Number(number));
    for(const step of steps){
      assert.ok(step.instruction.includes(step.category),step.name);
      assert.ok(!/procedures_|lab_|serialization|add or configure/i.test(step.instruction));
      const preview=load([guidePreview(roots,step)]);
      try{assert.match(checkGuide(preview,roots[step.target.stack],step).message,/^Ready\./,step.instruction);}
      finally{preview.dispose();}
    }
  }
});
test('guide reports missing connections, wrong numbers, and incorrect nested comparison pieces',()=>{
  const roots=reference(2).blocks.blocks,steps=lessonSevenGuides[2];
  const final=steps.find(s=>s.name==='= comparison'&&!s.parts);
  const workspace=load(roots);
  try{
    const definition=workspace.getTopBlocks(false).find(b=>b.type==='procedures_defnoreturn');
    const drive=definition.getInputTargetBlock('STACK');
    const until=drive.getNextBlock().getNextBlock().getNextBlock();
    const comparison=until.getInputTargetBlock('COND');
    const right=comparison.getInputTargetBlock('RIGHT');
    right.setFieldValue(45,'VALUE');
    assert.match(checkGuide(workspace,roots[1],final).message,/Enter 90/);
    right.setFieldValue(90,'VALUE');
    comparison.getInputTargetBlock('LEFT').outputConnection.disconnect();
    assert.match(checkGuide(workspace,roots[1],final).message,/yaw angle.*left/);
    const program=workspace.getTopBlocks(false).find(b=>b.type==='lab_start');
    program.getNextBlock().previousConnection.disconnect();
    assert.match(checkGuide(workspace,roots[0],steps.find(s=>s.name==='Move and Turn')).message,/directly below When program starts/);
  }finally{workspace.dispose();}
});
