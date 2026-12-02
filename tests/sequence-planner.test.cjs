const {test}=require('node:test');
const assert=require('node:assert/strict');
const B=require('../bendcalc.js');
const F=require('../forming2d.js');
const M=require('../machine-clearance.js');
const I=require('../interference2d.js');
const P=require('../sequence-planner.js');
const S=require('../sample-library.js');
const omega=S.get('perfil-omega').profile;
test('Asignación de dedos traseros se conserva por identidad B y valida IDs reales',()=>{
 const setup={...omega.setup,machineId:'trumpf-v85',
  backgaugeFingers:[{id:'F1',zMm:0,widthZmm:30,depthXmm:40},{id:'F2',zMm:120,widthZmm:30,depthXmm:40}],
  fingerLayoutSource:'Medición manual',sheetZOriginMm:0,sheetAxialRangeZmm:{minMm:0,maxMm:80,sheetZOriginMm:0},
  backgaugeFingerIdsByBend:[['F2','F1'],null,['F1'],null]};
 const profile={...omega,setup};
 const validated=B.validateSetup(setup);
 assert.deepEqual(validated.backgaugeFingerIdsByBend[0],['F2','F1']);
 assert.deepEqual(B.backgaugeTarget(profile,1).fingerIds,['F2','F1']);
 assert.deepEqual(B.backgaugeTarget(profile,3).fingerIds,['F1']);
 assert.equal(B.backgaugeTarget(profile,2).fingerIds,null);
 assert.throws(()=>B.validateSetup({...setup,backgaugeFingerIdsByBend:[['F9'],null,null,null]}),/no existe/);
 assert.throws(()=>B.validateSetup({...setup,backgaugeFingerIdsByBend:[['F1','F1'],null,null,null]}),/duplicados/);
 assert.throws(()=>B.validateSetup({...omega.setup,backgaugeFingerIdsByBend:[['F1']]}),/Configura primero/);
 const scene=F.scene(profile,0,1);
 assert.deepEqual(scene.stop.fingerIds,['F2','F1']);
 assert.deepEqual(scene.interferences.backgaugeAssessment.individualFingerLayout.assignedFingerIds,['F2','F1']);
 assert.equal(scene.interferences.backgaugeAssessment.individualFingerLayout.assignmentIntegrity.complete,true);
 assert.deepEqual(scene.interferences.backgaugeAssessment.individualFingerLayout.assignmentIntegrity.unknownFingerIds,[]);
 assert.equal(scene.interferences.backgaugeAssessment.individualFingerLayout.zEvaluated,false);
 assert.deepEqual(scene.machineSetup.sheetAxialRangeZmm,{minMm:0,maxMm:80,sheetZOriginMm:0});
 const axial=scene.interferences.backgaugeAssessment.individualFingerLayout.axialOverlapAssessment;
 assert.equal(axial.evaluated,true);
 assert.deepEqual(axial.overlapFingerIds,['F1']);
 assert.deepEqual(axial.noOverlapFingerIds,['F2']);
 assert.equal(axial.supportVerified,false);
 const corrupted={...scene,stop:{...scene.stop,fingerIds:['F9']}};
 const integrity=I.inspect(corrupted).backgaugeAssessment.individualFingerLayout.assignmentIntegrity;
 assert.equal(integrity.complete,false);
 assert.deepEqual(integrity.unknownFingerIds,['F9']);
 assert.match(integrity.reason,/no existen/);
 const duplicated=I.inspect({...scene,stop:{...scene.stop,fingerIds:['F1','F1']}}).backgaugeAssessment.individualFingerLayout.assignmentIntegrity;
 assert.equal(duplicated.complete,false);
 assert.deepEqual(duplicated.duplicateFingerIds,['F1']);
 assert.match(duplicated.reason,/repetidos/);
 const invalid=I.inspect({...scene,stop:{...scene.stop,fingerIds:['']}}).backgaugeAssessment.individualFingerLayout.assignmentIntegrity;
 assert.equal(invalid.complete,false);
 assert.deepEqual(invalid.invalidFingerIds,['']);
});

