'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Sign=require('../signed-fold-view.js');
const Viewer=require('../tool-viewer-3d.js');
const Signed3D=require('../signed-fold-3d.js');
const L=require('../tool-library.js');
const part={name:'Segundo pliegue negativo',material:'S235',thickness:2,
 segments:[40,50,60],angles:[0,-90],sequence:[1,2],
 setup:{punch:'wila-p-15.700',die:'wila-d-25.407',radius:2,kFactor:.33}};
test('B2 -90 curva realmente ABAJO en el plano y se anima con su signo, no solo en texto',()=>{
 const start=Sign.model(part,1,0),middle=Sign.model(part,1,.5),end=Sign.model(part,1,1);
 assert.equal(start.bend,2);assert.equal(end.target,-90);
 assert.equal(middle.angle,-45);assert.equal(end.angle,-90);
 assert.ok(end.endpoints.right.y>end.pivot.y+1,'ALA B2 negativa debe bajar en coordenadas SVG');
 assert.ok(end.endpoints.right.y>middle.endpoints.right.y);
 const positive={...part,angles:[0,90]};
 assert.ok(Sign.model(positive,1,1).endpoints.right.y<0,'+90 arriba');
 assert.match(Sign.svg(part,1,.5),/data-f2-signed="true"/);
 assert.match(Sign.svg(part,1,.5),/B2 · −90° · ABAJO/);
 assert.match(Sign.svg(part,1,.5),/Ángulo actual: −45°/);
});
test('B2 y B1 con signos opuestos comparten el mismo plano final independientemente del orden de secuencia',()=>{
 const a={...part,angles:[90,-90],sequence:[1,2]};
 const b={...a,sequence:[2,1]};
 const x=Sign.model(a,1,1),y=Sign.model(b,1,1);
 const vectors=ps=>ps.slice(1).map((p,i)=>({x:+(p.x-ps[i].x).toFixed(5),y:+(p.y-ps[i].y).toFixed(5)}));
 assert.deepEqual(vectors(x.points),vectors(y.points),'La geometría final debe ser la misma, solo cambia el punto de montaje');
 assert.equal(x.target,-90);assert.equal(y.target,90);
});
test('B2 −90° pliega abajo tanto en 2D como en malla de pieza 3D, +90° arriba',()=>{
 const p2={...part,sequence:[1,2]};
 const down=Signed3D.build(p2,1,1,120);
 const pos=Signed3D.build({...p2,angles:[0,90]},1,1,120);
 assert.equal(down.turn,-90);assert.equal(pos.turn,90);
 assert.equal(down.signedAngle,-90);
 assert.equal(down.axisMode,'plano-firmado');
 assert.equal(down.sheetTurnoverSimulated,false);
 const endDown=down.vertices.slice(-4),endUp=pos.vertices.slice(-4);
 assert.ok(Math.min(...endDown.map(v=>v.y))>25,'−90 debe terminar debajo del eje de B2');
 assert.ok(Math.max(...endUp.map(v=>v.y))< -25,'+90 debe terminar encima del eje de B2');
 const halfway=Signed3D.build(p2,1,.5,120);
 assert.equal(halfway.signedAngle,-45);
 assert.ok(halfway.faces.every(f=>f.ids.every(i=>i>=0&&i<halfway.vertices.length)));
 assert.ok(halfway.vertices.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z)));
 assert.deepEqual(p2.angles,[0,-90],'No se deben modificar los ángulos originales');
});
test('visor 3D orbital usa la misma sección de catálogo y rota/voltea ambos tipos de útil',()=>{
 const tools=[L.PUNCHES.find(x=>x.code==='15.700'),L.PUNCHES.find(x=>x.code==='15.620'),L.DIES.find(x=>x.code==='25.407')];
 for(const tool of tools){
  assert.ok(tool,'Referencia perdida');
  const m=Viewer.model(tool);
  assert.ok(m.vertices.length>10&&m.faces.length>15);
  assert.ok(m.vertices.every(p=>[p.x,p.y,p.z].every(Number.isFinite)));
  const iso=Viewer.graphic(m,{yaw:40,pitch:24,zoom:1});
  const flipped=Viewer.graphic(m,{yaw:220,pitch:-24,zoom:1});
  assert.notEqual(iso,flipped);
  assert.match(iso,/MODELO 3D/);
  assert.match(iso,/NO CAD fabricante/);
  assert.match(flipped,/data-face="cap"/);
 }
 assert.deepEqual(Viewer.camera({yaw:-20,pitch:220,zoom:10}),{yaw:340,pitch:180,zoom:2.8});
 assert.throws(()=>Viewer.camera({yaw:NaN}),/Cámara/);
});


test('Omega: el tercer golpe es B4 y su ala derecha negativa baja en el plano 3D firmado',()=>{
 const omega={name:'Perfil Omega',material:'S235JR',thickness:2,
  segments:[60,85,120,85,60],angles:[-90,90,90,-90],
  sequence:[1,2,4,3],
  setup:{radius:2,kFactor:.33,punch:'wila-p-15.700',die:'wila-d-25.407',backgaugeX:120}};
 const step=2; // Tercer golpe de la secuencia: B4, no B3.
 const model=Sign.model(omega,step,1);
 assert.equal(model.bend,4);
 assert.equal(model.target,-90);
 assert.equal(model.pathDirection,'abajo');
 assert.ok(model.active[2].y>model.active[1].y,
  'En el tercer golpe B4 −90°, el ala exterior derecha debe bajar en el plano firmado.');
 assert.ok(Math.abs(model.active[2].x-model.active[1].x)<1e-8,
  'En B4 −90°, el ala exterior derecha debe descender sin desplazamiento lateral ficticio.');
 assert.ok(Math.abs(model.active[0].y-model.active[1].y)<1e-8,
  'El ala izquierda de B4 debe conservar la dirección del tramo anterior B3 pendiente.');
 const lengths=model.points.slice(1).map((point,i)=>Math.hypot(point.x-model.points[i].x,point.y-model.points[i].y));
 assert.deepEqual(lengths.map(v=>Math.round(v*1e6)/1e6),omega.segments,
  'La vista firmada no debe invertir ni deformar las longitudes de los cinco tramos Omega.');
 const mesh=Signed3D.build(omega,step,1,140);
 assert.equal(mesh.bend,4);
 assert.equal(mesh.turn,-90);
 assert.equal(mesh.axisMode,'plano-firmado');
 assert.equal(mesh.sheetTurnoverSimulated,false);
 assert.ok(mesh.vertices.every(v=>[v.x,v.y,v.z].every(Number.isFinite)));
 const svg=Sign.svg(omega,step,1);
 assert.match(svg,/B4 · −90° · ABAJO/);
 assert.match(svg,/Volteo de la chapa NO está calculado|volteo de la chapa NO está calculado/i);
});
