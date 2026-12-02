'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const css=fs.readFileSync(path.join(root,'visual-refinement.css'),'utf8');
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');

test('la capa visual apunta al menú real generado por app.js',()=>{
 assert.match(html,/<nav id="menu-nav"><\/nav>/);
 assert.match(app,/#menu-nav/);
 for(const selector of ['#menu-nav .nav-group','#menu-nav .nav-heading','#menu-nav .nav-item','#menu-nav .nav-item.active','#menu-nav .nav-item .nav-icon']){
  assert.ok(css.includes(selector),`Falta estilo de componente real: ${selector}`);
 }
});

test('la portada recibe mejoras en sus controles industriales reales',()=>{
 for(const selector of ['.summary-card','.panel-heading','.machine-stage','.machine-panel .player','.machine-panel .step-card','.section-drawing','.tabs','.module-main']){
  assert.ok(css.includes(selector),`Falta estilo de portada: ${selector}`);
 }
 assert.match(html,/class="machine-stage"/);
 assert.match(html,/class="player"/);
 assert.match(html,/class="steps"/);
});

test('la interfaz adapta paneles y tarjetas a móvil y pantallas estrechas',()=>{
 assert.match(css,/@media\s*\(max-width:\s*700px\)/);
 assert.match(css,/@media\s*\(max-width:\s*360px\)/);
 assert.match(css,/\.summary-cards\s*\{[^}]*grid-template-columns/);
 assert.match(css,/\.bottom-panels\s*\{[^}]*grid-template-columns/);
});

test('la caché del navegador se invalida con la nueva versión visual',()=>{
 assert.match(sw,/plegar-pro-visual-v153-negative-transfer-no-false-collisions/);
 assert.match(sw,/\.\/visual-refinement\.css/);
});
