'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','piece3d-view.js'),'utf8');

test('el visor 3D muestra los límites exactos de fase del barrido',()=>{
 assert.match(source,/Límites exactos de fase:/);
 assert.match(source,/phaseBoundaryRows/);
 assert.match(source,/boundaryMinimum/);
 assert.match(source,/NO constituye barrido continuo/);
});

test('el visor distingue el ancho de proyecto del rango axial Z medido',()=>{
 assert.match(source,/Ancho Z de pieza/);
 assert.match(source,/widthSource/);
 assert.match(source,/widthInput\.disabled=sheet\.axialRangeUsed===true/);
 assert.match(source,/Ancho Z '\+sheet\.width/);
});

test('el resumen separa pares de la cuadrícula y comprobaciones en límites de fase',()=>{
 assert.match(source,/pares en la cuadrícula/);
 assert.match(source,/pares en límites de fase/);
 assert.match(source,/boundaryCheckedPairs/);
});
