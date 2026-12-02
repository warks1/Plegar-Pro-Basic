'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Ref=require('../backgauge-reference.js');
const C=require('../bendcalc.js');
const F=require('../fold-kinematics.js');

const profile={
 name:'Omega referencia apoyo',
 segments:[60,85,120,85,60],
 angles:[-90,90,90,-90],
 sequence:[1,2,4,3],
 thickness:2,
 setup:{machineId:'trumpf-v85',backgaugeMode:'stop'}
};

test('Omega elige cantos libres exteriores y separa lado de tipo Stop/Support',()=>{
 const first=Ref.resolve(profile,1);
 const last=Ref.resolve(profile,4);
 assert.equal(first.side,'before');
 assert.equal(first.segmentIndex,1);
 assert.equal(first.freeEdge,true);
 assert.equal(last.side,'after');
 assert.equal(last.segmentIndex,5);
 assert.equal(last.freeEdge,true);
 assert.equal(first.source,'automatic');
 assert.equal(first.verified,false);
});

test('en pliegue interior elige el ala adyacente más corta sin inventar canto libre',()=>{
 const b2=Ref.resolve(profile,2);
 const b3=Ref.resolve(profile,3);
 assert.equal(b2.side,'before');
 assert.equal(b2.segmentIndex,2);
 assert.equal(b2.totalLengthMm,85);
 assert.equal(b2.freeEdge,false);
 assert.equal(b3.side,'after');
 assert.equal(b3.segmentIndex,4);
 assert.equal(b3.totalLengthMm,85);
 assert.equal(b3.freeEdge,false);
 assert.match(b2.reason,/tramo interior/);
});

test('selección manual de lado, segmento y distancia prevalece sobre automático',()=>{
 const manualSide=Ref.resolve({...profile,setup:{...profile.setup,backgaugeSideByBend:[null,'after']}},2);
 assert.equal(manualSide.side,'after');
 assert.equal(manualSide.segmentIndex,3);
 assert.equal(manualSide.manual,true);
 const manualSegment=Ref.resolve({...profile,setup:{...profile.setup,backgaugeSegmentByBend:[null,5]}},2);
 assert.equal(manualSegment.segmentIndex,5);
 assert.equal(manualSegment.side,'after');
 assert.equal(manualSegment.freeEdge,true);
 const manualPoint=Ref.resolve({...profile,setup:{...profile.setup,backgaugePointByBend:[null,30]}},2);
 assert.equal(manualPoint.distanceMm,30);
 assert.equal(manualPoint.atEnd,false);
 assert.equal(manualPoint.freeEdge,false);
});

test('rechaza referencias y distancias manuales fuera de rango',()=>{
 assert.throws(()=>Ref.resolve(profile,0),/fuera de rango/);
 assert.throws(()=>Ref.resolve({...profile,setup:{...profile.setup,backgaugeSideByBend:[null,'left']}},2),/desconocido/);
 assert.throws(()=>Ref.resolve({...profile,setup:{...profile.setup,backgaugeSegmentByBend:[null,99]}},2),/fuera de rango/);
 assert.throws(()=>Ref.resolve({...profile,setup:{...profile.setup,backgaugePointByBend:[null,86]}},2),/supera la longitud/);
});

test('bendcalc valida y conserva tablas de apoyo por B',()=>{
 const setup=C.validateSetup({...profile.setup,
  backgaugeSideByBend:[null,'after',null,'before'],
  backgaugeSegmentByBend:[null,3,null,null],
  backgaugePointByBend:[null,40,null,null]
 });
 assert.deepEqual(setup.backgaugeSideByBend,[null,'after',null,'before']);
 assert.deepEqual(setup.backgaugeSegmentByBend,[null,3,null,null]);
 assert.deepEqual(setup.backgaugePointByBend,[null,40,null,null]);
 assert.throws(()=>C.validateSetup({...profile.setup,backgaugeSideByBend:['left']}),/auto, before o after/);
 assert.throws(()=>C.validateSetup({...profile.setup,backgaugeSegmentByBend:[0]}),/entero entre 1 y 24/);
 assert.throws(()=>C.validateSetup({...profile.setup,backgaugePointByBend:[-1]}),/entre 0 y 10000/);
});

test('la cinemática adjunta referencia de lado/segmento al pliegue B activo',()=>{
 const frame=F.frame(profile,2,.4);
 assert.equal(frame.scene.bend,4);
 assert.equal(frame.scene.stop.supportReference.bend,4);
 assert.equal(frame.scene.stop.supportReference.side,'after');
 assert.equal(frame.scene.stop.supportReference.freeEdge,true);
});
