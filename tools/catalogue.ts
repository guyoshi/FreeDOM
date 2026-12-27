import {actionCatalogue} from '../packages/core/events.ts';
import {triggerCatalogue} from '../packages/core/triggers.ts';
console.log(JSON.stringify({version:1,actions:actionCatalogue(),triggerSchema:triggerCatalogue()},null,2));
