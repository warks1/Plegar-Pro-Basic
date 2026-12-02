'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('Producción lee la misma Agenda, bloquea cambios si no puede leerla y guarda estados validados',()=>{
 const view=fs.readFileSync(require.resolve('../production-view.js'),'utf8');
 assert.match(view,/const KEY='plegar-agenda-v1'/);
 assert.match(view,/Agenda\.importJSON\(raw\)/);
 assert.match(view,/safe=load\(\);render\(\)/);
 assert.match(view,/\+\(!safe\?'disabled':''\)/);
 assert.match(view,/if\(!safe\)\{say\('No se modificarán los datos de Agenda\.'/);
 assert.match(view,/Agenda\.upsert\(rows,\{\.\.\.task,status:el\.value\}\)/);
 assert.match(view,/localStorage\.setItem\(KEY,Agenda\.exportJSON\(next\)\)/);
 assert.match(view,/catch\(error\)\{say\('No se pudo guardar: '\+error\.message,true\);render\(\);\}/);
});
test('Producción escapa los datos del trabajo antes de insertarlos en el HTML',()=>{
 const view=fs.readFileSync(require.resolve('../production-view.js'),'utf8');
 assert.match(view,/const esc=v=>String\(v\?\?''\)\.replace/);
 assert.match(view,/\[t\.title,t\.project,t\.operator,t\.notes\]/);
 assert.match(view,/esc\(t\.title\)/);
 assert.match(view,/esc\(t\.project\|\|'Sin vincular'\)/);
});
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