test('Altura de matriz es opcional y no se presupone en útiles sin cota',()=>{
 assert.equal(B.validateSetup(omega.setup).dieHeight,null);
 assert.equal(M.dieHeight(omega),null);
 assert.throws(()=>B.validateSetup({...omega.setup,dieHeight:-20}),/Altura de matriz/);
 assert.throws(()=>B.validateSetup({...omega.setup,dieHeight:999}),/Altura de matriz/);
 assert.equal(B.validateSetup({...omega.setup,dieHeight:60}).dieHeight,60);
});
test('Omega 85 mm / matriz H60: alerta explícita sin certificar choque real',()=>{
 const piece={...omega,setup:{...omega.setup,dieHeight:60}};
 const scan=M.inspect(piece,F.scene(piece,2,1));
 assert.ok(scan.alerts.some(a=>a.includes('omega')&&a.includes('85.0 mm')&&a.includes('H matriz 60 mm')));
 assert.equal(scan.physicallyValidated,false);
 assert.equal(scan.cncApproved,false);
 assert.equal(scan.dieHeight,60);
});
test('Sin altura: la mesa no puede considerarse verificada',()=>{
 const scan=M.inspect(omega,F.scene(omega,0,1));
 assert.equal(scan.tableGap,null);
 assert.ok(scan.alerts.some(a=>a.includes('desconocida')));
});
test('El buscador incorpora los cruces proyectados de sección 2D en cada paso',()=>{
 const partial=P.step(omega,[],1);
 assert.ok(Array.isArray(partial.projectedProximities));
 if(partial.projectedProximities.length){
  assert.ok(partial.riskCodes.includes('SECTION_PROXIMITY'));
  assert.ok(partial.issues.some(issue=>issue.includes('Cruce proyectado en sección 2D')));
 }
 assert.equal(partial.possibleCollision,partial.riskCodes.length>0);
});
test('Planificador: no pierde pliegues, respeta orden actual y no afirma que sea viable',()=>{
 const sample={...omega,setup:{...omega.setup,dieHeight:60}};
 const result=P.suggest(sample);
 assert.deepEqual(result.current.sequence,sample.sequence);
 assert.ok(result.best);
 assert.equal(result.best.sequence.length,4);
 assert.deepEqual([...result.best.sequence].sort((a,b)=>a-b),[1,2,3,4]);
 assert.ok(result.best.riskCount<=result.current.riskCount,'priorizar menos advertencias nominales');
 assert.equal(result.best.physicallyValidated,false);
 assert.equal(result.best.cncApproved,false);
 assert.ok(result.note.includes('NINGÚN orden'));
 assert.ok(result.searched>=24);
});
test('Planificador: controles contra búsqueda explosiva y otros perfiles',()=>{
 for(const item of ['escuadra-l','canal-u','perfil-z']){
  const out=P.suggest(S.get(item).profile);
  assert.ok(out.best);
  assert.equal(out.best.sequence.length,S.get(item).profile.angles.length);
 }
 assert.throws(()=>P.suggest(omega,{beamWidth:0}),/Límites/);
 const long={...omega,segments:Array(14).fill(50),angles:Array(13).fill(90),sequence:Array.from({length:13},(_,i)=>i+1)};
 const skipped=P.suggest(long);
 assert.equal(skipped.best,null);
 assert.ok(skipped.note.includes('12 pliegues'));
});

