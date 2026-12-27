import {moduleCatalogue} from '../packages/core/modules.ts';
console.log(JSON.stringify({version:1,profile3dAvailable:false,modules:moduleCatalogue()},null,2));
