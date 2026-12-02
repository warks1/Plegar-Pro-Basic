'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const editor=fs.readFileSync(path.join(__dirname,'..','editor2d.js'),'utf8');

test('el bloqueo de secuencia identifica operaciones físicas pendientes',()=>{
 assert.match(editor,/const pendingPhysical=\[\.\.\.new Map\(/);
 assert.match(editor,/Operaciones físicas sin evaluar:/);
 assert.match(editor,/pendingPhysical\.join\(', '\)/);
});

test('la aplicación automática sigue deshabilitada sin candidato elegible',()=>{
 assert.match(editor,/b\.disabled=!eligible\|\|eligible\.sequence\.every/);
 assert.match(editor,/transferencia física, cotas o interferencias sin validar/i);
});
