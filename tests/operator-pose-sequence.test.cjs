'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Sequence=require('../operator-pose-sequence.js');
const Handling=require('../operator-handling.js');
const profile={sequence:[1,2,4,3]};
const vertices=[[0,0,0],[100,0,0],[100,50,0],[0,50,0]];
const pose={pivot:[0,0,0],axis:[0,0,1],angleDeg:90,translation:[10,20,5]};
function plan(){return Handling.create(profile,1,{requiresReorientation:true});}

test('no inventa giro: antes de reorientar mantiene la geometría original',()=>{
 const result=Sequence.evaluate(plan(),.4,vertices,pose);
 assert.equal(result.phase.phase,'withdraw');
 assert.equal(result.poseApplied,false);
 assert.deepEqual(result.vertices,vertices);
 assert.equal(result.collisionChecked,false);
 assert.equal(result.safePathProven,false);
});

test('sin pose explícita no modifica geometría ni siquiera durante reorientación',()=>{
 const result=Sequence.evaluate(plan(),.6,vertices);
 assert.equal(result.phase.phase,'reorient');
 assert.equal(result.poseApplied,false);
 assert.deepEqual(result.vertices,vertices);
 assert.match(result.status,/pendiente de definición/);
});

test('aplica solo la pose rígida definida por el usuario desde reorientación y la conserva al presentar',()=>{
 const p=plan();
 const during=Sequence.evaluate(p,.6,vertices,pose);
 const after=Sequence.evaluate(p,.9,vertices,pose);
 assert.equal(during.poseApplied,true);
 assert.equal(after.poseApplied,true);
 assert.deepEqual(during.vertices[0],[10,20,5]);
 assert.deepEqual(after.vertices,during.vertices);
 assert.equal(during.collisionChecked,false);
 assert.equal(during.safePathProven,false);
 assert.equal(during.sheetTransferSimulated,false);
 assert.match(during.disclosure,/no calcula la trayectoria/);
});

test('rechaza geometría y definición de pose incompletas',()=>{
 assert.throws(()=>Sequence.evaluate(plan(),.7,[[0,0],[1,0],[0,1]],pose));
 assert.throws(()=>Sequence.evaluate(plan(),.6,vertices,{angleDeg:90}));
});
