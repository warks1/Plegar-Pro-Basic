const {test}=require('node:test');
const assert=require('node:assert/strict');
const P=require('../proximity3d.js');
const T=require('../tooling3d.js');
const M=require('../piece3d.js');
const {scene}=require('../forming2d.js');
const square=(x0,y0,x1,y1)=>[{x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}];
const prism=(x0,y0,x1,y1,z0=0,z1=100)=>({outline:square(x0,y0,x1,y1),z0,z1});
const profile={name:'Ensayo',material:'S235',thickness:2,segments:[60,85,120,85,60],angles:[-90,90,90,-90],sequence:[3,1,4,2],setup:{radius:2,kFactor:.33,punch:'p88-r1',die:'v16-88',backgaugeX:120}};
test('polígonos separados, en contacto y cruzados',()=>{
 assert.equal(P.flatGap(square(0,0,2,2),square(0.5,.5,1,1)),0);
 assert.equal(P.flatGap(square(0,0,2,2),square(2,2,3,3)),0);
 assert.equal(P.flatGap(square(0,0,2,2),square(3,0,4,2)),1);
 assert.equal(P.flatGap(square(0,0,2,2),square(1,-1,1.5,3)),0);
});
test('separación transversal Z impide falsos contactos',()=>{
 assert.equal(P.volumeGap(prism(0,0,2,2,0,20),prism(0,0,2,2,25,30)),5);
 assert.equal(P.volumeGap(prism(0,0,2,2,0,20),prism(3,0,4,2,24,30)),Math.hypot(1,4));
 assert.equal(P.volumeGap(prism(0,0,2,2),prism(0,0,2,2)),0);
});
test('extremo recto y esquina degenerada se manejan sin NaN',()=>{
 assert.ok(P.flatGap(square(0,0,1,1),square(100,100,101,101))>100);
 assert.throws(()=>P.flatGap([{x:0,y:0}],square(0,0,1,1)));
 assert.throws(()=>P.volumeGap(prism(0,0,1,1,4,4),prism(0,0,1,1)));
});
test('prismas reales de herramienta coinciden con la malla de dibujo',()=>{
 const s=scene(profile,1,.8),sheet=M.build(s,100),d=T.prisms(sheet,s),mesh=T.assemble(sheet,s);
 for(const t of d){
  const ids=new Set(mesh.faces.filter(f=>f.group===t.group).flatMap(f=>f.ids));
  const z=[...ids].map(i=>mesh.vertices[i].z);
  assert.ok(Math.abs(Math.min(...z)-t.z0)<1e-8);
  assert.ok(Math.abs(Math.max(...z)-t.z1)<1e-8);
 }
});
test('ninguna ala anterior no inventa medidas',()=>{
 const s=scene(profile,0,.7),report=P.inspect(M.build(s),s);
 assert.equal(report.evaluatedSegments,0);assert.equal(report.checkedPairs,0);
 assert.equal(report.minimum,null);assert.match(report.verdict,/sin tramos previos/);
});
test('cada segmento completado se examina contra punzón, matriz y tope',()=>{
 const s=scene(profile,3,1),sheet=M.build(s,100),a=P.inspect(sheet,s);
 assert.ok(a.evaluatedSegments>0);
 assert.equal(a.checkedPairs,a.evaluatedSegments*3);
 assert.ok(a.pairs.every((p,i)=>Number.isFinite(p.mm)&&p.mm>=0&&(!i||p.mm>=a.pairs[i-1].mm)));
 assert.equal(a.minimum.mm,a.pairs[0].mm);
 assert.match(a.note,/NO acredita|NO acredita/i);
});
test('prisma de chapa más ancha mantiene las posiciones compartidas',()=>{
 const s=scene(profile,2,1),a=M.build(s,100),b=M.build(s,170);
 const aa=P.inspect(a,s),bb=P.inspect(b,s);
 assert.equal(aa.evaluatedSegments,bb.evaluatedSegments);
 assert.ok(aa.pairs.every((p,i)=>Number.isFinite(bb.pairs[i].mm)));
});
test('parametrización inválida se rechaza',()=>{
 const s=scene(profile,2,.5),m=M.build(s);
 assert.throws(()=>P.inspect(m,s,{nearMm:-1}));
 assert.throws(()=>P.inspect({...m,vertices:[]},s));
 assert.throws(()=>P.inspect(m,{...s,stop:{...s.stop,width:0}}));
});

