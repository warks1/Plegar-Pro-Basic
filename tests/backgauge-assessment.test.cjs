'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../fold-kinematics');
const profile={name:'Omega',material:'Acero S235JR',thickness:2,
 segments:[60,85,120,85,60],angles:[90,90,90,90],sequence:[1,2,4,3],
 setup:{machineId:'trumpf-v85',punch:'amada-p-11.101',die:'v16-88',radius:2}};
test('El diagnóstico del tope separa contacto X de posición Z no evaluada',()=>{
 const scene=F.frame(profile,0,.22).scene,a=scene.interferences.backgaugeAssessment;
 assert.equal(a.evaluated,true);
 assert.equal(a.state,'contacto nominal');
 assert.equal(a.xMm,scene.stop.x);
 assert.equal(a.rearEdgeXmm,scene.interferences.backgaugeRearX);
 assert.equal(a.gapMm,0);
 assert.deepEqual(a.contactHeightMm,{top:scene.stop.top,bottom:scene.stop.bottom});
 assert.equal(a.mode,scene.stop.mode);
 assert.equal(a.z.evaluated,false);
 assert.match(a.z.reason,/posición Z/);
});
test('La cota manual y el modo Support quedan identificados en el diagnóstico',()=>{
 const p={...profile,setup:{...profile.setup,backgaugePositionMode:'manual',
  backgaugeX:120,backgaugeMode:'support'}};
 const scene=F.frame(p,0,.22).scene,a=scene.interferences.backgaugeAssessment;
 assert.equal(a.xMm,120);
 assert.equal(a.mode,'support');
 assert.equal(a.source,'general');
 assert.equal(a.z.evaluated,false);
});
test('Durante retirada no se presenta una posición de tope como evaluada',()=>{
 const scene=F.frame(profile,0,.22).scene;
 const scan=require('../interference2d').inspect({...scene,sheetPresented:false});
 assert.equal(scan.evaluated,false);
 assert.equal(scan.backgaugeAssessment.evaluated,false);
 assert.equal(scan.backgaugeAssessment.state,'sheet-not-present');
 assert.equal(scan.backgaugeAssessment.xMm,null);
 assert.equal(scan.backgaugeAssessment.z.evaluated,false);
});
