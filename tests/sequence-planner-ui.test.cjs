const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const view=fs.readFileSync(require.resolve('../forming2d-view.js'),'utf8');
test('La auditoría de secuencia está accesible desde la simulación 2D',()=>{
 assert.match(view,/data-f2-action="analyze-sequence"/);
 assert.match(view,/PlegarSequencePlanner/);
 assert.match(view,/unresolvedPhysicalOperations/);
 assert.match(view,/Alternativas estudiadas/);
 assert.match(view,/transferAssessment\?\.reason/);
 assert.match(view,/Criterio: /);
 assert.match(view,/NINGUNO · faltan verificaciones físicas o geométricas/);
 assert.match(view,/No usar para CNC/);
 assert.match(view,/panel\.textContent=lines\.join/);
});
test('La auditoría no cambia ni aplica automáticamente el orden del programa',()=>{
 const start=view.indexOf("if(action==='analyze-sequence')");
 const end=view.indexOf("if(action==='signed-view')",start);
 assert.ok(start>=0&&end>start);
 const handler=view.slice(start,end);
 assert.doesNotMatch(handler,/setSequence\s*\(/);
 assert.doesNotMatch(handler,/onSelect\s*\(/);
});

test('La auditoría muestra ayuda contextual de dedos, apoyo Z y retracción por cada paso',()=>{
 assert.match(view,/forBackgaugeAssessment\(row\.backgaugeAssessment\)/);
 assert.match(view,/TOPE · /);
});


test('La vista 2D identifica Z como dato nominal del tope y conserva su referencia',()=>{
  assert.match(view,/m\.stop\.z==null/);
 assert.match(view,/nominal/);
 assert.match(view,/m\.stop\.zReference/);
});


test('El editor permite introducir X y Z nominales por pliegue y exige referencia de Z',()=>{
 const editor=fs.readFileSync(require.resolve('../editor2d.js'),'utf8');
 assert.match(editor,/data-ed-bend-gauge=/);
 assert.match(editor,/data-ed-bend-gauge-z=/);
 assert.match(editor,/ed-backgauge-z-reference/);
 assert.match(editor,/Tope Z B/);
 assert.match(editor,/d\.setup\.backgaugeZByBend\[i\]=z/);
 assert.match(editor,/z!==null&&!state\.setup\.backgaugeZReference/);
 assert.match(editor,/d\.setup\.backgaugeZReference=value\|\|null/);
 assert.match(editor,/!value&&state\.setup\.backgaugeZByBend\?\.some\(z=>z!==null\)/);
 assert.match(editor,/d\.setup\.backgaugeZByBend\.push\(null\)/);
 assert.match(editor,/d\.setup\.backgaugeZByBend\.pop\(\)/);
});


test('El editor asigna dedos individuales a cada pliegue sin inferir apoyo físico',()=>{
 const editor=fs.readFileSync(require.resolve('../editor2d.js'),'utf8');
 assert.match(editor,/data-ed-bend-finger=/);
 assert.match(editor,/type="checkbox" data-ed-bend-finger=/);
 assert.match(editor,/backgaugeFingerIdsByBend\?\.\[i\]/);
 assert.match(editor,/el\.closest\('tr'\)/);
 assert.match(editor,/querySelectorAll\('input\[data-ed-bend-finger\]:checked'\)/);
 assert.match(editor,/d\.setup\.backgaugeFingerIdsByBend\[i\]=ids\.length\?ids:null/);
 assert.match(editor,/no demuestra apoyo, contacto ni retracción/);
 assert.match(editor,/backgaugeFingerIdsByBend\.push\(null\)/);
 assert.match(editor,/backgaugeFingerIdsByBend\.pop\(\)/);
});


test('La configuración de dedos individuales se puede editar desde Programación 2D',()=>{
 const editor=fs.readFileSync(require.resolve('../editor2d.js'),'utf8');
 assert.match(editor,/ed-finger-layout-json/);
 assert.match(editor,/ed-save-finger-layout/);
 assert.match(editor,/JSON\.parse\(raw\)/);
 assert.match(editor,/setMachineEnvelope\(\{machineId:'trumpf-v85'/);
 assert.match(editor,/sheetZOriginMm:parsed\.sheetZOriginMm/);
 assert.match(editor,/sheetAxialRangeZmm:parsed\.sheetAxialRangeZmm\?\?null/);
 assert.match(editor,/backgaugeFingers:parsed\.fingers/);
 assert.match(editor,/sheetAxialRangeZmm:state\.setup\.sheetAxialRangeZmm\?\?null/);
});


test('La asignación de varios dedos usa controles checkbox táctiles por pliegue',()=>{
 const editor=fs.readFileSync(require.resolve('../editor2d.js'),'utf8');
 const css=fs.readFileSync(require.resolve('../editor2d.css'),'utf8');
 assert.match(editor,/ed-finger-choices/);
 assert.match(editor,/aria-label="Dedos asignados al pliegue B/);
 assert.match(css,/\.ed-finger-choices/);
 assert.match(css,/@media\(max-width:700px\)/);
});
