'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const H=require('../operator-handling.js');
const profile={sequence:[1,2,4,3]};
test('maniobra manual contiene retirada, giro condicional, presentación y confirmación',()=>{
 const plan=H.create(profile,1,{requiresReorientation:true});
 assert.equal(plan.operatorMode,'manual');
 assert.deepEqual(plan.timeline.map(x=>x.id),[
  'release-backgauge','grip-and-support','lift-clear','withdraw','reorient',
  'present','seat-backgauge','operator-confirmation'
 ]);
 assert.equal(plan.sheetTransferSimulated,false);
 assert.equal(plan.gripValidated,false);
 assert.equal(plan.collisionChecked,false);
 assert.equal(plan.safePathProven,false);
 assert.equal(plan.requiresOperatorConfirmation,true);
});
test('omite el giro cuando el operario no necesita reorientar la chapa',()=>{
 const plan=H.create(profile,2);
 assert.equal(plan.timeline.some(x=>x.id==='reorient'),false);
 assert.equal(plan.bend,4);
});
test('fotogramas indican fase manual sin fingir posiciones ni ausencia de colisiones',()=>{
 const plan=H.create(profile,1,{requiresReorientation:true});
 assert.equal(H.at(plan,0).phase,'release-backgauge');
 assert.equal(H.at(plan,.65).phase,'reorient');
 assert.equal(H.at(plan,1).phase,'operator-confirmation');
 for(const t of [0,.25,.65,.85,1]){
  const frame=H.at(plan,t);
  assert.equal(frame.operatorMode,'manual');
  assert.equal(frame.sheetTransferSimulated,false);
  assert.equal(frame.collisionChecked,false);
  assert.equal(frame.safePathProven,false);
 }
});
test('rechaza datos de paso, fases y tiempos inválidos',()=>{
 for(const step of [-1,4,1.5])assert.throws(()=>H.create(profile,step));
 assert.throws(()=>H.create(profile,0,{requiresReorientation:'yes'}));
 assert.throws(()=>H.create(profile,0,{phases:[]}));
 assert.throws(()=>H.create(profile,0,{phases:[['grip','Sujetar',0]]}));
 assert.throws(()=>H.create(profile,0,{phases:[null,['operator-confirmation','Confirmar',1]]}));
 assert.throws(()=>H.create(profile,0,{phases:[['grip','Sujetar',1],['operator-confirmation','Confirmar',1],['grip','Duplicada',1]]}));
 assert.throws(()=>H.create(profile,0,{phases:[['grip','Sujetar',1]]}));
 assert.throws(()=>H.create(profile,0,{phases:[['operator-confirmation','Confirmar',1],['grip','Sujetar',1]]}));
 const plan=H.create(profile,0);
 for(const t of [-.01,1.01,NaN,Infinity])assert.throws(()=>H.at(plan,t));
});
