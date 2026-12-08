import * as Blockly from 'blockly';
Blockly.defineBlocksWithJsonArray([
  {type:'lab_tool_speed',message0:'motor D set speed to %1 %%',args0:[{type:'field_number',name:'VALUE',value:50,min:0,max:100}],previousStatement:null,nextStatement:null,colour:173},
  {type:'lab_tool_move',message0:'motor D run %1 for %2 %3',args0:[{type:'field_dropdown',name:'DIR',options:[['counterclockwise','-1'],['clockwise','1']]},{type:'field_number',name:'AMOUNT',value:1,min:0,max:720},{type:'field_dropdown',name:'UNIT',options:[['seconds','seconds'],['degrees','degrees']]}],previousStatement:null,nextStatement:null,colour:173},
  {type:'lab_beep',message0:'play beep %1 for %2 seconds',args0:[{type:'field_number',name:'NOTE',value:60,min:24,max:96},{type:'field_number',name:'SECONDS',value:.2,min:.05,max:8}],previousStatement:null,nextStatement:null,colour:173},
]);

