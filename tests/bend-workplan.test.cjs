'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Work=require('../bend-workplan.js');
const Samples=require('../sample-library.js');
test('hoja de plegado respeta orden táctil, material, espesor y herramienta',()=>{
 const sample=Samples.get('perfil-omega'),p={...sample.profile,sequence:[3,1,4,2]};
 const w=Work.build(p,{width:250});
 assert.deepEqual(w.rows.map(s=>s.bend),[3,1,4,2]);
 assert.deepEqual(w.rows.map(s=>s.step),[1,2,3,4]);
 assert.equal(w.thickness,2);
 assert.equal(w.width,250);
 assert.equal(w.material,'Acero S235JR');
 assert.equal(w.rows[0].die,p.setup.die);
 assert.equal(w.rows[0].punch,p.setup.punch);
 assert.equal(w.rows[0].angle,90);
 assert.ok(w.estimatedForceKN>0);
 assert.match(w.warning,/NO/);
 assert.match(Work.html(w),/HOJA DE PLEGADO/);
 assert.match(Work.csv(w),/Acero S235JR/);
});
test('cada uno de los 12 planos de ejemplo produce una hoja individual de secuencia',()=>{
 const items=Samples.list();assert.equal(items.length,12);
 for(const s of items){
  const result=Work.build(s.profile,{width:s.width});
  assert.equal(result.rows.length,s.profile.angles.length);
  assert.equal(new Set(result.rows.map(x=>x.bend)).size,result.rows.length);
  assert.ok(result.rows.every(x=>x.opening>0));
  assert.match(Work.csv(result),/NO CNC|NO ACEPTACIÓN|NO/);
 }
});
test('CSV escapa formulas de hoja de cálculo introducidas en nombres de proyecto',()=>{
 const item=Samples.get('canal-u');const p={...item.profile,name:'=HYPERLINK("https://ejemplo.test")'};
 const w=Work.build(p,{width:200}),csv=Work.csv(w);
 assert.ok(csv.includes('"\'=HYPERLINK('));
 assert.ok(csv.startsWith('\uFEFF'));
 assert.ok(!csv.includes('"=HYPERLINK('));
});
test('ancho no válido y pliegues incorrectos no se aceptan',()=>{
 const p=Samples.get('canal-u').profile;
 assert.throws(()=>Work.build(p,{width:0}));
 assert.throws(()=>Work.build(p,{width:5001}));
 assert.throws(()=>Work.build({...p,sequence:[1,1]},{width:100}));
});

test('Hoja de trabajo y CSV emplean X del pliegue B, no el X del paso',()=>{
 const sample=Samples.get('perfil-omega'),p={...sample.profile,sequence:[1,2,4,3],
  setup:{...sample.profile.setup,backgaugeX:120,backgaugeByBend:[70,95,null,145]}};
 const w=Work.build(p,{width:140});
 assert.deepEqual(w.rows.map(r=>r.bend),[1,2,4,3]);
 assert.deepEqual(w.rows.map(r=>r.backgaugeX),[70,95,145,120]);
 assert.deepEqual(w.rows.map(r=>r.backgaugeSource),['por-pliegue','por-pliegue','por-pliegue','general']);
 const html=Work.html(w),csv=Work.csv(w);
 assert.ok(html.includes('Tope X (mm)'));
 assert.ok(html.includes('145 mm (B)'));
 assert.ok(csv.includes('Tope X (mm)'));
 assert.ok(csv.includes('"145";"por-pliegue"'));
 assert.ok(csv.includes('"120";"general"'));
 assert.match(w.warning,/NO CNC/);
 const reversed=Work.build({...p,sequence:[4,1,3,2]},{width:140});
 assert.deepEqual(reversed.rows.map(r=>r.backgaugeX),[145,70,120,95]);
});

