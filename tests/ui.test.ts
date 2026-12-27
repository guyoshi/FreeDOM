import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultUi,editUi,themes,uiSchema} from '../packages/core/ui.ts';
import {newGame} from '../packages/core/new-game.ts';
import {validateProject} from '../packages/core/model.ts';
test('default UI and themes are valid and fit in a project',()=>{
  const ui=uiSchema.parse(defaultUi());
  for(const t of Object.values(themes))editUi(ui,[{type:'theme.set',theme:t}]);
  validateProject({...newGame('blank','P',8,8).project,ui});
});
test('commands edit atomically and reject broken results',()=>{
  const ui=defaultUi();
  const next=editUi(ui,[{type:'widget.put',screen:'hud',group:'status',widget:{id:'map',type:'text',text:'{mapa}'}},{type:'widget.move',screen:'hud',widget:'map',by:-9}]);
  assert.equal(next.screens[0].groups[0].widgets[0].id,'map');
  assert.equal(ui.screens[0].groups[0].widgets.length,3);
  assert.throws(()=>editUi(ui,[{type:'screen.remove',screen:'inventory'}]),/inventory/);
  assert.throws(()=>editUi(ui,[{type:'widget.put',screen:'hud',group:'bag',widget:{id:'face',type:'portrait'}}]));
  assert.throws(()=>editUi(ui,[{type:'theme.set',theme:{panel:'url(x)'}}]));
});
