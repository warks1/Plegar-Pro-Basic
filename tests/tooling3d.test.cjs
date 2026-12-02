const {test}=require('node:test');
const assert=require('node:assert/strict');
const {scene}=require('../forming2d.js');
const {build,project}=require('../piece3d.js');
const {assemble,extrude}=require('../tooling3d.js');
const profile={name:'Banco 3D',material:'S235',thickness:2,segments:[60,85,120,85,60],angles:[-90,90,90,-90],sequence:[3,1,4,2],setup:{radius:2,kFactor:.33,punch:'p88-r1',die:'v16-88',backgaugeX:120}};
const m=scene(profile,1,.7),sheet=build(m,100),whole=assemble(sheet,m);
test('generic tooling forms separate nondegenerate 3D envelopes',()=>{
 assert.equal(whole.groups.sheet,1);assert.equal(whole.groups.punch,1);assert.equal(whole.groups.die,1);assert.equal(whole.groups.gauge,1);
 for(const group of ['punch','die','gauge'])assert.ok(whole.faces.filter(f=>f.group===group).length>=6);
 assert.ok(whole.vertices.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z)));
});
test('common XYZ system of sheet, punch, V and gauge',()=>{
 const punch=whole.vertices.filter((v,i)=>whole.faces.some(f=>f.group==='punch'&&f.ids.includes(i)));
 assert.ok(punch.some(v=>Math.abs(v.y-m.punchTipY)<.001));
 const die=whole.vertices.filter((v,i)=>whole.faces.some(f=>f.group==='die'&&f.ids.includes(i)));
 assert.ok(die.some(v=>Math.abs(v.y-m.dieDepth)<.001));
 const gauge=whole.vertices.filter((v,i)=>whole.faces.some(f=>f.group==='gauge'&&f.ids.includes(i)));
 assert.ok(gauge.some(v=>Math.abs(v.x-m.stop.x)<.001));
});
test('visibility toggles change geometry without mutating the sheet',()=>{
 const solo=assemble(sheet,m,{punch:false,die:false,gauge:false});
 assert.equal(solo.vertices.length,sheet.vertices.length);
 assert.equal(solo.faces.length,sheet.faces.length);
 assert.deepEqual(sheet.faces.map(f=>f.kind),solo.faces.map(f=>f.kind));
 const punchOnly=assemble(sheet,m,{punch:true,die:false,gauge:false});
 assert.ok(punchOnly.faces.length>solo.faces.length);
 assert.equal(punchOnly.groups.punch,1);assert.equal(punchOnly.groups.die,0);
});
test('changing tool choice changes 3D envelope, not the sheet geometry',()=>{
 const alt=scene({...profile,setup:{...profile.setup,die:'v24-88'}},1,.7);
 const other=assemble(build(alt,100),alt);
 const first=whole.vertices.filter(v=>v.y>5).length;
 const second=other.vertices.filter(v=>v.y>5).length;
 assert.ok(first>0&&second>0);
 assert.notDeepEqual(whole.vertices,other.vertices);
});
test('projected tool colors/groups retain identity and finite coordinates',()=>{
 const image=project(whole,38,24,1);
 for(const group of ['sheet','punch','die','gauge'])assert.ok(image.faces.some(f=>f.group===group));
 assert.ok(image.faces.every(f=>f.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))));
});
test('broken contours and unknown tool parameters are rejected',()=>{
 assert.throws(()=>extrude([{x:0,y:0},{x:1,y:1},{x:2,y:2}],0,100,'punch'));
 assert.throws(()=>extrude([{x:0,y:0},{x:1,y:0},{x:0,y:1}],1,1,'punch'));
 assert.throws(()=>extrude([{x:0,y:0},{x:1,y:0},{x:0,y:1}],0,10,'unknown'));
 assert.throws(()=>assemble(sheet,{...m,toolProfiles:null}));
});

test('mesa y trancha del modelo V85 se recortan en el datum Z real de una chapa desplazada',()=>{
 const V=require('../machine-v85');
 const measuredProfile={...profile,setup:{...profile.setup,machineId:V.id}};
 const shifted=scene(measuredProfile,1,.7);
 shifted.machineSetup={...shifted.machineSetup,sheetZOriginMm:1000,
  sheetAxialRangeZmm:{minMm:1000,maxMm:1320,sheetZOriginMm:1000}};
 const measuredSheet=build(shifted,100);
 assert.equal(measuredSheet.width,320);
 assert.equal(measuredSheet.zOriginMm,1000);
 const parts=require('../tooling3d.js').prisms(measuredSheet,shifted);
 const margin=Math.max(8,Math.min(30,measuredSheet.width*.12));
 for(const group of ['ram','table']){
  const part=parts.find(item=>item.group===group);
  assert.equal(part.renderZ0,1000-margin);
  assert.equal(part.renderZ1,1320+margin);
 }
 for(const group of ['punch','die']){
  const part=parts.find(item=>item.group===group);
  assert.equal(part.z0,1000-margin);
  assert.equal(part.z1,1320+margin);
 }
 const gauge=parts.find(item=>item.group==='gauge');
 const gaugeDepth=Math.max(8,Math.min(26,measuredSheet.width*.16));
 assert.equal(gauge.z0,1160-gaugeDepth/2);
 assert.equal(gauge.z1,1160+gaugeDepth/2);
});

