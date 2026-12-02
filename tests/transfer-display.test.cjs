'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const view=fs.readFileSync(require.resolve('../forming2d-view.js'),'utf8');
test('La simulación 2D presenta el motivo de transferencia física no evaluada',()=>{
 assert.match(view,/motion\?\.sheetTransferAssessment/);
 assert.match(view,/TRANSFERENCIA:/);
 assert.match(view,/NO EVALUADA; NO SE AUTORIZA COMO MANIOBRA FÍSICA/);
 assert.match(view,/transfer\.reason/);
});

test('El plano firmado negativo no sustituye la escena de máquina durante retirada X',()=>{
 const view3d=fs.readFileSync(require.resolve('../piece3d-view.js'),'utf8');
 assert.match(view,/m\.sheetPresented!==false/);
 assert.match(view3d,/s\.sheetPresented!==false/);
});
