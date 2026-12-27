import {actionCatalogue} from '../packages/core/events.ts';
console.log(JSON.stringify({version:1,actions:actionCatalogue()},null,2));
