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
test('El diagnóstico distingue sección X/Y del dedo de apoyo físico y Z',()=>{
 const m=F.frame(profile,0,.22).scene;
 const a=m.interferences.backgaugeAssessment;
 assert.equal(a.fingerSection2dEvaluated,true);
 assert.equal(a.fingerSection2dSource,'Pantallas Cybelec del propietario · 29/10/2026');
 assert.equal(a.supportFootprint.evaluated,false);
 assert.match(a.supportFootprint.reason,/superficie real de apoyo/);
 assert.equal(a.z.evaluated,false);
});
test('Si no hay borde a la altura del dedo, X queda como nominal y no evaluada',()=>{
 const scene=F.frame(profile,0,.22).scene;
 const scan=require('../interference2d').inspect({...scene,stop:{...scene.stop,top:10000,bottom:10010}});
 const a=scan.backgaugeAssessment;
 assert.equal(a.evaluated,false);
 assert.equal(a.state,'sin borde a altura del dedo');
 assert.equal(a.xMm,null);
 assert.equal(a.nominalXmm,scene.stop.x);
 assert.equal(a.rearEdgeXmm,null);
 assert.equal(a.gapMm,null);
});

test('Support 2 comprueba asiento de la chapa sobre repisa y no solo contacto X',()=>{
 const V=require('../machine-v85'),I=require('../interference2d');
 const p={...profile,setup:{...profile.setup,backgaugeMode:'support'}};
 const scene=F.frame(p,0,0).scene;
 const a=scene.interferences.backgaugeAssessment;
 assert.equal(a.mode,'support');
 assert.equal(a.supportFootprint.evaluated,false,
  'El asiento 2D no debe fingir una huella axial o reparto de carga Z');
 assert.equal(a.supportSeat2d.evaluated,true);
 assert.equal(a.supportSeat2d.scope,'2D_SECTION_ONLY');
 assert.equal(a.supportSeat2d.seated,true);
 assert.ok(Math.abs(a.supportSeat2d.maxOffsetMm)<=a.supportSeat2d.toleranceMm);
 assert.ok(a.supportSeat2d.overlapMm>=a.supportSeat2d.requiredOverlapMm);
 assert.equal(a.supportSeat2d.verified,false);
 const feature=V.geometry(scene).fingerContact;
 const displaced=I.assessSupportSeat2d(
  [{x:feature.from.x,y:feature.from.y-8},{x:feature.to.x,y:feature.to.y-8}],
  scene.thickness,feature);
 assert.equal(displaced.evaluated,true);
 assert.equal(displaced.seated,false,
  'Una chapa separada de la repisa no debe marcarse como asentada');
 const shortOfWall=I.assessSupportSeat2d([
  {x:feature.from.x,y:feature.from.y-scene.thickness/2},
  {x:feature.to.x-5,y:feature.to.y-scene.thickness/2}
 ],scene.thickness,feature);
 assert.equal(shortOfWall.shelfSeated,true);
 assert.equal(shortOfWall.frontContact2d,false);
 assert.equal(shortOfWall.seated,false,
  'Apoyar en la repisa sin llegar a la contrahuella no es un apoyo Support completo');
});

test('Support 2 advierte si la chapa está separada de la repisa aunque el dedo siga dibujado',()=>{
 const I=require('../interference2d');
 const p={...profile,setup:{...profile.setup,backgaugeMode:'support'}};
 const scene=F.frame(p,0,0).scene;
 const shifted={...scene,assembly:{...scene.assembly,
  contour:scene.assembly.contour.map(point=>({x:point.x,y:point.y-8}))}};
 const assessment=I.inspect(shifted).backgaugeAssessment;
 assert.equal(assessment.supportSeat2d.evaluated,true);
 assert.equal(assessment.supportSeat2d.seated,false);
 assert.ok(I.inspect(shifted).problems.some(x=>x.code==='SUPPORT_NOT_SEATED'));
 assert.equal(assessment.supportSeat2d.verified,false);
});
