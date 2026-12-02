'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');

test('el fallo al recuperar proyectos guardados se comunica y no borra el respaldo anterior',()=>{
  assert.match(app,/projectLoadWarning=true/);
  assert.match(app,/No se pudieron recuperar los proyectos guardados/);
  assert.match(app,/Se muestran ejemplos; no sobrescribas la copia de seguridad anterior/);
});

test('la vinculación de un plano informa de errores de validación o almacenamiento',()=>{
  assert.match(app,/function linkProjectPlan\(i,profile,width\)[\s\S]*?catch\(error\)\{toast\('No se pudo vincular el plano al proyecto: '\+error\.message\);return false;\}/);
});

test('la actualización del service worker no usa capturas vacías',()=>{
  assert.doesNotMatch(app,/catch\s*(?:\([^)]*\))?\s*\{\s*\}/);
});
