'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const H=require('../sequence-guidance.js');
test('explica alertas geométricas con acciones concretas',()=>{
 const rows=H.forRow({riskCodes:['TOOL_ANGLE','SHORT_FLANGE','TABLE','RAM','PRIOR_FLANGE','GAUGE','SECTION_PROXIMITY']});
 assert.equal(rows.length,7);
 assert.ok(rows.every(x=>x.title&&x.action&&x.level));
 assert.ok(rows.find(x=>x.code==='GAUGE').action.includes('retracción'));
});
test('mantiene pendientes las operaciones físicas no evaluadas',()=>{
 const rows=H.forRow({riskCodes:[],transferAssessment:{operations:[
  {id:'retirada',evaluated:false},{id:'volteo',evaluated:false},{id:'apoyo',evaluated:true}
 ]}});
 assert.equal(rows.length,2);
 assert.ok(rows.every(x=>x.level==='PENDIENTE FÍSICO'));
});
test('sin alertas no equivale a seguridad',()=>{
 const [row]=H.forRow({riskCodes:[]});
 assert.equal(row.level,'SIN ALERTA NOMINAL');
 assert.match(row.action,/no acredita ausencia de colisión/);
});
test('códigos desconocidos y datos inválidos no rompen el informe',()=>{
 assert.match(H.forRow({riskCodes:['NEW_CODE']})[0].action,/diagnóstico técnico/);
 assert.throws(()=>H.forRow(null),/inválida/);
});

test('resume medidas incompletas por dedo y no confunde capacidad con necesidad de retracción',()=>{
 const rows=H.forBackgaugeAssessment({
  individualFingerLayout:{configured:true,zEvaluated:false,measurementReadiness:[
   {id:'F1',missing:['xCenterMm']},{id:'F2',missing:[]}
  ],reason:'Contacto Z pendiente'},
  supportFootprint:{evaluated:false,reason:'Huella no calculada'},
  retractionAssessment:{evaluated:false,reason:'Recorrido necesario desconocido',perFinger:[
   {id:'F1',capacityKnown:true,maximumAvailableMm:0,requiredMm:null},
   {id:'F2',capacityKnown:false,maximumAvailableMm:null,requiredMm:null}
  ]},
  z:{evaluated:false,reason:'Datum axial sin validar'}
 });
 assert.ok(rows.some(x=>x.title==='Dedo F1 · faltan cotas'));
 assert.ok(rows.some(x=>x.level==='APOYO Z SIN EVALUAR'));
 assert.ok(rows.some(x=>x.level==='RETRACCIÓN NO CALCULADA'));
 assert.ok(rows.some(x=>x.level==='EJE Z SIN EVALUAR'));
 assert.ok(rows.every(x=>!String(x.action).includes('retracción necesaria: 0')));
});
test('dedos no configurados generan lista de mediciones sin inventar posiciones',()=>{
 const rows=H.forBackgaugeAssessment({individualFingerLayout:{configured:false},retractionAssessment:{evaluated:false},z:{evaluated:false}});
 assert.ok(rows.some(x=>x.title==='Dedos individuales sin configurar'));
 assert.ok(rows.every(x=>x.level!=='VERIFICADO'));
});


test('La ayuda contextual informa dedos asignados sin declarar apoyo',()=>{
 const rows=H.forBackgaugeAssessment({
  individualFingerLayout:{configured:true,assignedFingerIds:['F1','F3'],measurementReadiness:[],zEvaluated:false},
  retractionAssessment:{evaluated:false},z:{evaluated:false}
 });
 const assigned=rows.find(x=>x.level==='ASIGNACIÓN NOMINAL');
 assert.ok(assigned);
 assert.match(assigned.title,/F1, F3/);
 assert.match(assigned.action,/no demuestra contacto/);
});


test('La guía alerta de dedos asignados que no figuran en la geometría',()=>{
 const rows=H.forBackgaugeAssessment({individualFingerLayout:{configured:true,assignedFingerIds:['F9'],assignmentIntegrity:{configured:true,complete:false,unknownFingerIds:['F9'],duplicateFingerIds:[],invalidFingerIds:[],reason:'El dedo F9 no existe.'}},retractionAssessment:{evaluated:false},z:{evaluated:false}});
 const warning=rows.find(x=>x.level==='ASIGNACIÓN INCONSISTENTE');
 assert.ok(warning);
 assert.match(warning.title,/F9/);
 assert.match(warning.action,/no existe/);
});


test('La guía contextualiza asignaciones duplicadas de dedos',()=>{
 const rows=H.forBackgaugeAssessment({individualFingerLayout:{configured:true,assignedFingerIds:['F1','F1'],assignmentIntegrity:{configured:true,complete:false,unknownFingerIds:[],duplicateFingerIds:['F1'],invalidFingerIds:[],reason:'Hay IDs de dedos repetidos en la asignación.'}},retractionAssessment:{evaluated:false},z:{evaluated:false}});
 const warning=rows.find(x=>x.level==='ASIGNACIÓN INCONSISTENTE');
 assert.ok(warning);
 assert.match(warning.title,/duplicado: F1/);
 assert.match(warning.action,/repetidos/);
});


test('La guía distingue coincidencia axial nominal de apoyo físico',()=>{
 const rows=H.forBackgaugeAssessment({individualFingerLayout:{configured:true,assignedFingerIds:['F1','F2'],measurementReadiness:[],zEvaluated:false,axialOverlapAssessment:{evaluated:true,overlapFingerIds:['F1'],noOverlapFingerIds:['F2'],reason:'Solo se han cruzado intervalos Z; no demuestra apoyo.'}},supportFootprint:{evaluated:false,reason:'Huella no verificada.'},retractionAssessment:{evaluated:false},z:{evaluated:false}});
 const overlap=rows.find(x=>x.level==='SOLAPAMIENTO AXIAL NOMINAL');
 const missing=rows.find(x=>x.level==='SIN SOLAPAMIENTO AXIAL');
 assert.ok(overlap);
 assert.match(overlap.title,/F1/);
 assert.match(overlap.action,/no demuestra apoyo/);
 assert.ok(missing);
 assert.match(missing.title,/F2/);
});
