'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const K=require('../fold-kinematics.js');

const omega={name:'Perfil Omega',material:'S235JR',thickness:2,
 segments:[60,85,120,85,60],angles:[-90,90,90,-90],sequence:[1,2,4,3],
 setup:{radius:2,kFactor:.33,punch:'wila-p-15.630',die:'wila-d-25.105',backgaugeX:120}};

test('tercer golpe Omega B4 negativo conserva la transferencia física como no evaluada',()=>{
 const frame=K.frame(omega,2,.5);
 assert.equal(frame.scene.bend,4);
 assert.equal(frame.scene.turn,-90);
 assert.equal(frame.sheetTransferAssessment.evaluated,false);
 assert.equal(frame.sheetTransferAssessment.turnoverRequired,true);
 assert.equal(frame.sheetTransferAssessment.placementVerified,false);
 assert.ok(frame.sheetTransferAssessment.operations.every(op=>op.evaluated===false));
});

test('el visor 3D no publica colisiones nominales como si fueran válidas en pliegues negativos',()=>{
 const source=fs.readFileSync(require.resolve('../piece3d-view.js'),'utf8');
 assert.match(source,/negativeTransferPending=s\.turn<0&&f\.sheetTransferAssessment\?\.evaluated!==true/);
 assert.match(source,/spatial=negativeTransferPending\?null:P\.inspect/);
 assert.match(source,/c\.scan=negativeTransferPending\?null:S\.sample/);
 assert.match(source,/collisionGroups=negativeTransferPending\|\|s\.sheetPresented===false\?\[\]/);
 assert.match(source,/NO EVALUADO: el pliegue negativo requiere retirada/);
 assert.match(source,/disabled=!sweep/);
});
