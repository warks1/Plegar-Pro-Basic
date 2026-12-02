'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../fold-kinematics'),Part=require('../piece3d'),Tools=require('../tooling3d');

const fingers=[
 {id:'F1',zMm:300,widthZmm:40,depthXmm:80,retractTravelMm:20},
 {id:'F2',zMm:900,widthZmm:60,depthXmm:85,retractTravelMm:null}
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
 assert.ok(gauges.every(p=>p.outline===undefined||Array.isArray(p.outline)));
});

test('Sin medidas individuales conserva el proxy genérico y no crea dedos ficticios',()=>{
 const p={...profile,setup:{machineId:'trumpf-v85',punch:'amada-p-11.101',die:'v16-88',radius:2}};
 const scene=F.frame(p,0,.22).scene,mesh=Part.build(scene,100),prisms=Tools.prisms(mesh,scene);
 const gauges=prisms.filter(x=>x.group==='gauge');
 assert.equal(gauges.length,1);
 assert.equal(gauges[0].fingerId,undefined);
 assert.equal(mesh.zOriginMm,0);
});
