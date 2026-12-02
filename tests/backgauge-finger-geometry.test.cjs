'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../bendcalc'),F=require('../fold-kinematics'),I=require('../interference2d'),M=require('../machine-clearance');

const base={machineId:'trumpf-v85',punch:'amada-p-11.101',die:'v16-88',radius:2};
const fingers=[
 {id:'F1',zMm:120,widthZmm:45,depthXmm:80,retractTravelMm:25},
 {id:'F2',zMm:620,widthZmm:45,depthXmm:80,retractTravelMm:25}
];

test('Acepta dedos individuales solo con cotas y origen de medición explícitos',()=>{
 const setup=C.validateSetup({...base,backgaugeFingers:fingers,fingerLayoutSource:'Medición manual en máquina',sheetZOriginMm:0});
 assert.deepEqual(setup.backgaugeFingers,fingers);
 assert.equal(setup.fingerLayoutSource,'Medición manual en máquina');
 assert.deepEqual(C.validateSetup(JSON.parse(JSON.stringify(setup))).backgaugeFingers,fingers);
});

test('No inventa geometría si no se ha configurado ningún dedo',()=>{
 const setup=C.validateSetup(base);
 assert.equal(Object.hasOwn(setup,'backgaugeFingers'),false);
 assert.equal(Object.hasOwn(setup,'fingerLayoutSource'),false);
});

test('Rechaza identificadores duplicados, cotas incompletas y origen ausente',()=>{
 assert.throws(()=>C.validateSetup({...base,backgaugeFingers:fingers}),/origen de las medidas/);
 assert.throws(()=>C.validateSetup({...base,sheetZOriginMm:0}),/requiere una geometría individual/);
 assert.throws(()=>C.validateSetup({...base,machineId:'generic',fingerLayoutSource:'Medición manual',sheetZOriginMm:0,backgaugeFingers:fingers}),/solo está modelada para la TRUMPF V85/);
 assert.throws(()=>C.validateSetup({...base,fingerLayoutSource:'Medición manual',sheetZOriginMm:0,backgaugeFingers:[fingers[0],{...fingers[1],id:'F1'}]}),/duplicado/);
 assert.throws(()=>C.validateSetup({...base,fingerLayoutSource:'Medición manual',sheetZOriginMm:0,backgaugeFingers:[{id:'F1',zMm:0,widthZmm:0,depthXmm:20}]}),/widthZmm/);
 assert.throws(()=>C.validateSetup({...base,fingerLayoutSource:'Medición manual',sheetZOriginMm:0,backgaugeFingers:Array(17).fill(fingers[0]).map((x,i)=>({...x,id:'F'+i}))}),/1 y 16/);
 assert.throws(()=>C.validateSetup({...base,fingerLayoutSource:'x'.repeat(121),sheetZOriginMm:0,backgaugeFingers:fingers}),/120 caracteres/);
 assert.throws(()=>C.validateSetup({...base,fingerLayoutSource:{source:'manual'},sheetZOriginMm:0,backgaugeFingers:fingers}),/debe ser texto/);
 assert.throws(()=>C.validateSetup({...base,fingerLayoutSource:'Medición manual',sheetZOriginMm:0,backgaugeFingers:[{...fingers[0],xCenterMm:10001}]}),/xCenterMm debe estar entre/);
});

