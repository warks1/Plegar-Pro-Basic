'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','piece3d-view.js'),'utf8');

test('el visor 3D informa la integridad de longitudes de la pose nominal',()=>{
 assert.match(source,/rigidLengthIntegrity/);
 assert.match(source,/Longitudes de tramos no activos conservadas en la pose nominal/);
 assert.match(source,/ADVERTENCIA: la pose altera longitudes/);
 assert.match(source,/La conservación geométrica no demuestra apoyo, orientación ni recolocación física/);
 assert.match(source,/sheetFaceMirroredForMachine/);
 assert.match(source,/CARA DE MONTAJE NOMINAL VOLTEADA/);
 assert.match(source,/transferencia física aún no simulada/);
});