test('la extrusión recortada del V85 conserva coordenadas al orientar la chapa desde Z máximo',()=>{
 const V=require('../machine-v85');
 const measuredProfile={...profile,setup:{...profile.setup,machineId:V.id}};
 const shifted=scene(measuredProfile,1,.7);
 shifted.machineSetup={...shifted.machineSetup,sheetZOriginMm:1320,
  sheetAxialRangeZmm:{minMm:1000,maxMm:1320,sheetZOriginMm:1320}};
 const measuredSheet=build(shifted,100);
 const parts=require('../tooling3d.js').prisms(measuredSheet,shifted);
 const margin=Math.max(8,Math.min(30,measuredSheet.width*.12));
 for(const group of ['ram','table']){
  const part=parts.find(item=>item.group===group);
  assert.equal(part.renderZ0,1000-margin);
  assert.equal(part.renderZ1,1320+margin);
 }
 for(const group of ['punch','die']){
  const part=parts.find(item=>item.group===group);
  assert.equal(part.z0,1000-margin);
  assert.equal(part.z1,1320+margin);
 }
 const gauge=parts.find(item=>item.group==='gauge');
 const gaugeDepth=Math.max(8,Math.min(26,measuredSheet.width*.16));
 assert.equal(gauge.z0,1160-gaugeDepth/2);
 assert.equal(gauge.z1,1160+gaugeDepth/2);
});

test('el conjunto ensamblado V85 mantiene todos los sólidos visibles en la misma banda Z desplazada',()=>{
 const V=require('../machine-v85');
 const measuredProfile={...profile,setup:{...profile.setup,machineId:V.id}};
 const shifted=scene(measuredProfile,1,.7);
 shifted.machineSetup={...shifted.machineSetup,sheetZOriginMm:1000,
  sheetAxialRangeZmm:{minMm:1000,maxMm:1320,sheetZOriginMm:1000}};
 const measuredSheet=build(shifted,100);
 const model=assemble(measuredSheet,shifted);
 const margin=Math.max(8,Math.min(30,measuredSheet.width*.12));
 for(const group of ['punch','die','gauge','table','ram']){
  const ids=new Set(model.faces.filter(face=>face.group===group).flatMap(face=>face.ids));
  const zs=[...ids].map(id=>model.vertices[id].z);
  assert.ok(zs.length>0,group+' sin geometría visible');
  assert.ok(Math.min(...zs)>=1000-margin-1e-8,group+' empieza fuera de banda Z');
  assert.ok(Math.max(...zs)<=1320+margin+1e-8,group+' termina fuera de banda Z');
 }
});

test('el ensamblaje completo conserva la banda Z al iniciar la extrusión desde el borde máximo',()=>{
 const V=require('../machine-v85');
 const measuredProfile={...profile,setup:{...profile.setup,machineId:V.id}};
 const shifted=scene(measuredProfile,1,.7);
 shifted.machineSetup={...shifted.machineSetup,sheetZOriginMm:1320,
  sheetAxialRangeZmm:{minMm:1000,maxMm:1320,sheetZOriginMm:1320}};
 const measuredSheet=build(shifted,100);
 assert.equal(measuredSheet.zDirection,-1);
 const model=assemble(measuredSheet,shifted);
 const margin=Math.max(8,Math.min(30,measuredSheet.width*.12));
 for(const group of ['punch','die','gauge','table','ram']){
  const ids=new Set(model.faces.filter(face=>face.group===group).flatMap(face=>face.ids));
  const zs=[...ids].map(id=>model.vertices[id].z);
  assert.ok(zs.length>0,group+' sin geometría visible');
  assert.ok(Math.min(...zs)>=1000-margin-1e-8,group+' empieza fuera de banda Z');
  assert.ok(Math.max(...zs)<=1320+margin+1e-8,group+' termina fuera de banda Z');
 }
});

test('las envolventes genéricas también respetan el datum Z desplazado',()=>{
 const shifted=scene(profile,1,.7);
 shifted.machineSetup={...shifted.machineSetup,machineId:'generic-press',
  sheetZOriginMm:1000,sheetAxialRangeZmm:{minMm:1000,maxMm:1320,sheetZOriginMm:1000},
  dieHeight:100,tableLeft:120,tableRight:120,ramWidth:2040,ramBottomOffset:155};
 const measuredSheet=build(shifted,100);
 const parts=require('../tooling3d.js').prisms(measuredSheet,shifted);
 for(const part of parts.filter(item=>['table','ram'].includes(item.group))){
  assert.equal(part.z0,970);
  assert.equal(part.z1,1350);
 }
});