test('Registrar dedos no equivale a validar apoyo ni retracción 3D',()=>{
 const profile={name:'Omega',material:'S235JR',thickness:2,segments:[60,85,120,85,60],
  angles:[90,90,90,90],sequence:[1,2,4,3],
  setup:{...base,backgaugeFingers:fingers,fingerLayoutSource:'Medición manual en máquina',sheetZOriginMm:0}};
 const scene=F.frame(profile,0,.22).scene;
 const a=scene.interferences.backgaugeAssessment;
 assert.equal(a.individualFingerLayout.configured,true);
 assert.equal(a.individualFingerLayout.count,2);
 assert.equal(a.individualFingerLayout.xDatumEvaluatedCount,0);
 assert.deepEqual(a.individualFingerLayout.xDatumMissingIds,['F1','F2']);
 assert.deepEqual(a.individualFingerLayout.fingers,fingers);
 assert.equal(a.individualFingerLayout.sheetZOriginMm,0);
 assert.equal(a.individualFingerLayout.zEvaluated,false);
 assert.equal(a.supportFootprint.evaluated,false);
 assert.equal(a.retractionAssessment.evaluated,false);
 assert.equal(a.retractionAssessment.required,null);
 assert.deepEqual(a.retractionAssessment.perFinger.map(f=>[f.id,f.maximumAvailableMm,f.capacityKnown,f.requiredMm]),[['F1',25,true,null],['F2',25,true,null]]);
 const removed=I.inspect({...scene,sheetPresented:false}).backgaugeAssessment;
 assert.equal(removed.individualFingerLayout.configured,true);
 assert.equal(removed.individualFingerLayout.count,2);
 assert.equal(removed.retractionAssessment.required,null);
 assert.equal(removed.retractionAssessment.perFinger.length,2);
 assert.equal(removed.retractionAssessment.perFinger[0].maximumAvailableMm,25);
});

test('El aviso de máquina diferencia medidas ausentes de apoyo axial aún no calculable',()=>{
 const plain={name:'Omega',material:'S235JR',thickness:2,segments:[60,85,120,85,60],
  angles:[90,90,90,90],sequence:[1,2,4,3],setup:base};
 const measured={...plain,setup:{...base,backgaugeFingers:fingers,fingerLayoutSource:'Medición manual en máquina',sheetZOriginMm:0}};
 const a=M.inspect(plain,F.frame(plain,0,.22).scene);
 const b=M.inspect(measured,F.frame(measured,0,.22).scene);
 assert.ok(a.unknown.some(x=>x==='Posición Z/anchura de dedos'));
 assert.ok(b.unknown.some(x=>x.includes('falta geometría axial de pieza')));
 assert.equal(b.physicallyValidated,false);
 assert.equal(b.cncApproved,false);
});

test('Diferencia capacidad de retracción desconocida de capacidad medida cero',()=>{
 const profile={name:'Omega',material:'S235JR',thickness:2,segments:[60,85,120,85,60],
  angles:[90,90,90,90],sequence:[1,2,4,3],
  setup:{...base,backgaugeFingers:[
   {...fingers[0],retractTravelMm:null},
   {...fingers[1],retractTravelMm:0}
  ],fingerLayoutSource:'Medición manual en máquina',sheetZOriginMm:0}};
 const a=F.frame(profile,0,.22).scene.interferences.backgaugeAssessment.retractionAssessment;
 assert.equal(a.perFinger[0].capacityKnown,false);
 assert.equal(a.perFinger[0].maximumAvailableMm,null);
 assert.equal(a.perFinger[1].capacityKnown,true);
 assert.equal(a.perFinger[1].maximumAvailableMm,0);
 assert.equal(a.perFinger[0].requiredMm,null);
 assert.equal(a.perFinger[1].requiredMm,null);
 assert.equal(a.evaluated,false);
});

test('Conserva compatibilidad de programas antiguos sin datum X y valida el nuevo datum',()=>{
 const old=C.validateSetup({...base,backgaugeFingers:fingers,fingerLayoutSource:'Medición manual',sheetZOriginMm:0});
 assert.equal(Object.hasOwn(old.backgaugeFingers[0],'xCenterMm'),false);
 const measured=C.validateSetup({...base,backgaugeFingers:[{...fingers[0],xCenterMm:350}],fingerLayoutSource:'Medición manual',sheetZOriginMm:0});
 assert.equal(measured.backgaugeFingers[0].xCenterMm,350);
 const profile={name:'Omega',material:'S235JR',thickness:2,segments:[60,85,120,85,60],angles:[90,90,90,90],sequence:[1,2,4,3],setup:{...base,backgaugeFingers:[{...fingers[0],xCenterMm:350}],fingerLayoutSource:'Medición manual',sheetZOriginMm:0}};
 const layout=F.frame(profile,0,.22).scene.interferences.backgaugeAssessment.individualFingerLayout;
 assert.equal(layout.xDatumEvaluatedCount,1);
 assert.deepEqual(layout.xDatumMissingIds,[]);
});