test('Datos de mesa y trancha: nunca se rellenan de forma ficticia',()=>{
 const result=B.validateSetup(omega.setup);
 for(const name of ['tableLeft','tableRight','ramWidth','ramBottomOffset'])assert.equal(result[name],null);
 assert.throws(()=>B.validateSetup({...omega.setup,tableLeft:-10}),/tableLeft/);
 assert.throws(()=>B.validateSetup({...omega.setup,ramWidth:0}),/ramWidth/);
 const same=B.validateSetup({...omega.setup,dieHeight:60,tableLeft:160,tableRight:170,ramWidth:110,ramBottomOffset:100});
 assert.equal(same.tableLeft,160);
 assert.equal(same.ramBottomOffset,100);
});
test('Recorte continuo de un segmento contra rectángulos nominales de máquina',()=>{
 const rect={minX:60,maxX:150,minY:60,maxY:100};
 assert.equal(M.overlapsSegmentRect({x:0,y:80},{x:170,y:80},1,rect),true);
 assert.equal(M.overlapsSegmentRect({x:0,y:20},{x:170,y:20},1,rect),false);
 assert.equal(M.overlapsSegmentRect({x:0,y:0},{x:0,y:200},1,rect),false);
 assert.equal(M.overlapsSegmentRect({x:50,y:80},{x:55,y:80},1,rect),false);
});
test('Avisos de choques con mesa y trancha frente a cotas y escena artificial',()=>{
 const profile={...omega,setup:{...omega.setup,dieHeight:60,tableLeft:160,tableRight:160,ramWidth:80,ramBottomOffset:80}};
 const fake={
  punchTipY:0,dieDepth:8,toolProfiles:{die:{outline:[{x:-20,y:0},{x:20,y:0},{x:20,y:60},{x:-20,y:60}]}},
  assembly:{left:{items:[{from:{x:-120,y:80},to:{x:-80,y:80},status:'realizado'}]},right:{items:[{from:{x:-10,y:-90},to:{x:10,y:-90},status:'pendiente'}]}},
  centerline:[],interferences:{problems:[]}
 };
 const scan=M.inspect(profile,fake);
 assert.equal(scan.evaluated,true);
 assert.equal(scan.evaluationScope,'2D_NOMINAL_ENVELOPE');
 assert.equal(scan.geometryVerified,false);
 assert.equal(scan.possibleTableContact,true);
 assert.equal(scan.possibleRamContact,true);
 assert.equal(scan.unknown.length,0);
 assert.ok(scan.alerts.some(x=>x.startsWith('MESA:')));
 assert.ok(scan.alerts.some(x=>x.startsWith('TRANCHA:')));
 assert.equal(scan.physicallyValidated,false);
 assert.equal(scan.cncApproved,false);
 const omitted=M.inspect({...profile,setup:{...profile.setup,tableLeft:null,tableRight:null,ramWidth:null,ramBottomOffset:null}},fake);
 assert.equal(omitted.possibleTableContact,false);
 assert.equal(omitted.possibleRamContact,false);
 assert.equal(omitted.unknown.length,4);
});
test('Muestreo del ciclo de doblado nunca certifica separación o seguridad',()=>{
 const profile={...omega,setup:{...omega.setup,dieHeight:60,tableLeft:180,tableRight:180,ramWidth:95,ramBottomOffset:100}};
 const scan=M.sweep(profile,1,{intervals:4});
 assert.equal(scan.frames,5);
 assert.equal(scan.continuousSweep,false);
 assert.equal(scan.evaluationScope,'DISCRETE_2D_NOMINAL');
 assert.equal(scan.geometryVerified,false);
 assert.equal(scan.incompleteGeometryFrames,scan.evaluatedFrames);
 assert.equal(scan.scopeCounts['2D_NOMINAL_ENVELOPE'],scan.evaluatedFrames);
 assert.equal(scan.cncApproved,false);
 assert.ok(Array.isArray(scan.events));
 assert.throws(()=>M.sweep(profile,0,{intervals:50}),/Muestreo/);
});
test('Los prismas 3D de mesa/trancha sólo aparecen con cotas aportadas',()=>{
 const T=require('../tooling3d.js'),Part=require('../piece3d.js');
 const base=F.scene(omega,0,.5),basic=T.assemble(Part.build(base,100),base);
 assert.equal(basic.groups.table,0);assert.equal(basic.groups.ram,0);
 const p={...omega,setup:{...omega.setup,dieHeight:60,tableLeft:180,tableRight:180,ramWidth:100,ramBottomOffset:100}};
 const sc=F.scene(p,0,.5),drawn=T.assemble(Part.build(sc,100),sc);
 assert.equal(drawn.groups.table,1);assert.equal(drawn.groups.ram,1);
 assert.ok(drawn.faces.some(f=>f.group==='ram'));
 assert.ok(drawn.faces.some(f=>f.group==='table'));
 assert.ok(drawn.vertices.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z)));
});

