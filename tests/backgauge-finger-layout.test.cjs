'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../fold-kinematics'),I=require('../interference2d');
const profile={name:'Omega',material:'Acero S235JR',thickness:2,
 segments:[60,85,120,85,60],angles:[90,90,90,90],sequence:[1,2,4,3],
 setup:{machineId:'trumpf-v85',punch:'amada-p-11.101',die:'v16-88',radius:2}};
test('No inventa número ni posición Z de dedos sin medidas individuales',()=>{
 const scene=F.frame(profile,0,.22).scene;
 const a=scene.interferences.backgaugeAssessment;
 assert.equal(a.fingerSection2dEvaluated,true);
 assert.equal(a.individualFingerLayout.evaluated,false);
 assert.equal(a.individualFingerLayout.count,null);
 assert.equal(a.individualFingerLayout.positionsZmm,null);
 assert.equal(a.retractionAssessment.evaluated,false);
 assert.equal(a.retractionAssessment.required,null);
 assert.equal(a.retractionAssessment.amountMm,null);
 assert.match(a.individualFingerLayout.reason,/número de dedos, separación ni posiciones Z/);
});
test('El layout individual sigue sin evaluarse durante la retirada de chapa',()=>{
 const scene=F.frame(profile,0,.22).scene;
 const a=I.inspect({...scene,sheetPresented:false}).backgaugeAssessment;
 assert.equal(a.evaluated,false);
 assert.equal(a.individualFingerLayout.evaluated,false);
 assert.equal(a.individualFingerLayout.count,null);
 assert.equal(a.retractionAssessment.evaluated,false);
 assert.equal(a.retractionAssessment.required,null);
});
