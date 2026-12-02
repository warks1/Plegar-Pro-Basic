'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../forming2d.js');
const Pose=require('../sequence-pose.js');
const part={name:'Omega',material:'S235',thickness:2,segments:[60,85,120,85,60],
 angles:[-90,90,90,-90],sequence:[1,2,4,3],
 setup:{radius:2,kFactor:.33,punch:'p88-r1',die:'v16-88',backgaugeX:120}};

const heading=(a,b)=>Math.atan2(-(b.y-a.y),b.x-a.x)*180/Math.PI;
const delta=(a,b)=>((b-a+540)%360)-180;
function directions(scene){
 const left=scene.assembly.left.items.slice().reverse().map(e=>heading(e.to,e.from));
 const activeLeft=heading(scene.wingLeft,scene.tangentLeft);
 const activeRight=heading(scene.tangentRight,scene.wingRight);
 const right=scene.assembly.right.items.map(e=>heading(e.from,e.to));
 return [...left,activeLeft,activeRight,...right];
}
test('dirección firmada de cada ala coincide con el plano en L, U, Z y Omega',()=>{
 const samples=[
  {segments:[80,60],angles:[90],sequence:[1]},
  {segments:[55,100,55],angles:[90,90],sequence:[1,2]},
  {segments:[70,65,70],angles:[90,-90],sequence:[1,2]},
  {segments:[60,85,120,85,60],angles:[-90,90,90,-90],sequence:[1,2,4,3]},
  {segments:[60,85,120,85,60],angles:[-90,90,90,-90],sequence:[3,1,4,2]}
 ];
 for(const sample of samples){
  const piece={...sample,name:'Dirección firmada',material:'S235',thickness:2,
   setup:{radius:2,kFactor:.33,punch:'p88-r1',die:'v16-88',backgaugeX:120}};
  for(let step=0;step<piece.sequence.length;step++)for(const progress of [0,.25,.5,.75,1]){
   const scene=G.scene(piece,step,progress),pose=Pose.assemble(piece,step,progress,scene);
   const vectors=directions({...scene,assembly:pose});
   assert.equal(vectors.length,piece.segments.length,piece.name);
   const active=piece.sequence[step],completed=new Set(piece.sequence.slice(0,step));
   for(let i=0;i<piece.angles.length;i++){
    const expected=i+1===active?piece.angles[i]*progress:completed.has(i+1)?piece.angles[i]:0;
    const local=delta(vectors[i],vectors[i+1]);
    // La tangencia de la sección se redondea a micras y se muestrea en arco;
    // 0,5° admite pequeñas diferencias de tangencia muestreada sin ocultar inversiones de 90°/180°.
    assert.ok(Math.abs(delta(local,expected*scene.mountSign))<.5,
     piece.name+' B'+(i+1)+' paso '+(step+1)+' progreso '+progress+
     ': local '+local+' esperado '+expected*scene.mountSign);
   }
  }
 }
});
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
 assert.equal(pose.mountSign,-1);
 assert.equal(pose.sheetFaceMirroredForMachine,true);
 assert.match(pose.note,/[Nn]o anima ni valida la recolocación física/);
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