test('No se recomienda aplicar automáticamente ningún candidato con posibles interferencias nominales',()=>{
 const src={...omega,segments:[8,8],angles:[90],sequence:[1]};
 const out=P.suggest(src);
 assert.ok(out.best);
 assert.equal(out.best.riskCodes.includes('SHORT_FLANGE'),true);
 assert.ok(out.best.riskCount>0);
 assert.equal(out.recommended,null,'No aplicar a ciegas un pliegue con ala bajo el apoyo orientativo');
 assert.equal(out.best.status,'POSIBLES INTERFERENCIAS · REVISAR');
 assert.equal(out.best.physicallyValidated,false);
 assert.equal(out.best.cncApproved,false);
});
test('Informe de secuencia identifica el paso y las razones antes de aplicar',()=>{
 const p={...omega,setup:{...omega.setup,dieHeight:60,tableLeft:180,tableRight:180,ramWidth:95,ramBottomOffset:100}};
 const out=P.suggest(p);
 assert.ok(out.current.rows.every(x=>Array.isArray(x.riskCodes)&&typeof x.possibleCollision==='boolean'));
 assert.equal(out.current.riskCount,out.current.rows.reduce((n,row)=>n+row.riskCodes.length,0));
 assert.equal(out.best?.cncApproved,false);
 if(out.recommended)assert.equal(out.recommended.riskCount,0);
});

test('Secuencia automática bloqueada si se desconocen dimensiones de mesa o trancha',()=>{
 const p=S.get('escuadra-l').profile;
 const result=P.suggest(p);
 assert.ok(result.best);
 assert.ok(result.best.missingDimensions.length>=4);
 assert.equal(result.recommended,null,'Una máquina sin cotas no puede autorizar un orden automático');
 assert.equal(result.best.physicallyValidated,false);
 const partial={...p,setup:{...p.setup,dieHeight:60,tableLeft:180,tableRight:180}};
 const q=P.suggest(partial);
 assert.ok(q.best.missingDimensions.includes('Ancho de trancha'));
 assert.ok(q.best.missingDimensions.includes('Distancia punta-pie de trancha'));
 assert.equal(q.recommended,null,'No confundir datos parciales con validación de colisiones');
});
test('No se inventan dimensiones ni se cambian las cotas originales durante el cribado',()=>{
 const p=S.get('canal-u').profile,unchanged=JSON.stringify(p);
 const r=P.suggest(p);
 assert.equal(JSON.stringify(p),unchanged);
 assert.ok(r.current.missingDimensions.length>0);
 assert.ok(r.alternatives.every(x=>Array.isArray(x.missingDimensions)));
 if(r.recommended){
  assert.equal(r.recommended.riskCount,0);
  assert.equal(r.recommended.missingDimensions.length,0);
 }
});

test('La propuesta Omega 1,2,4,3 conserva riesgos y prohíbe CNC',()=>{
 const r=P.suggest(omega);assert.deepEqual(r.preferredOmega.sequence,[1,2,4,3]);
 assert.equal(r.preferredOmega.physicallyValidated,false);assert.equal(r.preferredOmega.cncApproved,false);
});

