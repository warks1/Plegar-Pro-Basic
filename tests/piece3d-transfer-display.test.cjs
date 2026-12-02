'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const view=fs.readFileSync(require.resolve('../piece3d-view.js'),'utf8');
test('El visor 3D comunica la evaluación de transferencia de chapa en los tres estados',()=>{
 assert.match(view,/f\.sheetTransferAssessment\.reason/);
 assert.match(view,/REPOSICIONAMIENTO DEL TOPE X SIN CHAPA PRESENTADA/);
 assert.match(view,/PLANO 3D FIRMADO/);
 assert.match(view,/NO CNC \/ SIN VERIFICAR/);
});
