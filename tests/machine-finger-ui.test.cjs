'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const M=require('../machine-references'),C=require('../bendcalc');

const base={machineId:'trumpf-v85',punch:'amada-p-11.101',die:'v16-88',radius:2,backgaugeMode:'stop'};

test('La ficha V85 muestra el editor de dedos sin precargar medidas ficticias',()=>{
 const html=M.html(C.validateSetup(base));
 assert.match(html,/Dedos individuales del tope trasero/);
 assert.match(html,/data-finger-add/);
 assert.match(html,/data-finger-save/);
 assert.match(html,/data-finger-remove/);
 assert.match(html,/data-finger-x-center/);
 assert.match(html,/Fondo X se aplica a la envolvente 3D solo cuando existe Centro X medido/);
 assert.match(html,/data-sheet-z-origin/);
 assert.match(html,/placeholder="Sin medir"/);
 assert.match(html,/Centro X es el datum de su envolvente en el eje X/);
 assert.match(html,/no la retracción necesaria/);
 assert.doesNotMatch(html,/value="120"/);
});

test('La ficha conserva las medidas guardadas al volver a abrir Máquinas',()=>{
 const setup=C.validateSetup({...base,fingerLayoutSource:'Medición manual',sheetZOriginMm:0,backgaugeFingers:[
  {id:'F1',xCenterMm:350,zMm:120,widthZmm:45,depthXmm:80,retractTravelMm:20},
  {id:'F2',xCenterMm:950,zMm:620,widthZmm:45,depthXmm:80,retractTravelMm:null}
 ]});
 const html=M.html(setup);
 assert.match(html,/value="F1"/);
 assert.match(html,/value="120"/);
 assert.match(html,/value="F2"/);
 assert.match(html,/data-finger-x-center value="350"/);
 assert.match(html,/value="Medición manual"/);
});

test('Los valores textuales guardados se escapan al renderizar la ficha',()=>{
 const setup=C.validateSetup({...base,fingerLayoutSource:'Medición <manual>',sheetZOriginMm:0,backgaugeFingers:[
  {id:'F&amp;1',zMm:120,widthZmm:45,depthXmm:80}
 ]});
 const html=M.html(setup);
 assert.match(html,/Medición &lt;manual&gt;/);
 assert.match(html,/F&amp;amp;1/);
});
