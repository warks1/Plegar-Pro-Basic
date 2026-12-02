'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const O=require('../tooling-optimizer.js');
const jobs=[
 {id:'A',name:'Soporte A',quantity:4,setup:{punch:'P1',die:'V16'}},
 {id:'B',name:'Canal B',quantity:2,setup:{punch:'P2',die:'V24'}},
 {id:'C',name:'Soporte C',quantity:3,setup:{punch:'P1',die:'V16'}},
 {id:'D',name:'Perfil D',quantity:1,setup:{punch:'P3',die:'V16'}}
];
test('Agrupa lotes sólo cuando coinciden exactamente punzón y matriz',()=>{
 const r=O.optimize(jobs);
 assert.equal(r.jobCount,4);assert.equal(r.totalQuantity,10);assert.equal(r.distinctSetups,3);
 assert.deepEqual(r.groups[0].jobIds,['A','C']);
 assert.equal(r.groups[0].quantity,7);
 assert.equal(r.totalToolChanges,2);
 assert.ok(r.assumptions.some(x=>x.includes('no incluyen el montaje inicial')));
 assert.equal(r.estimatedChangeSeconds,null);
 assert.equal(r.physicallyValidated,false);assert.equal(r.cncApproved,false);
});
test('Prioriza la preparación ya montada y calcula tiempo sólo con medición',()=>{
 const r=O.optimize(jobs,{currentSetup:{punch:'P2',die:'V24'},measuredToolChangeSeconds:35});
 assert.deepEqual(r.groups[0].jobIds,['B']);
 assert.equal(r.initialChange,0);assert.equal(r.totalToolChanges,2);
 assert.equal(r.estimatedChangeSeconds,70);
 assert.equal(r.timeStatus,'ESTIMACIÓN_CON_TIEMPO_MEDIDO');
});
test('No confunde punzón igual con conjunto de útiles igual',()=>{
 const r=O.optimize(jobs);
 assert.notEqual(r.groups.find(g=>g.setup.punch==='P1').setup.die,'V24');
 assert.equal(r.distinctSetups,3);
});
test('Rechaza identificadores incompletos, cantidades incorrectas y opciones inválidas',()=>{
 assert.throws(()=>O.optimize([]),/al menos un trabajo/);
 assert.throws(()=>O.optimize([{setup:{punch:'P1'}}]),/punzón y matriz/);
 assert.throws(()=>O.optimize([{setup:{punch:'P1',die:'V16'},quantity:1.5}]),/entero positivo/);
 assert.throws(()=>O.optimize(jobs,{currentSetup:{punch:'P1'}}),/útil inicial/);
});
test('Rechaza identificadores duplicados y cantidades fuera del rango entero seguro',()=>{assert.throws(()=>O.optimize([{id:'A',setup:{punch:'P1',die:'V16'}},{id:'A',setup:{punch:'P2',die:'V24'}}]),/identificadores de trabajo duplicados/);assert.throws(()=>O.optimize([{setup:{punch:'P1',die:'V16'},quantity:Number.MAX_SAFE_INTEGER+1}]),/entero positivo y seguro/);assert.throws(()=>O.optimize([{setup:{punch:'P1',die:'V16'},quantity:Number.MAX_SAFE_INTEGER},{setup:{punch:'P2',die:'V24'}}]),/cantidad total supera/);});
test('Rechaza tiempos medidos inválidos en vez de ocultarlos como no configurados',()=>{for(const value of [-1,NaN,Infinity,'35'])assert.throws(()=>O.optimize(jobs,{measuredToolChangeSeconds:value}),/tiempo medido por cambio/);assert.equal(O.optimize(jobs,{measuredToolChangeSeconds:0}).estimatedChangeSeconds,0);});
test('HTML identifica claramente el alcance y conserva nombres escapados',()=>{
 const r=O.optimize([{name:'<pieza>',setup:{punch:'P1',die:'V16'}}]);
 const html=O.html(r);
 assert.match(html,/&lt;pieza&gt;/);assert.match(html,/validación de compatibilidad/);
 assert.match(html,/Preparación agrupada de útiles/);
});