test('Secuencia Omega 1,2,4,3 detalla zonas de cada paso usando la misma escena 2D',()=>{
 const Section=require('../machine-section2d.js'),sequence=[1,2,4,3];
 const result=P.evaluate(omega,sequence);
 assert.deepEqual(result.sequence,sequence);
 assert.equal(result.rows.length,4);
 assert.equal(result.projectedGeometryVerified,false);
 const unique=new Set();
 for(let i=0;i<result.rows.length;i++){
  const chosen=sequence.slice(0,i+1),rest=[1,2,3,4].filter(x=>!chosen.includes(x));
  const scene=F.scene({...omega,sequence:[...chosen,...rest]},i,1),scan=Section.inspect(scene);
  const structure=scan.hits.filter(x=>!x.expectedContact).map(x=>x.component);
  const tools=scan.hits.filter(x=>x.expectedContact).map(x=>x.component);
  assert.deepEqual(result.rows[i].componentProximities,structure);
  assert.deepEqual(result.rows[i].toolContacts,tools);
  assert.equal(result.rows[i].projectedGeometryVerified,false);
  structure.forEach(x=>unique.add(x));
 }
 assert.deepEqual(new Set(result.projectedComponents),unique);
 assert.equal(result.cncApproved,false);
});

test('La inspección incluye B1 y B2 ya realizados aunque B3 siga pendiente al plegar B4',()=>{
 const K=require('../fold-kinematics.js'),I=require('../interference2d.js');
 const profile={...omega,sequence:[1,2,4,3]};
 const scene=K.frame(profile,2,1).scene;
 assert.equal(scene.bend,4);
 assert.deepEqual(scene.assembly.left.items.filter(x=>x.status==='realizado').map(x=>x.throughBend),[2,1]);
 const scan=I.inspect(scene);
 assert.deepEqual(scan.priorBendsEvaluated,[2,1]);
 assert.ok(scan.flangeClearances.length>=6,'Cada ala previa debe compararse con punzón, matriz y tope');
});

test('El cribado de máquina excluye la chapa retirada durante el movimiento X',()=>{
 const K=require('../fold-kinematics.js');
 const profile={...omega,sequence:[1,2,4,3],setup:{...omega.setup,
  backgaugeX:120,backgaugeByBend:[70,95,null,145],
  dieHeight:60,tableLeft:180,tableRight:180,ramWidth:95,ramBottomOffset:100}};
 const moving=K.frame(profile,1,.06).scene;
 assert.equal(moving.sheetPresented,false);
 const I=require('../interference2d.js');
 const flat=I.inspect(moving);
 assert.equal(flat.evaluated,false);
 assert.equal(flat.sheetPresented,false);
 assert.deepEqual(flat.problems,[]);
 assert.deepEqual(flat.flangeClearances,[]);
 assert.ok(flat.disclosure.includes('no se evalúan interferencias'));
 const skipped=M.inspect(profile,moving);
 assert.equal(skipped.evaluated,false);
 assert.equal(skipped.sheetPresented,false);
 assert.equal(skipped.possibleTableContact,false);
 assert.equal(skipped.possibleRamContact,false);
 assert.deepEqual(skipped.hits,[]);
 assert.ok(skipped.alerts.some(x=>x.includes('Chapa no presentada')));
 const scan=M.sweep(profile,1,{intervals:20});
 assert.ok(scan.nonEvaluatedFrames>=1);
 assert.equal(scan.evaluatedFrames+scan.nonEvaluatedFrames,scan.frames);
 assert.equal(scan.physicallyValidated,false);
 assert.equal(scan.cncApproved,false);
});

