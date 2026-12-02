'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../forming2d.js');
const M=require('../piece3d.js');
const part={name:'Z axial',material:'S235',thickness:2,segments:[60,85,120,85,60],
 angles:[-90,90,90,-90],sequence:[1,2,4,3],
 setup:{radius:2,kFactor:.33,punch:'p88-r1',die:'v16-88',backgaugeX:120}};
function withRange(origin,minMm=0,maxMm=320){
 const scene=G.scene(part,0,.5);
 scene.machineSetup={...scene.machineSetup,sheetZOriginMm:origin,
  sheetAxialRangeZmm:{minMm,maxMm,sheetZOriginMm:origin}};
 return scene;
}

test('la malla 3D usa el rango axial Z medido cuando el datum está en el borde mínimo',()=>{
 const mesh=M.build(withRange(0),100);
 assert.equal(mesh.width,320);
 assert.equal(mesh.zOriginMm,0);
 assert.equal(mesh.zEndMm,320);
 assert.equal(mesh.zDirection,1);
 assert.equal(mesh.axialRangeUsed,true);
 assert.equal(mesh.widthSource,'medición axial Z introducida');
 assert.equal(Math.min(...mesh.vertices.map(p=>p.z)),0);
 assert.equal(Math.max(...mesh.vertices.map(p=>p.z)),320);
});

test('la malla respeta la orientación Z cuando el datum está en el borde máximo',()=>{
 const mesh=M.build(withRange(320),100);
 assert.equal(mesh.width,320);
 assert.equal(mesh.zOriginMm,320);
 assert.equal(mesh.zEndMm,0);
 assert.equal(mesh.zDirection,-1);
 assert.equal(mesh.axialRangeUsed,true);
 assert.equal(Math.min(...mesh.vertices.map(p=>p.z)),0);
 assert.equal(Math.max(...mesh.vertices.map(p=>p.z)),320);
});

test('un datum interior no se interpreta como borde medido y conserva el ancho de proyecto',()=>{
 const mesh=M.build(withRange(100),145);
 assert.equal(mesh.width,145);
 assert.equal(mesh.axialRangeUsed,false);
 assert.equal(mesh.axialRangeStatus,'DATUM_NO_COINCIDE_CON_BORDE');
 assert.match(mesh.widthSource,/datum Z no coincide/);
});

test('sin banda axial se mantiene el ancho de proyecto y se etiqueta como no medido',()=>{
 const mesh=M.build(G.scene(part,0,.5),135);
 assert.equal(mesh.width,135);
 assert.equal(mesh.axialRangeUsed,false);
 assert.equal(mesh.axialRangeStatus,'SIN_RANGO_Z');
 assert.match(mesh.source,/ancho de proyecto/);
});

test('un rango axial superior a 5000 mm no desborda el límite de la malla',()=>{
 const mesh=M.build(withRange(0,-3000,3001),175);
 assert.equal(mesh.width,175);
 assert.equal(mesh.axialRangeUsed,false);
 assert.equal(mesh.axialRangeStatus,'RANGO_Z_EXCEDE_MAXIMO');
 assert.match(mesh.widthSource,/supera el límite de 5000 mm/);
 assert.ok(mesh.vertices.every(point=>Math.abs(point.z)<=5000));
});

test('la ayuda de programación explica cuándo se aplica la banda axial al 3D',()=>{
 const fs=require('node:fs');
 const editor=fs.readFileSync(require.resolve('../editor2d.js'),'utf8');
 assert.match(editor,/maxMm−minMm como ancho Z/);
 assert.match(editor,/datum coincide con uno de los dos bordes/);
 assert.match(editor,/rango no supera 5000 mm/);
});

test('un origen de banda Z distinto al datum de chapa no se aplica',()=>{
 const scene=G.scene(part,0,.5);
 scene.machineSetup={...scene.machineSetup,sheetZOriginMm:0,
  sheetAxialRangeZmm:{minMm:100,maxMm:400,sheetZOriginMm:100}};
 const mesh=M.build(scene,150);
 assert.equal(mesh.width,150);
 assert.equal(mesh.axialRangeUsed,false);
 assert.equal(mesh.axialRangeStatus,'ORIGEN_Z_INCONSISTENTE');
 assert.match(mesh.widthSource,/no coincide con el origen de chapa/);
});

test('una banda sin origen Z numérico no se aplica',()=>{
 const scene=G.scene(part,0,.5);
 scene.machineSetup={...scene.machineSetup,sheetZOriginMm:0,
  sheetAxialRangeZmm:{minMm:0,maxMm:300,sheetZOriginMm:null}};
 const dimensions=M.resolveDimensions(scene,110);
 assert.equal(dimensions.width,110);
 assert.equal(dimensions.axialRangeUsed,false);
 assert.equal(dimensions.axialRangeStatus,'ORIGEN_Z_NO_VALIDO');
});
