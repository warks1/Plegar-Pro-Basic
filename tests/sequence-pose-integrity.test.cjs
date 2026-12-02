'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../forming2d.js');
const Pose=require('../sequence-pose.js');
const part={name:'Omega',material:'S235',thickness:2,segments:[60,85,120,85,60],
 angles:[-90,90,90,-90],sequence:[1,2,4,3],
 setup:{radius:2,kFactor:.33,punch:'p88-r1',die:'v16-88',backgaugeX:120}};

test('la pose conserva las longitudes de los tramos no adyacentes al pliegue activo',()=>{
 for(let step=0;step<part.sequence.length;step++){
  const scene=G.scene(part,step,.63),pose=Pose.assemble(part,step,.63,scene);
  assert.equal(pose.segmentIntegrity.length,part.segments.length);
  assert.equal(pose.rigidLengthIntegrity,true);
  for(const item of pose.segmentIntegrity){
   assert.ok(Number.isFinite(item.actualMm));
   assert.ok(Number.isFinite(item.errorMm));
   if(item.activeAdjacent)assert.equal(item.status,'TRANSICION_AL_PLIEGUE_ACTIVO');
   else{
    assert.equal(item.status,'LONGITUD_CONSERVADA');
    assert.ok(Math.abs(item.errorMm)<=1e-5);
   }
  }
 }
});

test('la pose respeta el orden Omega 1-2-4-3 al marcar pliegues completados',()=>{
 const expected=[[ ],[1],[1,2],[1,2,4]];
 for(let step=0;step<part.sequence.length;step++){
  const scene=G.scene(part,step,.5),pose=Pose.assemble(part,step,.5,scene);
  assert.deepEqual(pose.completed,expected[step]);
  assert.equal(pose.pending,part.angles.length-step-1);
  for(const bend of pose.hinges){
   assert.equal(bend.status,expected[step].includes(bend.bend)?'realizado':'pendiente');
  }
 }
});

test('la auditoría no declara validez física ni aprobación CNC',()=>{
 const scene=G.scene(part,2,.5),pose=Pose.assemble(part,2,.5,scene);
 assert.equal(pose.physicallyRepositioned,false);
 assert.equal(pose.rigidLengthIntegrity,true);
 assert.match(pose.note,/no anima ni valida la recolocación física/);
});

test('la pose rechaza índices, progreso y perfiles inconsistentes antes de construir geometría',()=>{
 const scene=G.scene(part,0,.5);
 assert.throws(()=>Pose.assemble(part,-1,.5,scene),/Paso de secuencia/);
 assert.throws(()=>Pose.assemble(part,4,.5,scene),/Paso de secuencia/);
 assert.throws(()=>Pose.assemble(part,0,-.01,scene),/Progreso/);
 assert.throws(()=>Pose.assemble(part,0,1.01,scene),/Progreso/);
 assert.throws(()=>Pose.assemble({...part,sequence:[1,1,4,3]},0,.5,scene),/una sola vez/);
 assert.throws(()=>Pose.assemble({...part,segments:[60,85]},0,.5,scene),/Perfil incompleto/);
 assert.throws(()=>Pose.assemble({...part,segments:[60,85,0,85,60]},0,.5,scene),/longitudes/);
 assert.throws(()=>Pose.assemble(part,0,.5,{...scene,center:{x:NaN,y:0}}),/Escena incompleta/);
});
