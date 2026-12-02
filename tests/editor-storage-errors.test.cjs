'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const editor=fs.readFileSync(path.join(__dirname,'..','editor2d.js'),'utf8');

test('el editor 2D no oculta errores de almacenamiento con bloques catch vacíos',()=>{
  assert.doesNotMatch(editor,/catch\s*(?:\([^)]*\))?\s*\{\s*\}/);
});

test('los fallos al guardar o recuperar el ancho del proyecto muestran un aviso',()=>{
  assert.match(editor,/No se pudo guardar el ancho del proyecto en este dispositivo/);
  assert.match(editor,/No se pudo recuperar el ancho guardado del proyecto/);
});

test('los datos dañados de marcas y proyectos muestran un aviso antes de usar el fallback',()=>{
  assert.match(editor,/Las marcas guardadas están dañadas o no se pueden leer/);
  assert.match(editor,/No se pudo recuperar el proyecto guardado/);
});

test('el editor conserva visible el aviso si falla el guardado tras modificar o deshacer',()=>{
  assert.match(editor,/const saved=persist\(\);render\(\);if\(!saved\)inform\('CAMBIO SOLO EN MEMORIA/);
  assert.match(editor,/const saved=persist\(\);render\(\);inform\(saved\?/);
  assert.match(editor,/Perfil importado, pero NO guardado en este dispositivo/);
});
