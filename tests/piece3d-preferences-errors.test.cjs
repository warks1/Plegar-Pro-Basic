const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../piece3d-view.js'),'utf8');

test('la cinemática 3D informa si no puede persistir la velocidad',()=>{
 assert.match(source,/PlegarSettings\?\.set\?\.\('speed',String\(active\.speed\)\);\}catch\(error\)/);
 assert.match(source,/no se pudo guardar la preferencia en este dispositivo: '\+error\.message/);
});

test('la cinemática 3D informa si no puede persistir la repetición',()=>{
 assert.match(source,/PlegarSettings\?\.set\?\.\('repeat',active\.loop\);\}catch\(error\)/);
 assert.match(source,/La repetición se ha aplicado en esta sesión, pero no se pudo guardar la preferencia/);
});

test('la vista 3D no contiene bloques catch vacíos',()=>{
 assert.doesNotMatch(source,/catch\s*\{\s*\}/);
});