test('las alas extruidas desde Z máximo usan el intervalo absoluto mínimo-máximo',()=>{
 const mesh={width:320,thickness:2,zOriginMm:1320,zEndMm:1000,
  zMinMm:1000,zMaxMm:1320,segmentStatuses:['completed'],
  vertices:[
   {x:0,y:0,z:1320},{x:0,y:2,z:1320},{x:0,y:0,z:1000},{x:0,y:2,z:1000},
   {x:10,y:0,z:1320},{x:10,y:2,z:1320},{x:10,y:0,z:1000},{x:10,y:2,z:1000}
  ]};
 const strips=P.completedPrisms(mesh);
 assert.equal(strips.length,1);
 assert.equal(strips[0].z0,1000);
 assert.equal(strips[0].z1,1320);
});

test('la banda Z inversa se recupera de los vértices si faltan límites explícitos',()=>{
 const mesh={width:320,thickness:2,zOriginMm:1320,zEndMm:1000,segmentStatuses:['completed'],
  vertices:[
   {x:0,y:0,z:1320},{x:0,y:2,z:1320},{x:0,y:0,z:1000},{x:0,y:2,z:1000},
   {x:10,y:0,z:1320},{x:10,y:2,z:1320},{x:10,y:0,z:1000},{x:10,y:2,z:1000}
  ]};
 const strips=P.completedPrisms(mesh);
 assert.equal(strips[0].z0,1000);
 assert.equal(strips[0].z1,1320);
});

test('una banda Z invertida degenerada o excesiva se rechaza',()=>{
 const mesh={width:320,thickness:2,zOriginMm:1320,zEndMm:1000,
  zMinMm:1320,zMaxMm:1320,segmentStatuses:['completed'],
  vertices:[
   {x:0,y:0,z:1320},{x:0,y:2,z:1320},{x:0,y:0,z:1000},{x:0,y:2,z:1000},
   {x:10,y:0,z:1320},{x:10,y:2,z:1320},{x:10,y:0,z:1000},{x:10,y:2,z:1000}
  ]};
 assert.throws(()=>P.completedPrisms(mesh),/Banda axial Z/);
});

test('el cribado volumétrico da la misma separación para datums Z en bordes opuestos',()=>{
 const forwardScene=scene(profile,3,.8),reverseScene=scene(profile,3,.8);
 forwardScene.machineSetup={...forwardScene.machineSetup,sheetZOriginMm:1000,
  sheetAxialRangeZmm:{minMm:1000,maxMm:1320,sheetZOriginMm:1000}};
 reverseScene.machineSetup={...reverseScene.machineSetup,sheetZOriginMm:1320,
  sheetAxialRangeZmm:{minMm:1000,maxMm:1320,sheetZOriginMm:1320}};
 const forward=M.build(forwardScene,100),reverse=M.build(reverseScene,100);
 assert.equal(forward.zDirection,1);
 assert.equal(reverse.zDirection,-1);
 const a=P.inspect(forward,forwardScene),b=P.inspect(reverse,reverseScene);
 assert.equal(a.checkedPairs,b.checkedPairs);
 assert.deepEqual(b.pairs.map(x=>({segment:x.segment,tool:x.tool,fingerId:x.fingerId,mm:x.mm})),
  a.pairs.map(x=>({segment:x.segment,tool:x.tool,fingerId:x.fingerId,mm:x.mm})));
});

test('una banda Z declarada distinta de los vértices se rechaza',()=>{
 const mesh={width:320,thickness:2,zOriginMm:1320,zEndMm:1000,
  zMinMm:0,zMaxMm:320,segmentStatuses:['completed'],
  vertices:[
   {x:0,y:0,z:1320},{x:0,y:2,z:1320},{x:0,y:0,z:1000},{x:0,y:2,z:1000},
   {x:10,y:0,z:1320},{x:10,y:2,z:1320},{x:10,y:0,z:1000},{x:10,y:2,z:1000}
  ]};
 assert.throws(()=>P.completedPrisms(mesh),/no coincide con los vértices/);
});

test('una coordenada X o Y no finita no se omite como si faltara el segmento',()=>{
 const mesh={width:100,thickness:2,zOriginMm:0,zEndMm:100,zMinMm:0,zMaxMm:100,
  segmentStatuses:['completed'],vertices:[
   {x:0,y:0,z:0},{x:0,y:2,z:0},{x:0,y:0,z:100},{x:0,y:2,z:100},
   {x:10,y:0,z:0},{x:10,y:2,z:0},{x:10,y:0,z:100},{x:10,y:2,z:100}
  ]};
 for(const axis of ['x','y']){
  const invalid=structuredClone(mesh);
  invalid.vertices[0][axis]=NaN;
  assert.throws(()=>P.completedPrisms(invalid),/coordenadas no finitas/);
 }
});