test('tiempo de producción permanece desconocido si no hay datos medidos',()=>{
 const sample=Samples.get('perfil-omega');
 const w=Work.build(sample.profile,{width:250});
 assert.equal(w.productionTime.status,'NO_CONFIGURADO');
 assert.equal(w.productionTime.evaluated,false);
 assert.equal(w.productionTime.perPieceSeconds,null);
 assert.match(Work.html(w),/Tiempo de producción: NO CONFIGURADO/);
 assert.match(Work.csv(w),/NO CONFIGURADO/);
});
test('tiempo de producción usa tiempos medidos y separa ciclo, cambios y preparación de lote',()=>{
 const sample=Samples.get('perfil-omega');
 const model={cycleSecondsPerBend:2.5,handlingSecondsPerBend:4,toolChangeSeconds:30,
  toolChangesPerBatch:2,setupSecondsPerBatch:120,quantity:10};
 const w=Work.build({...sample.profile,productionTimeModel:model},{width:250});
 assert.equal(w.productionTime.evaluated,true);
 assert.equal(w.productionTime.formingPerPieceSeconds,26);
 assert.equal(w.productionTime.toolChangeBatchSeconds,600);
 assert.equal(w.productionTime.setupBatchSeconds,120);
 assert.equal(w.productionTime.batchSeconds,980);
 assert.equal(w.productionTime.perPieceSeconds,98);
 assert.match(Work.html(w),/Tiempo estimado por pieza/);
 const csv=Work.csv(w);
 assert.match(csv,/Tiempo por pieza \(s\)/);
 assert.match(csv,/'?98'?/);
});
test('tiempo de producción rechaza parámetros negativos, fraccionarios o incompletos',()=>{
 const base={cycleSecondsPerBend:2,handlingSecondsPerBend:3,toolChangeSeconds:10,
  toolChangesPerBatch:1,setupSecondsPerBatch:0,quantity:5};
 assert.equal(Work.estimateProductionTime({...base,cycleSecondsPerBend:-1},4).evaluated,false);
 assert.equal(Work.estimateProductionTime({...base,toolChangesPerBatch:1.5},4).evaluated,false);
 assert.equal(Work.estimateProductionTime({...base,quantity:0},4).evaluated,false);
 assert.equal(Work.estimateProductionTime({...base,toolChangeSeconds:null},4).evaluated,false);
});

test('editor permite configurar tiempos medidos desde la hoja de plegado',()=>{
 const sample=Samples.get('perfil-omega');
 const html=Work.html(Work.build(sample.profile,{width:250}));
 for(const key of ['cycleSecondsPerBend','handlingSecondsPerBend','toolChangeSeconds','toolChangesPerBatch','setupSecondsPerBatch','quantity'])
  assert.ok(html.includes('data-ed-production-time="'+key+'"'),key);
 const editor=require('node:fs').readFileSync(require.resolve('../editor2d.js'),'utf8');
 assert.match(editor,/data-ed-production-time/);
 assert.match(editor,/productionTimeModel\[key\]=value/);
});


test('Hoja y CSV conservan Z nominal y su origen por identificador B',()=>{
 const sample=Samples.get('perfil-omega'),p={...sample.profile,sequence:[1,2,4,3],
  setup:{...sample.profile.setup,backgaugeZByBend:[-35,null,42,18],
   backgaugeZReference:'Origen Z medido en puesta a punto'}};
 const w=Work.build(p,{width:140}),html=Work.html(w),csv=Work.csv(w);
 assert.deepEqual(w.rows.map(r=>r.backgaugeZ),[-35,null,18,42]);
 assert.deepEqual(w.rows.map(r=>r.backgaugeZSource),['por-pliegue','no definido','por-pliegue','por-pliegue']);
 assert.ok(html.includes('Tope Z nominal (mm)'));
 assert.ok(html.includes('-35 mm'));
 assert.ok(csv.includes('Tope Z nominal (mm)'));
 assert.ok(csv.includes('Origen Z medido en puesta a punto'));
 assert.ok(csv.includes('"-35"'));
 assert.ok(csv.includes('"SIN DEFINIR"'));
});


test('Hoja y CSV exportan IDs nominales de dedos por pliegue B y no por posición de paso',()=>{
 const sample=Samples.get('perfil-omega'),p={...sample.profile,sequence:[1,2,4,3],
  setup:{...sample.profile.setup,machineId:'trumpf-v85',
   backgaugeFingers:[{id:'F1',zMm:0,widthZmm:30,depthXmm:40},{id:'F2',zMm:120,widthZmm:30,depthXmm:40}],
   fingerLayoutSource:'Medición manual',sheetZOriginMm:0,
   backgaugeFingerIdsByBend:[['F2'],['F1','F2'],null,['F1']]}};
 const w=Work.build(p,{width:140}),html=Work.html(w),csv=Work.csv(w);
 assert.deepEqual(w.rows.map(r=>r.bend),[1,2,4,3]);
 assert.deepEqual(w.rows.map(r=>r.backgaugeFingerIds),[['F2'],['F1','F2'],['F1'],null]);
 assert.ok(html.includes('Dedos asignados'));
 assert.ok(html.includes('F1, F2'));
 assert.ok(csv.includes('Dedos asignados (IDs nominales)'));
 assert.ok(csv.includes('"F1, F2"'));
 assert.ok(csv.includes('"SIN ASIGNAR"'));
 assert.match(w.warning,/NO CNC/);
});
