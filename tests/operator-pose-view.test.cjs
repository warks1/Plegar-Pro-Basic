'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const view=fs.readFileSync(require.resolve('../piece3d-view.js'),'utf8');
const css=fs.readFileSync(require.resolve('../piece3d.css'),'utf8');

test('la vista 3D ofrece campos explícitos para definir la pose manual en mm',()=>{
 for(const field of ['pivot-x','pivot-y','pivot-z','axis-x','axis-y','axis-z','angle','translation-x','translation-y','translation-z'])
  assert.ok(view.includes('data-p3-pose="'+field+'"'), 'Falta el control '+field);
 assert.match(view,/Aplicar pose confirmada/);
 assert.match(view,/Restablecer pose/);
});

test('la pose solo se aplica con confirmación y desde la fase de reorientación',()=>{
 assert.match(view,/k==='pose-apply'/);
 assert.match(view,/phase\.phase==='reorient'/);
 assert.match(view,/Q\.evaluate\(handlingPlan,c\.operatorProgress/);
 assert.match(view,/c\.manualPoseConfirmed=true/);
 assert.match(view,/c\.manualPose=null;c\.manualPoseConfirmed=false/);
});

test('el resultado se dibuja en un visor independiente sin sustituir la escena de máquina',()=>{
 assert.match(view,/p3-manual-pose-preview/);
 assert.match(view,/p3-pose-stage/);
 assert.match(view,/VISTA INDEPENDIENTE/);
 assert.match(view,/collisionChecked:false/);
 assert.match(view,/safePathProven:false/);
 assert.match(css,/\.p3-pose-stage/);
});
