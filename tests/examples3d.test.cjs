'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const E=require('../examples3d.js'),G=require('../geometry2d.js');
test('exactamente cuatro ejemplos distintos con programas validos y miniatura 3D propia',()=>{
 const models=E.list();assert.equal(models.length,4);
 assert.deepEqual(models.map(x=>x.id),['l','u','z','omega']);
 assert.equal(new Set(models.map(x=>JSON.stringify(x.profile.segments)+JSON.stringify(x.profile.angles))).size,4);
 const thumbs=models.map(x=>E.thumb(x));
 assert.equal(new Set(thumbs).size,4);
 for(const model of models){
  assert.deepEqual(G.validate(model.profile).sequence,model.profile.sequence);
  assert.equal(E.get(model.id).label,model.label);
  assert.match(E.thumb(model),/<polygon/);assert.match(E.thumb(model),/<svg/);
  assert.ok(model.width>0);
 }
});
test('las tarjetas 3D ofrecen botones táctiles y mantienen forma distintiva',()=>{
 const markup=E.cards('Canal U (ejemplo)');
 assert.equal((markup.match(/class="example-gadget(?: selected)?"/g)||[]).length,4);
 assert.equal((markup.match(/data-example-id=/g)||[]).length,4);
 assert.equal((markup.match(/<svg/g)||[]).length,8);
 assert.match(markup,/example-gadget selected/);
 assert.equal(E.get('missing'),null);
});

test('La Omega 3D carga 1,2,4,3 como secuencia de estudio',()=>{
 const p=E.get('omega').profile;assert.deepEqual(p.sequence,[1,2,4,3]);assert.deepEqual(p.angles,[-90,90,90,-90]);
});

test('los cuatro ejemplos usan referencias WILA-TRUMPF del catálogo, no punzón AMADA con matriz genérica',()=>{
 const L=require('../tool-library.js');
 for(const item of E.list()){
  const punch=L.get('punch',item.profile.setup.punch);
  const die=L.get('die',item.profile.setup.die);
  assert.ok(punch&&die,'El ejemplo debe resolver ambos útiles');
  assert.equal(punch.manufacturer,'WILA / TRUMPF');
  assert.equal(die.manufacturer,'WILA / TRUMPF');
  assert.equal(punch.angle,die.angle,'Ángulos nominales de punzón y matriz deben coincidir');
  assert.equal(punch.code,'15.630');
  assert.equal(die.code,'25.105');
  assert.equal(punch.source.verified,false);
  assert.equal(die.source.verified,false);
 }
});
