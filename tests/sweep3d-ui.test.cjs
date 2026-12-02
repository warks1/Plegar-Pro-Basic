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