test('El planificador no recomienda una secuencia si la transferencia física sigue sin evaluar',()=>{
 const result=P.suggest(omega);
 assert.ok(result.best);
 assert.equal(result.best.unresolvedPhysicalOperations,omega.angles.length);
 assert.equal(result.best.rows.length,omega.angles.length);
 assert.ok(result.best.rows.every(row=>row.physicalTransferEvaluated===false));
 assert.ok(result.best.rows.every(row=>row.transferAssessment?.evaluated===false));
 assert.equal(result.recommended,null);
 assert.match(result.best.status,/TRANSFERENCIA FÍSICA NO EVALUADA|POSIBLES INTERFERENCIAS|MÁQUINA INCOMPLETA/);
 assert.equal(result.best.cncApproved,false);
});

test('Una pieza sin alertas geométricas tampoco se recomienda si la pose física no está evaluada',()=>{
 const simple={...omega,segments:[100,100],angles:[90],sequence:[1],
  setup:{...omega.setup,dieHeight:60,tableLeft:180,tableRight:180,ramWidth:95,ramBottomOffset:100}};
 const result=P.suggest(simple);
 assert.equal(result.best.riskCount,0);
 assert.equal(result.best.missingDimensions.length,0);
 assert.equal(result.best.projectedComponents.length,0);
 assert.equal(result.best.unresolvedPhysicalOperations,1);
 assert.equal(result.best.status,'TRANSFERENCIA FÍSICA NO EVALUADA · NO APLICABLE');
 assert.equal(result.recommended,null);
});

test('Preferencias de secuencia sólo ordenan alternativas y nunca eliminan alertas duras',()=>{
 const source={...omega,sequence:[3,2,1,4],angles:[90,90,-90,90]};
 const manual=P.suggest(source,{preference:'manual'});
 assert.deepEqual(manual.current.sequence,[3,2,1,4]);
 assert.deepEqual(manual.best.sequence,[3,2,1,4]);
 assert.equal(manual.recommended,null);
 assert.equal(manual.searched,0);
 assert.equal(manual.physicallyValidated,undefined);
 assert.equal(manual.current.physicallyValidated,false);
 const center=P.suggest(source,{preference:'center-first'});
 assert.equal(center.preference,'center-first');
 assert.ok(center.alternatives.length>0);
 assert.ok(center.alternatives.every(x=>x.riskCount>=0));
 assert.equal(center.recommended?.physicallyValidated??false,false);
 const defer=P.suggest(source,{preference:'defer-negative'});
 assert.equal(defer.preference,'defer-negative');
 assert.ok(defer.alternatives.length>0);
 assert.throws(()=>P.suggest(source,{preference:'inventada'}),/Preferencia/);
});
test('La preferencia central favorece el centro y aplazar negativos sólo es una heurística',()=>{
 const profile={angles:[90,90,-90,90],sequence:[1,2,3,4]};
 assert.equal(P.preferencePenalty(profile,[2,3,1,4],'center-first'),8);
 assert.equal(P.preferencePenalty(profile,[1,2,3,4],'defer-negative'),2);
 assert.equal(P.preferencePenalty(profile,[1,2,3,4],'balanced'),0);
 assert.equal(P.preferencePenalty(profile,[1,2,3,4],'manual'),0);
});

test('Cada paso conserva diagnóstico individual del tope para la ayuda contextual',()=>{
 const result=P.evaluate(omega,[1,2,4,3]);
 assert.equal(result.rows.length,4);
 for(const row of result.rows){
  assert.ok(row.backgaugeAssessment&&typeof row.backgaugeAssessment==='object');
  assert.equal(row.backgaugeAssessment.retractionAssessment.evaluated,false);
  assert.equal(row.backgaugeAssessment.z.evaluated,false);
 }
});


