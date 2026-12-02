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

test('los datos de proyectos dañados bloquean escrituras y permiten exportar el original recuperable',()=>{
  assert.match(app,/projectWriteBlocked=true/);
  assert.match(app,/projectRawBackup=storedProjects/);
  assert.match(app,/id="export-project-backup"/);
  assert.match(app,/Plegar-Pro-Proyectos-original\.json/);
  assert.match(app,/if\(projectWriteBlocked\)\{toast\('Guardado bloqueado/);
  assert.match(app,/if\(projectWriteBlocked\)\{toast\('No se puede guardar/);
});
test('la vinculación de un plano informa de errores de validación o almacenamiento',()=>{
  assert.match(app,/function linkProjectPlan\(i,profile,width\)[\s\S]*?catch\(error\)\{toast\('No se pudo vincular el plano al proyecto: '\+error\.message\);return false;\}/);
});

test('la actualización del service worker no usa capturas vacías',()=>{
  assert.doesNotMatch(app,/catch\s*(?:\([^)]*\))?\s*\{\s*\}/);
});

test('Vincular programa actual usa la ruta validada y conserva el ancho del editor',()=>{
  const attach=app.match(/const attach=event\.target\.closest\('\[data-attach-project\]'\);if\(attach\)\{([\s\S]*?)\n \}/)?.[1]||'';
  assert.match(attach,/getWidth\?\.\(\)/);
  assert.match(attach,/linkProjectPlan\(i,data,width\)/);
  assert.doesNotMatch(attach,/projects\[i\]\.profile=/);
});
test('la vinculación rechaza proyectos, perfiles y anchos inválidos con avisos visibles',()=>{
  assert.match(app,/if\(!projects\[i\]\)\{toast\('No se pudo vincular el plano: el proyecto seleccionado ya no existe\.'/);
  assert.match(app,/if\(!profile\)\{toast\('No se pudo vincular el plano: no hay un perfil 2D válido seleccionado\.'/);
  assert.match(app,/if\(!Number\.isFinite\(width\)\|\|width<1\|\|width>5000\)\{toast\('No se pudo vincular el plano: el ancho debe estar entre 1 y 5000 mm\.'/);
});
