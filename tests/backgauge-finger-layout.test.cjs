'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../fold-kinematics'),I=require('../interference2d'),C=require('../bendcalc');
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

test('Desglosa por dedo las cotas disponibles sin declarar apoyo evaluado',()=>{
 const measuredFingers=[
  {id:'F1',zMm:120,widthZmm:45,depthXmm:80,retractTravelMm:25,xCenterMm:350},
  {id:'F2',zMm:620,widthZmm:null,depthXmm:80,retractTravelMm:25,xCenterMm:null}
 ];
 const setup=C.validateSetup({machineId:'trumpf-v85',punch:'amada-p-11.101',die:'v16-88',radius:2,
  backgaugeFingers:measuredFingers,fingerLayoutSource:'Medición manual en máquina',sheetZOriginMm:0});
 const measuredProfile={name:'Omega',material:'S235JR',thickness:2,segments:[60,85,120,85,60],
  angles:[90,90,90,90],sequence:[1,2,4,3],setup};
 const a=F.frame(measuredProfile,0,.22).scene.interferences.backgaugeAssessment;
 assert.equal(a.individualFingerLayout.evaluated,false);
 assert.equal(a.individualFingerLayout.fullyMeasuredCount,1);
 assert.deepEqual(a.individualFingerLayout.incompleteFingerIds,['F2']);
 assert.deepEqual(a.individualFingerLayout.measurementReadiness[0].missing,[]);
 assert.deepEqual(a.individualFingerLayout.measurementReadiness[1].missing,['widthZmm','xCenterMm']);
 assert.equal(a.supportFootprint.evaluated,false);
 assert.equal(a.retractionAssessment.evaluated,false);
});
