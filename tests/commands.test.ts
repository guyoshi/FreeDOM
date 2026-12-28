import test from 'node:test';
import assert from 'node:assert/strict';
import {actionCatalogue,validateRecipe} from '../packages/core/events.ts';
import {addStep} from '../packages/core/event-editor.ts';
import type {DraftRecipe} from '../packages/core/event-editor.ts';

const ids=['player','ana'];
test('every command can be added to the only event of a project',()=>{
  for(const action of actionCatalogue()){
    const library:DraftRecipe[]=[{id:'inicio',steps:[]}];
    addStep(library,'inicio',action.id,{entityIds:ids,sceneIds:['outro','este'],attributes:['energia']});
    assert.doesNotThrow(()=>validateRecipe(library[0],ids,library.slice(1)),action.id);
  }
});
test('defaults use what the project has',()=>{
  const library:DraftRecipe[]=[{id:'inicio',steps:[]}];
  const context={entityIds:ids,sceneIds:['outro','este'],attributes:['energia']};
  addStep(library,'inicio','scene.remove',context);addStep(library,'inicio','attribute.change',context);
  assert.equal(library[0].steps[0].targetId,'ana');assert.equal(library[0].steps[1].attribute,'energia');
});
test('a command does not point back at an event that already calls this one',()=>{
  const library:DraftRecipe[]=[{id:'a',steps:[{action:'event.call',recipeId:'b'}]},{id:'b',steps:[]}];
  addStep(library,'b','event.call',{entityIds:ids});
  assert.doesNotThrow(()=>validateRecipe(library[0],ids,library.slice(1)));
});
