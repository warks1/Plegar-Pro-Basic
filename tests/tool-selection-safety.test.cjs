'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
test('el catálogo declara pendientes de amarre y montaje para TRUMPF V85',()=>{
 assert.match(app,/compatibilidad de amarre, altura de montaje, longitud útil, tonelaje y adaptadores de cada referencia sigue SIN EVALUAR/);
});
test('seleccionar una herramienta no se presenta como compatibilidad CNC aprobada',()=>{
 assert.match(app,/Compatibilidad de amarre y montaje con la TRUMPF V85: SIN EVALUAR/);
 assert.match(app,/No usar como autorización CNC/);
 assert.doesNotMatch(app,/compatibilidad[^;]{0,80}verificada/i);
});

test('la ruta secundaria de selección de matrices muestra la misma advertencia V85',()=>{
 assert.match(app,/data-dev-die/);
 assert.match(app,/Matriz nominal aplicada\. Compatibilidad de amarre y montaje con la TRUMPF V85: SIN EVALUAR\. No usar como autorización CNC/);
});

test('el selector directo de herramientas también muestra el estado SIN EVALUAR',()=>{
 assert.match(app, /\$\('#tool-select'\)\.addEventListener\('change'/);
 assert.match(app, /Herramienta nominal '\+item\.name\+' aplicada\. Compatibilidad de amarre y montaje con la TRUMPF V85: SIN EVALUAR\. No usar como autorización CNC/);
});
