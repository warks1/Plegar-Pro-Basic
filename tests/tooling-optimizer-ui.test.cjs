'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('La vista de producción carga y presenta el agrupador de preparación de útiles',()=>{
 const index=fs.readFileSync(require.resolve('../index.html'),'utf8');
 const view=fs.readFileSync(require.resolve('../production-view.js'),'utf8');
 assert.match(index,/<script src="tooling-optimizer\.js" defer><\/script>/);
 assert.match(view,/data-tooling-form/);
 assert.match(view,/data-tooling-add/);
 assert.match(view,/data-tooling-current-punch/);
 assert.match(view,/PlegarToolingOptimizer\.optimize/);
 assert.match(view,/PlegarToolingOptimizer\.html/);
});
