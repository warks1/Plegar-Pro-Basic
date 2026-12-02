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
