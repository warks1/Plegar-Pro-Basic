'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const P=require('../project-core.js');

const legacy={name:'Soporte tendedero',detail:'Acero 2 mm',time:'2026-12-01T10:00:00.000Z',sampleId:'u',kind:'example'};
const linked={id:'project-1',name:'Soporte cliente',client:'A. Molina',detail:'Pieza de prueba',time:'2026-12-01T11:00:00.000Z',kind:'project',profile:{name:'Soporte',segments:[100,80],angles:[90],sequence:[1]},width:750};

test('migra proyectos antiguos asignando IDs estables y campos de cliente',()=>{
 const a=P.validateList([legacy]),b=P.validateList([legacy]);
 assert.equal(a[0].id,b[0].id);
 assert.equal(a[0].client,'');
 assert.equal(a[0].detail,'Acero 2 mm');
 assert.equal(a[0].sampleId,'u');
 assert.equal(a[0].kind,'example');
});

test('valida proyecto con cliente, descripción y perfil/ancho vinculados',()=>{
 const p=P.validateProject(linked);
 assert.equal(p.client,'A. Molina');
 assert.equal(p.width,750);
 assert.deepEqual(p.profile,linked.profile);
});

test('rechaza nombres, clientes, tipos, fechas, perfiles y anchos inválidos',()=>{
 for(const item of [
  {...legacy,name:'   '},
  {...legacy,name:42},
  {...legacy,client:{}},
  {...legacy,kind:'otro'},
  {...legacy,time:'ayer'},
  {...linked,width:0},
  {...linked,width:5001},
  {...linked,width:null},
  {...linked,profile:[]}
 ])assert.throws(()=>P.validateProject(item));
});

test('rechaza IDs duplicados y listas superiores al máximo',()=>{
 assert.throws(()=>P.validateList([{...legacy,id:'dup'},{...legacy,id:'dup'}]),/duplicados/);
 assert.throws(()=>P.validateList(Array.from({length:P.MAX_PROJECTS+1},(_,i)=>({...legacy,name:'P'+i,id:'p'+i}))),/máximo/);
});

test('copia JSON valida formato y recupera datos completos',()=>{
 const source=P.validateList([legacy,linked]);
 const backup=P.exportJSON(source),data=JSON.parse(backup);
 assert.equal(data.format,'plegar-projects');
 assert.equal(data.version,1);
 assert.deepEqual(P.importJSON(backup),source);
});

test('importa copias antiguas en forma de array y rechaza JSON corrupto o incompatible',()=>{
 assert.equal(P.importJSON(JSON.stringify([legacy])).length,1);
 assert.throws(()=>P.importJSON('{roto'),/JSON válido/);
 assert.throws(()=>P.importJSON(JSON.stringify({format:'otro',version:1,projects:[]})),/no compatible/);
 assert.throws(()=>P.importJSON('x'.repeat(P.MAX_BACKUP_CHARS+1)),/2 MB/);
});