test('Posiciones X y Z del tope ligadas al identificador B, no al orden de ejecución',()=>{
 const setup={...omega.setup,backgaugePositionMode:'manual',backgaugeX:125,
  backgaugeByBend:[null,210,null,240],backgaugeZByBend:[-35,null,42,18],
  backgaugeZReference:'Origen Z máquina medido en plano de puesta a punto'};
 const a=B.backgaugeTarget(omega,1,setup),b=B.backgaugeTarget(omega,2,setup),
  c=B.backgaugeTarget(omega,3,setup),d=B.backgaugeTarget(omega,4,setup);
 assert.deepEqual([a.x,a.z,a.zSource],[125,-35,'por-pliegue']);
 assert.deepEqual([b.x,b.z,b.zSource],[210,null,'no definido']);
 assert.deepEqual([c.x,c.z,c.zSource],[125,42,'por-pliegue']);
 assert.deepEqual([d.x,d.z,d.zSource],[240,18,'por-pliegue']);
 const reordered={...omega,sequence:[1,2,4,3],setup};
 const stepForB4=F.scene(reordered,2,0);
 assert.equal(stepForB4.bend,4);
 assert.equal(stepForB4.stop.x,240);
 assert.equal(stepForB4.stop.z,18);
 assert.equal(stepForB4.stop.zReference,setup.backgaugeZReference);
 assert.equal(stepForB4.machineSetup.backgaugeZReference,setup.backgaugeZReference);
 assert.equal(stepForB4.stop.zSource,'por-pliegue');
});
test('Las coordenadas Z por pliegue exigen referencia y cotas válidas',()=>{
 assert.throws(()=>B.validateSetup({...omega.setup,backgaugeZByBend:[10],backgaugeZReference:''}),/referencia de las coordenadas Z/);
 assert.throws(()=>B.validateSetup({...omega.setup,backgaugeZByBend:[10001],backgaugeZReference:'Origen medido'}),/Tope Z B1/);
 assert.throws(()=>B.validateSetup({...omega.setup,backgaugeZByBend:Array(24).fill(null)}),/máximo 23/);
 const setup=B.validateSetup({...omega.setup,backgaugeZByBend:[null,0],backgaugeZReference:'Origen máquina medido'});
 assert.deepEqual(setup.backgaugeZByBend,[null,0]);
});


test('La referencia de Z se conserva antes de introducir las coordenadas individuales',()=>{
 const setup=B.validateSetup({...omega.setup,backgaugeZReference:'Origen Z máquina medido'});
 assert.equal(setup.backgaugeZReference,'Origen Z máquina medido');
 assert.equal(setup.backgaugeZByBend,undefined);
 const withZ=B.validateSetup({...setup,backgaugeZByBend:[12,null]});
 assert.equal(withZ.backgaugeZReference,'Origen Z máquina medido');
 assert.deepEqual(withZ.backgaugeZByBend,[12,null]);
});


test('El cribado axial de dedos exige datum común y no declara apoyo',()=>{
 const fingers=[{id:'F1',zMm:10,widthZmm:20,depthXmm:40},{id:'F2',zMm:80,widthZmm:20,depthXmm:40}];
 const mismatch=I.assessFingerAxialOverlap(fingers,['F1'],{minMm:0,maxMm:30,sheetZOriginMm:0},10);
 assert.equal(mismatch.evaluated,false);
 assert.match(mismatch.reason,/no coincide/);
 const result=I.assessFingerAxialOverlap(fingers,['F1','F2'],{minMm:0,maxMm:30,sheetZOriginMm:10},10);
 assert.equal(result.evaluated,true);
 assert.deepEqual(result.overlapFingerIds,['F1']);
 assert.deepEqual(result.noOverlapFingerIds,['F2']);
 assert.equal(result.results[0].overlapMm,20);
 assert.equal(result.contactVerified,false);
 assert.equal(result.supportVerified,false);
 assert.match(result.reason,/No demuestra contacto superficial/);
 const incomplete=I.assessFingerAxialOverlap([{id:'F1',zMm:10}],['F1'],{minMm:0,maxMm:30,sheetZOriginMm:10},10);
 assert.equal(incomplete.evaluated,false);
 assert.equal(incomplete.results[0].state,'GEOMETRIA_AXIAL_INCOMPLETA');
});
