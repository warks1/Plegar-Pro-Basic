'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../operator-sheet-pose.js');
const square=[[0,0,0],[100,0,0],[100,50,0],[0,50,0]];
test('transformación rígida mantiene distancias y permite traslado',()=>{
 const out=G.transform(square,{pivot:[0,0,0],axis:[0,0,1],angleDeg:90,translation:[10,20,5]});
 assert.deepEqual(out.vertices[0],[10,20,5]);
 assert.ok(Math.abs(out.vertices[1][0]-10)<1e-9);
 assert.ok(Math.abs(out.vertices[1][1]-120)<1e-9);
 assert.deepEqual(out.bounds,[{min:-40,max:10},{min:20,max:120},{min:5,max:5}]);
 assert.equal(out.units,'mm');
 assert.equal(out.sheetDeformationIncluded,false);
 assert.equal(out.collisionChecked,false);
 assert.equal(out.safePathProven,false);
});
test('giro alrededor del eje no altera longitudes entre vértices',()=>{
 const out=G.transform(square,{pivot:[0,0,0],axis:[0,0,4],angleDeg:37});
 const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 for(let i=0;i<square.length;i++)for(let j=i+1;j<square.length;j++)
  assert.ok(Math.abs(dist(square[i],square[j])-dist(out.vertices[i],out.vertices[j]))<1e-8);
});
test('rechaza geometría, ejes y parámetros inválidos',()=>{
 assert.throws(()=>G.transform([[0,0,0],[1,0,0]],{pivot:[0,0,0],axis:[0,0,1],angleDeg:0}));
 assert.throws(()=>G.transform(square,{pivot:[0,0,0],axis:[0,0,0],angleDeg:0}));
 assert.throws(()=>G.transform(square,{pivot:[0,0],axis:[0,0,1],angleDeg:0}));
 assert.throws(()=>G.transform(square,{pivot:[0,0,0],axis:[0,0,1],angleDeg:NaN}));
});
