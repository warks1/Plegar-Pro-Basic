'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../fold-kinematics'),Part=require('../piece3d'),Tools=require('../tooling3d'),Proximity=require('../proximity3d'),Sweep=require('../sweep3d');

const fingers=[
 {id:'F1',xCenterMm:350,zMm:300,widthZmm:40,depthXmm:80,retractTravelMm:20},
 {id:'F2',xCenterMm:950,zMm:900,widthZmm:60,depthXmm:85,retractTravelMm:null}
];
const profile={name:'Omega',material:'S235JR',thickness:2,segments:[60,85,120,85,60],
 angles:[90,90,90,90],sequence:[1,2,4,3],
 setup:{machineId:'trumpf-v85',punch:'amada-p-11.101',die:'v16-88',radius:2,
  backgaugeFingers:fingers,fingerLayoutSource:'Medición manual',sheetZOriginMm:250}};

test('La chapa 3D usa el origen Z de máquina introducido por el operario',()=>{
 const scene=F.frame(profile,0,.22).scene,mesh=Part.build(scene,100);
 assert.equal(mesh.zOriginMm,250);
 assert.equal(Math.min(...mesh.vertices.map(v=>v.z)),250);
 assert.equal(Math.max(...mesh.vertices.map(v=>v.z)),350);
});

test('Cada dedo medido se representa como un prisma separado en su posición Z',()=>{
 const scene=F.frame(profile,0,.22).scene,mesh=Part.build(scene,100),prisms=Tools.prisms(mesh,scene);
 const gauges=prisms.filter(p=>p.group==='gauge');
 assert.equal(gauges.length,2);
 assert.deepEqual(gauges.map(p=>p.fingerId),['F1','F2']);
 assert.deepEqual(gauges.map(p=>[p.z0,p.z1]),[[280,320],[870,930]]);
 assert.ok(gauges.every(p=>p.xDatumEvaluated));
 assert.deepEqual(gauges.map(p=>[Math.min(...p.outline.map(v=>v.x)),Math.max(...p.outline.map(v=>v.x))]),[[310,390],[907.5,992.5]]);
 const assessment=scene.interferences.backgaugeAssessment.retractionAssessment;
 assert.equal(assessment.evaluated,false);
 assert.deepEqual(assessment.perFinger.map(f=>[f.id,f.maximumAvailableMm,f.capacityKnown,f.requiredMm]),[['F1',20,true,null],['F2',null,false,null]]);
 assert.ok(gauges.every(p=>p.outline===undefined||Array.isArray(p.outline)));
 const punch=prisms.find(p=>p.group==='punch'),die=prisms.find(p=>p.group==='die');
 assert.deepEqual([punch.z0,punch.z1],[238,362]);
 assert.deepEqual([die.z0,die.z1],[238,362]);
});

test('Sin medidas individuales conserva el proxy genérico y no crea dedos ficticios',()=>{
 const p={...profile,setup:{machineId:'trumpf-v85',punch:'amada-p-11.101',die:'v16-88',radius:2}};
 const scene=F.frame(p,0,.22).scene,mesh=Part.build(scene,100),prisms=Tools.prisms(mesh,scene);
 const gauges=prisms.filter(x=>x.group==='gauge');
 assert.equal(gauges.length,1);
 assert.equal(gauges[0].fingerId,undefined);
 assert.equal(gauges[0].xDatumEvaluated,undefined);
 assert.equal(mesh.zOriginMm,0);
});

test('Las alas previas y las herramientas comparten coordenadas Z de máquina',()=>{
 const scene=F.frame(profile,2,.22).scene,mesh=Part.build(scene,100);
 const strips=Proximity.completedPrisms(mesh);
 assert.ok(strips.length>0);
 assert.ok(strips.every(p=>p.z0===250&&p.z1===350));
 const report=Proximity.inspect(mesh,scene);
 assert.ok(report.checkedPairs>0);
 const fingerPairs=report.pairs.filter(p=>p.tool==='gauge');
 assert.ok(fingerPairs.length>0);
 assert.ok(fingerPairs.every(p=>['F1','F2'].includes(p.fingerId)));
 assert.equal(report.note.includes('NO acredita'),true);
});

test('El barrido discreto conserva el ID del dedo más próximo sin aprobar CNC',()=>{
 const report=Sweep.sample(profile,2,100,{intervals:4});
 assert.equal(report.frames,5);
 assert.equal(report.continuousSweep,false);
 assert.equal(report.cncApproved,false);
 for(const row of report.rows)if(row.minimum?.tool==='gauge')
  assert.ok(['F1','F2'].includes(row.minimum.fingerId));
});
