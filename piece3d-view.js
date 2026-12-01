/* Plegar Pro Plus v0.25 — 3D kinematic sequence visualization.
 * Synchronized punch travel + active flange curvature, but no machine physics.
 */
(function(){
 'use strict';
 const K=window.PlegarFoldKinematics,H=window.PlegarOperatorHandling,Q=window.PlegarOperatorPoseSequence,M=window.PlegarPiece3D,T=window.PlegarTooling3D,A=window.PlegarSceneAudit3D,P=window.PlegarProximity3D,S=window.PlegarSweep3D,TL=window.PlegarSequenceTimeline,E=window.PlegarExamples3D;
 let active=null;
 const palette={sheet:{upper:'#479fc4',lower:'#225576',edge:'#9bd9f1'},punch:{cap:'#bccbd8',side:'#778e9e'},die:{cap:'#8599aa',side:'#354b5d'},gauge:{cap:'#d9ae68',side:'#926735'},table:{cap:'#8d9caa',side:'#4d5e6c'},ram:{cap:'#d3dbe5',side:'#78899c'}};
 function render(){
  const c=active;if(!c||!c.host.isConnected)return;
  const p=c.getData();
  if(c.operatorStep!==c.step){c.operatorStep=c.step;c.operatorProgress=0;c.manualPose=null;c.manualPoseConfirmed=false;}
  const f=K.frame(p,c.step,c.cycle),s=f.scene,sheet=M.build(s,c.width);
  const activeBend=p.sequence[c.step],handlingPlan=H.create(p,c.step,{requiresReorientation:p.angles[activeBend-1]<0}),handling=H.at(handlingPlan,c.operatorProgress);
  const signedVisible=s.turn<0&&!c.negativeMachineView;
  const combined=T.assemble(sheet,s,c.visible),audit=A.inspect(s,sheet),spatial=P.inspect(sheet,s);
  // Precompute sampled cycle once per step/setup/width; not on each animation frame.
  const scanKey=JSON.stringify([p,c.step,c.width]);
  if(c.scanKey!==scanKey){c.scan=S.sample(p,c.step,c.width);c.scanKey=scanKey;}
  const observed=S.at(c.scan,c.cycle);
  // Lock the camera around all travel phases; otherwise automatic fitting would
  // make a stationary matrix or gauge appear to move during animation.
  const cameraKey=JSON.stringify([p,c.step,c.width,c.yaw,c.elevation,c.visible]);
  if(c.cameraKey!==cameraKey){
   const limits=[0,.06,.12,.22,.5,.78,1].map(t=>{
    const x=K.frame(p,c.step,t).scene;
    return M.bounds(T.assemble(M.build(x,c.width),x,c.visible),c.yaw,c.elevation);
   });
   c.cameraBounds={minX:Math.min(...limits.map(b=>b.minX)),maxX:Math.max(...limits.map(b=>b.maxX)),minY:Math.min(...limits.map(b=>b.minY)),maxY:Math.max(...limits.map(b=>b.maxY))};
   c.cameraKey=cameraKey;
  }
  const projection=M.project(combined,c.yaw,c.elevation,c.zoom,c.cameraBounds);
  const rendering=window.PlegarMetalRender;
  const sectionScan=window.PlegarMachineSection2D.inspect(s),groupMap={'estructura-superior':'ram',mesa:'table',punzon:'punch',matriz:'die','tope-dedo':'gauge'};
  // Durante el traslado X la chapa NO está montada en la vista de máquina;
  // no colorear falsos solapes con una pieza hipotética que no está presente.
  const collisionGroups=s.sheetPresented===false?[]:sectionScan.hits.filter(h=>!h.expectedContact).map(h=>groupMap[h.id]).filter(Boolean);
  const visibleFaces=projection.faces.filter(q=>
   !(q.group==='sheet'&&(s.sheetPresented===false||(q.status==='pending'&&!c.showPending))));
  let markup;
  if(signedVisible){
   // El ángulo negativo corresponde al PLANO, no a un golpe invertido en la V.
   // Se representa la pieza aislada: no se inventa un volteo físico.
   const Signed=window.PlegarSignedFold3D,geom=Signed.build(p,c.step,f.formingProgress,c.width);
   const key=JSON.stringify([p,c.step,c.width,c.yaw,c.elevation]);
   if(c.signedCameraKey!==key){
    const bounds=[0,.5,1].map(v=>M.bounds(Signed.build(p,c.step,v,c.width),c.yaw,c.elevation));
    c.signedCameraBounds={minX:Math.min(...bounds.map(b=>b.minX)),maxX:Math.max(...bounds.map(b=>b.maxX)),
     minY:Math.min(...bounds.map(b=>b.minY)),maxY:Math.max(...bounds.map(b=>b.maxY))};
    c.signedCameraKey=key;
   }
   const projected=M.project(geom,c.yaw,c.elevation,c.zoom,c.signedCameraBounds);
   const surface=rendering.polys(geom,projected,'pp-live-metal',{material:p.material,highlightPrior:c.highlightPrior});
   markup=`<svg viewBox="0 0 900 480" class="p3-svg" data-p3-signed="true" role="img" aria-label="B${s.bend}: giro firmado ${s.turn} grados ABAJO de la pieza 3D, sin montaje físico">${rendering.defs('pp-live-metal')}${rendering.background('pp-live-metal')}${surface}<text x="16" y="30" fill="#b9edff" font-size="14">PIEZA 3D · B${s.bend} · ${s.turn}° ABAJO</text><text x="16" y="52" fill="#ffd09b" font-size="13">Giro actual: ${geom.signedAngle.toFixed(1)}° · ${f.phase.toUpperCase()}</text><text x="16" y="433" fill="#ffcf91" font-size="12">VISTA DEL PLANO · chapa fuera de la máquina, sin punzón ni matriz.</text><text x="16" y="453" fill="#ffcf91" font-size="12">Volteo físico NO simulado · NO CNC.</text></svg>`;
  }else{
   const polys=rendering.polys(combined,{faces:visibleFaces},'pp-live-metal',{material:p.material,highlightPrior:c.highlightPrior,collisionGroups});
   markup=`<svg viewBox="0 0 900 480" data-p3-sheet-presented="${s.sheetPresented!==false}" class="p3-svg" role="img" aria-label="${s.sheetPresented===false?'Tope X moviéndose con chapa fuera del área de plegado, retirada real no simulada':'Cinemática ilustrativa del plegado con movimiento del punzón y deformación nominal de la chapa'}">${rendering.defs('pp-live-metal')}${rendering.background('pp-live-metal')}${polys}<text x="16" y="30" fill="#a1d9f1" font-size="13">CICLO 3D · PASO ${s.step}/${s.steps} · ${f.phase.toUpperCase()} · ÁNGULO ${Math.round(f.scene.signedAngle*10)/10}°</text>${s.sheetPresented===false?'<text data-p3-preparation="true" x="16" y="414" fill="#ffd58e" font-size="15">PREPARACIÓN X · CHAPA FUERA DEL ÁREA · SIN CONTACTO</text>':''}<text x="16" y="454" fill="#eec48c" font-size="12">${s.sheetPresented===false?'Retirada y recolocación NO animadas':('Ancho '+c.width+' mm · '+(s.requiresTurnover?'GIRO NEGATIVO: VOLTEO PREVIO NO SIMULADO':'MONTAJE NOMINAL'))} · NO CNC</text></svg>`;
  }
  c.host.querySelector('.p3-camera-content').innerHTML=markup;
  const signedButton=c.host.querySelector('[data-p3="signed-view"]');
  if(signedButton){
   signedButton.hidden=s.turn>=0;
   signedButton.textContent=c.negativeMachineView?'↙ Ver giro negativo de la pieza':'⚙ Ver golpe nominal sobre V';
   signedButton.setAttribute('aria-pressed',String(signedVisible));
  }
  const names={punch:'Punzón',die:'Matriz',gauge:'Tope',table:'Mesa (cotas)',ram:'Trancha (cotas)'};
  for(const key of Object.keys(names)){
   const button=c.host.querySelector(`[data-p3-toggle="${key}"]`);
   button.setAttribute('aria-pressed',String(c.visible[key]));
   button.textContent=`${c.visible[key]?'☑':'☐'} ${names[key]}`;
  }
  c.host.querySelector('[data-p3-sheet="highlight"]').setAttribute('aria-pressed',String(c.highlightPrior));
  c.host.querySelector('[data-p3-sheet="pending"]').setAttribute('aria-pressed',String(c.showPending));
  const tooling=c.host.querySelector('.p3-mecos-tools'),lib=window.PlegarToolLibrary;
  if(tooling&&lib){
   if(!c.toolingReady){
    for(const [kind,items] of [['punch',lib.PUNCHES],['die',lib.DIES]]){
     tooling.querySelector('[data-p3-tool="'+kind+'"]').innerHTML=items.map(item=>
      '<option value="'+item.id+'">'+item.name.replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</option>').join('');
    }
    c.toolingReady=true;
   }
   const punch=tooling.querySelector('[data-p3-tool="punch"]'),die=tooling.querySelector('[data-p3-tool="die"]');
   if(punch.value!==p.setup.punch)punch.value=p.setup.punch;
   if(die.value!==p.setup.die)die.value=p.setup.die;
   const ref=p.setup.punch+'|'+p.setup.die;
   if(c.toolingRef!==ref){
    c.toolingRef=ref;
    const selected=lib.PUNCHES.find(t=>t.id===p.setup.punch),matrix=lib.DIES.find(t=>t.id===p.setup.die);
    const detail=tooling.querySelector('.p3-mecos-info');
    detail.textContent=(selected?(selected.profileFamily==='gooseneck'?'PATA DE CABRA · ':'PUNZÓN RECTO · ')+selected.code+
     ' · H '+selected.height+' mm · '+selected.angle+'° · R '+selected.nose+' mm':'Punzón sin ficha')+
     ' | '+(matrix?'Matriz '+(matrix.code||matrix.id)+' · V'+matrix.opening+' · '+matrix.angle+'°':'Matriz sin ficha')+
     '. CONTORNO RECONSTRUIDO, NO CAD CERTIFICADO.';
    const orig=tooling.querySelector('[data-p3-tool-source]');
    const page=selected&&(window.PlegarCatalogPages||[]).find(t=>t.codes.includes(selected.code));
    orig.hidden=!page;
    if(page)orig.href=page.src;else orig.removeAttribute('href');
   }
  }
  const min=audit.minimum;
  c.host.querySelector('.p3-clearance').textContent=`${audit.status}. Alas previas representadas: ${audit.priorBends.length} pliegues; tramos ilustrativos realizados ${audit.counts.completed}, pendientes ${audit.counts.pending}. ${min?`Separación plana mínima estimada: ${min.gap.toFixed(2)} mm frente a ${min.component} (${min.side}).`:'Sin medición de alas previas para este paso.'} Alertas geométricas: ${audit.warningCount}. NO valida colisiones 3D.`;
  const proximityText=spatial.minimum?`Mínimo estimado: ${spatial.minimum.mm.toFixed(2)} mm (${spatial.minimum.tool}, segmento ${spatial.minimum.segment}).`:'Sin alas previas que permita evaluar el modelo.';
  c.host.querySelector('.p3-proximity3d').textContent=`CRIBADO DE PRISMAS 3D NOMINALES (${p.setup.punch} / ${p.setup.die}) · ${spatial.verdict}. Tramos anteriores: ${spatial.evaluatedSegments}; pares evaluados: ${spatial.checkedPairs}. ${proximityText} NO acredita ausencia de colisiones ni sustituye datos CAD de herramientas.`;
  const sweep=c.scan;
  const pct=x=>x.percent.toFixed(1)+' %';
  const first=sweep.firstNear?`Primera proximidad observada: ${pct(sweep.firstNear)}, ${sweep.firstNear.tool}, segmento ${sweep.firstNear.segment}.`:'Ninguna proximidad observada en los instantes evaluados.';
  const machine=window.PlegarMachineClearance.inspect(p,s);
  c.host.querySelector('.p3-machine-envelope').textContent=(s.machineSetup.machineId==='trumpf-v85'?'TRUMPF V85 · ':'MÁQUINA · ')+(s.punchContact?s.punchContact.state+' · separación '+s.punchContact.gapMm.toFixed(2)+' mm · ':'')+'Matriz H '+(machine.dieHeight===null?'no introducida':machine.dieHeight+' mm')+' · '+(machine.possibleTableContact?'POSIBLE CONTACTO MESA. ':'')+(machine.possibleRamContact?'POSIBLE CONTACTO TRANCHA. ':'')+(machine.unknown.length?'Faltan cotas: '+machine.unknown.join(', ')+'. ':'')+(machine.machineId==='trumpf-v85'?'TRUMPF V85 · Contornos de sección según pantallas Cybelec; montaje y amarres pendientes.':'Perfil rectangular orientativo: sin CAD real ni seguridad CNC.');
  c.host.querySelector('.p3-sweep').textContent=`MUESTREO DEL CICLO · ${sweep.frames} posiciones, ${sweep.checkedPairs} pares. ${sweep.verdict}. ${first} ${sweep.minimum?`Mínimo observado ${sweep.minimum.mm.toFixed(2)} mm en ${pct(sweep.minimum)}.`:'Sin alas anteriores evaluables.'} Instante próximo al cursor ${pct(observed)}: ${observed.status}. NO constituye barrido continuo ni certificación de colisiones. NO CNC / SIN VERIFICAR.`;
  c.host.querySelector('.p3-sweep-marker').innerHTML=sweep.rows.filter(row=>row.minimum?.mm<=sweep.nearMm).map(row=>`<i title="Muestra ${row.percent.toFixed(1)} %: distancia nominal ${row.minimum.mm.toFixed(2)} mm" style="left:${row.percent}%"></i>`).join('');
  // Un movimiento X no es una operación de plegado: la chapa no está
  // presentada. No mostrar avisos de colisión como si estuviera montada.
  if(s.sheetPresented===false&&!signedVisible){
   const absent='PREPARACIÓN X: CHAPA FUERA DEL ÁREA. No se evalúan contacto ni colisiones durante este traslado ilustrativo. Retirada y recolocación físicas NO simuladas. NO CNC.';
   for(const selector of ['.p3-clearance','.p3-proximity3d','.p3-machine-envelope','.p3-sweep'])
    c.host.querySelector(selector).textContent=absent;
   c.host.querySelector('.p3-sweep-marker').innerHTML='';
  }
  c.host.querySelector('[data-p3="scan-export"]').disabled=false;
  const handlingPanel=c.host.querySelector('.p3-operator-handling');
  handlingPanel.querySelector('.p3-operator-phase').textContent=handling.label+' · '+Math.round(handling.phaseProgress*100)+' %';
  handlingPanel.querySelector('.p3-operator-progress').value=String(Math.round(c.operatorProgress*100));
  handlingPanel.querySelector('.p3-operator-sequence').innerHTML=handlingPlan.timeline.map(item=>'<li class="'+(item.id===handling.phase?'is-active':'')+'">'+item.label+'</li>').join('');
  const posePreview=handling.phase==='reorient'||handlingPlan.timeline.some(item=>item.id==='reorient'&&c.operatorProgress>=item.end);
  const poseBox=handlingPanel.querySelector('.p3-manual-pose-preview');
  if(poseBox){
   let poseMarkup='<p class="p3-pose-state">La pose solo se aplica cuando el operario la define y confirma durante la fase de reorientación.</p>';
   if(c.manualPoseConfirmed&&posePreview&&Q){
    try{
     const finished=K.frame(p,c.step,1).scene,base=M.build(finished,c.width);
     const sequence=Q.evaluate(handlingPlan,c.operatorProgress,base.vertices.map(v=>[v.x,v.y,v.z]),c.manualPose);
     const posed={...base,vertices:sequence.vertices.map(v=>({x:v[0],y:v[1],z:v[2]}))};
     const bounds=M.bounds(posed,c.yaw,c.elevation),projected=M.project(posed,c.yaw,c.elevation,c.zoom,bounds);
     const surface=rendering.polys(posed,projected,'pp-manual-pose',{material:p.material});
     poseMarkup='<p class="p3-pose-state">POSE MANUAL APLICADA · transformación rígida definida por el operario. Sin trayectoria entre posiciones.</p><div class="p3-pose-stage"><svg viewBox="0 0 900 480" class="p3-svg" role="img" aria-label="Vista independiente de la chapa con pose rígida definida manualmente">'+rendering.defs('pp-manual-pose')+rendering.background('pp-manual-pose')+surface+'<text x="16" y="30" fill="#b9edff" font-size="14">VISTA INDEPENDIENTE · POSE MANUAL</text><text x="16" y="454" fill="#ffcf91" font-size="12">Sin manos, trayectoria, agarre ni colisiones validadas · NO CNC</text></svg></div><p class="p3-pose-disclosure">'+sequence.disclosure+'</p>';
    }catch(error){poseMarkup='<p class="p3-pose-state" role="alert">No se ha podido generar la vista de pose: '+String(error.message).replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]))+'</p>';}
   }else if(!posePreview){
    poseMarkup+='<p class="p3-pose-disclosure">La definición y confirmación se habilitan al llegar a «Reorientar». La vista principal de la plegadora no se modifica.</p>';
   }else{
    poseMarkup+='<p class="p3-pose-disclosure">Introduce los parámetros geométricos y pulsa «Aplicar pose confirmada». No se deduce ningún giro automáticamente.</p>';
   }
   poseBox.innerHTML=poseMarkup;
  }
  c.host.querySelector('.p3-state').textContent=s.sheetPresented===false&&!signedVisible?
   'PREPARACIÓN X · CHAPA RETIRADA DEL ÁREA DE PLEGADO · TOPE X '+s.stop.x.toFixed(2)+' mm → '+s.stop.targetX.toFixed(2)+' mm. Contacto y colisiones con la chapa NO EVALUABLES en esta fase. Retirada y recolocación sin animar. NO CNC.':
   signedVisible?`PIEZA FIRMADA 3D · B${s.bend} ${s.turn}° · sin colocación ni trayectoria física de la chapa. Los informes de colisiones solo aplican a la hipótesis nominal del golpe en V.`:`Pliegue ${s.bend} · fase ${f.phase} · avance de conformado ${Math.round(f.formingProgress*100)} % · espesor ${s.thickness} mm · V${s.dieOpening} · punzón ${p.setup.punch} (${s.punchAngle}°) · matriz ${p.setup.die} · tope X ${s.stop.x} mm · ${combined.faces.length} caras ilustrativas`;
  c.host.querySelector('.p3-kinematics').textContent=s.sheetPresented===false&&!signedVisible?
   'REPOSICIONAMIENTO DEL TOPE X SIN CHAPA PRESENTADA · el cambio de la herramienta X se representa de forma ilustrativa, pero ni el agarre ni el traslado físico de la pieza están calculados. NO CNC.':
   signedVisible?`PLANO 3D FIRMADO · B${s.bend} ${(s.turn*f.formingProgress).toFixed(1)}° de ${s.turn}° ABAJO · orientación nominal de la pieza, no movimiento físico de la plegadora ni colisiones verificadas. NO CNC.`:`FASE: ${f.phase.toUpperCase()} · Punzón Y nominal ${f.punchY.toFixed(2)} mm · holgura de retirada ${f.punchLift.toFixed(2)} mm · ángulo representado ${f.angle.toFixed(1)}° · matriz fija · ${f.backgaugeMotion.active?'TOPE X '+f.backgaugeMotion.fromX.toFixed(1)+' → '+f.backgaugeMotion.toX.toFixed(1)+' mm; posición '+s.stop.x.toFixed(1)+' mm':'tope X nominal fijo durante el plegado'}. REPRODUCCIÓN SEGUIDA · desplazamiento X ilustrativo, sin velocidades ni recolocación física de la chapa. ${f.notice}. NO CNC / SIN VERIFICAR.`;
  c.host.querySelector('.p3-width').value=String(c.width);
  c.host.querySelector('.p3-progress').value=String(Math.round(c.cycle*100));
  c.host.querySelector('.p3-step').textContent=`Paso ${s.step} / ${s.steps}`;
  c.host.querySelector('.p3-cycle-progress').textContent=`${Math.round(c.cycle*100)} %`;
  c.host.querySelector('[data-p3="prev"]').disabled=c.step===0;
  c.host.querySelector('[data-p3="next"]').disabled=c.step===p.sequence.length-1;
  c.host.querySelector('[data-p3="play"]').textContent=c.playing?'⏸ Pausar':'▶ Reproducir sin pausas';
  c.host.querySelector('[data-p3="all"]').textContent=c.playing&&c.all?'⏸ Pausar secuencia':'⏵ Desde el primer pliegue';
  c.host.querySelector('[data-p3="play"]').setAttribute('aria-pressed',String(c.playing&&!c.all));
  c.host.querySelector('[data-p3="all"]').setAttribute('aria-pressed',String(c.playing&&c.all));
  const repeat=c.host.querySelector('.p3-loop');if(repeat)repeat.checked=c.loop;
  const key=JSON.stringify([p.sequence,p.angles]);
  if(c.orderKey!==key){
   c.host.querySelector('.p3-order-list').innerHTML=p.sequence.map((id,i)=>{
    const angle=p.angles[id-1],signed=(angle>0?'+':'')+angle+'°';
    return `<div class="p3-order-slot"><button data-p3-step="${i}" type="button" aria-label="Ver paso ${i+1}, B${id}, giro ${signed}">Paso ${i+1} · B${id} ${signed}</button><select data-p3-order="${i}" aria-label="Elegir pliegue para paso ${i+1}">${p.sequence.map((candidate,j)=>`<option value="${j+1}" ${id===j+1?'selected':''}>B${j+1} ${p.angles[j]>0?'+':''}${p.angles[j]}°</option>`).join('')}</select></div>`;
   }).join('');
   c.orderKey=key;
  }
  c.host.querySelectorAll('[data-p3-step]').forEach(btn=>{
   const current=Number(btn.dataset.p3Step)===c.step;
   btn.setAttribute('aria-current',current?'step':'false');
  });
 }
 function pause(){if(!active)return;active.playing=false;active.all=false;active.lastFrame=null;active.holdUntil=null;if(active.raf!==null){cancelAnimationFrame(active.raf);active.raf=null;}}
 function destroy(){pause();active?.touchCamera?.destroy();if(active?.host){active.host.onclick=null;active.host.oninput=null;active.host.onchange=null;}active=null;}
 function animation(now){
  const c=active;if(!c||!c.playing||!c.host.isConnected){pause();return;}
  if(c.lastFrame===null)c.lastFrame=now;
  const dt=Math.min(100,Math.max(0,now-c.lastFrame));c.lastFrame=now;
  if(c.holdUntil!==null){
   if(now>=c.holdUntil){
    c.holdUntil=null;c.step=0;c.cycle=0;
    c.onSelect(c.getData().sequence[0]);
   }
  }else{
   const next=TL.advance({step:c.step,cycle:c.cycle},dt,c.getData().sequence.length,{speed:c.speed});
   c.step=next.step;c.cycle=next.cycle;
   if(next.transition)c.onSelect(c.getData().sequence[c.step]);
   if(next.finished){
    if(c.loop){c.holdUntil=now+480;c.cycle=1;}
    else pause();
   }
  }
  // Mantener ~30 fps en móvil y mostrar la pieza terminada antes de repetir.
  if(c.lastPaint===null||now-c.lastPaint>=33||!c.playing){render();c.lastPaint=now;}
  if(c.playing)c.raf=requestAnimationFrame(animation);
 }
 function play(all=false){
  const c=active;if(!c)return;
  if(c.playing){pause();render();return;}
  if(all){c.step=0;c.cycle=0;c.onSelect(c.getData().sequence[0]);}
  else if(c.cycle>=1){c.step=0;c.cycle=0;c.onSelect(c.getData().sequence[0]);}
  c.playing=true;c.all=all;c.holdUntil=null;c.lastFrame=null;c.lastPaint=null;
  render();c.raf=requestAnimationFrame(animation);
 }
 function mount(host,getData,getSelection=()=>1,onSelect=()=>{}){
  destroy();if(!host)return;
  const p=getData(),prefs=window.PlegarSettings?.get?.()||{};
  const view={iso:[38,24],profile:[0,0],front:[90,0],top:[0,90]}[prefs.camera]||[38,24];
  active={host,getData,getSelection,onSelect,step:Math.max(0,p.sequence.indexOf(getSelection())),cycle:0,operatorProgress:0,width:window.PlegarEditor2D?.getWidth?.()||100,yaw:view[0],elevation:view[1],zoom:1,speed:Number(prefs.speed)||1,raf:null,playing:false,all:false,loop:prefs.repeat!==false,holdUntil:null,lastFrame:null,lastPaint:null,visible:{punch:true,die:true,gauge:true,table:true,ram:true},highlightPrior:true,showPending:true,negativeMachineView:false,manualPose:null,manualPoseConfirmed:false,signedCameraKey:null};
  host.innerHTML=`<section class="p3-view" aria-label="Simulación cinemática tridimensional ilustrativa"><div class="p3-heading"><div><strong>CINEMÁTICA 3D · CHAPA, PUNZÓN, MATRIZ Y TOPE</strong><small>Secuencia desde Programación 2D · referencias MECOS seleccionadas; contornos reconstruidos NO CAD</small></div><span>PREVISUALIZACIÓN v0.40</span></div><div class="p3-new-piece-actions"><button type="button" data-p3="new" class="p3-new-piece">＋ Crear nueva pieza 3D</button><span>Medidas, alas, arriba/abajo, punzón, matriz y orden de plegado</span></div><div class="p3-library-controls"><button type="button" data-p3="edit">✎ Editar pieza actual</button><button type="button" data-p3="library">▤ Mis piezas</button><button type="button" data-p3="save-library">Guardar pieza</button><small>Los cambios se reflejan en Programación 2D y 3D.</small></div><div class="example-gallery-wrap"><div class="example-gallery-title"><strong>CUATRO PIEZAS DE EJEMPLO</strong><small>Toca su silueta 3D para cargar el programa.</small></div><div class="example-gallery p3-example-gallery"></div></div><div class="p3-mecos-tools" role="group" aria-label="Seleccionar utillaje MECOS para simulación 3D"><strong>UTILLAJE MECOS · SÓLIDOS 3D</strong><label>Punzón<select data-p3-tool="punch" aria-label="Elegir punzón MECOS en simulación 3D"></select></label><label>Matriz<select data-p3-tool="die" aria-label="Elegir matriz MECOS en simulación 3D"></select></label><p class="p3-mecos-info" role="status"></p><a data-p3-tool-source href="#" target="_blank" rel="noopener noreferrer" hidden>Ver dibujo original MECOS</a></div><div class="p3-stage" aria-label="Arrastra con un dedo para mover la vista y pellizca con dos dedos para ampliar o alejar"><div class="p3-camera-content"></div></div><div class="p3-kinematics" role="status" aria-label="Fase de movimiento de plegado"></div><section class="p3-operator-handling" aria-label="Maniobra manual del operario"><div class="p3-operator-heading"><strong>MANIPULACIÓN MANUAL DE LA CHAPA</strong><span>Secuencia orientativa · no es una trayectoria 3D</span></div><p class="p3-operator-phase" role="status"></p><ol class="p3-operator-sequence"></ol><label>Recorrer las acciones manuales <input class="p3-operator-progress" type="range" min="0" max="100" step="1" value="0" aria-label="Progreso de la secuencia manual del operario"></label><small class="p3-operator-note">No se animan manos ni agarres. No se calcula el recorrido real de la chapa, ergonomía ni ausencia de colisiones. El operario debe comprobar apoyo, orientación y zona despejada presencialmente.</small><section class="p3-manual-pose" aria-label="Definición manual de pose rígida de la chapa"><strong>REORIENTACIÓN DEFINIDA POR EL OPERARIO</strong><p>Introduce una transformación geométrica en milímetros. El visor independiente no representa el recorrido físico.</p><div class="p3-pose-fields"><fieldset><legend>Pivote (mm)</legend><label>X<input type="number" step="0.1" value="0" data-p3-pose="pivot-x"></label><label>Y<input type="number" step="0.1" value="0" data-p3-pose="pivot-y"></label><label>Z<input type="number" step="0.1" value="0" data-p3-pose="pivot-z"></label></fieldset><fieldset><legend>Eje de giro</legend><label>X<input type="number" step="0.1" value="0" data-p3-pose="axis-x"></label><label>Y<input type="number" step="0.1" value="0" data-p3-pose="axis-y"></label><label>Z<input type="number" step="0.1" value="1" data-p3-pose="axis-z"></label></fieldset><fieldset><legend>Ángulo (°)</legend><label>Grados<input type="number" step="1" value="0" data-p3-pose="angle"></label></fieldset><fieldset><legend>Desplazamiento (mm)</legend><label>X<input type="number" step="0.1" value="0" data-p3-pose="translation-x"></label><label>Y<input type="number" step="0.1" value="0" data-p3-pose="translation-y"></label><label>Z<input type="number" step="0.1" value="0" data-p3-pose="translation-z"></label></fieldset></div><div class="p3-pose-actions"><button type="button" data-p3="pose-apply">Aplicar pose confirmada</button><button type="button" data-p3="pose-reset">Restablecer pose</button></div><div class="p3-manual-pose-preview" aria-live="polite"></div><small class="p3-pose-disclosure">Aplicar una pose no valida la trayectoria, la ergonomía, los agarres ni las colisiones. Confirmación presencial obligatoria.</small></section></section><div class="p3-state" role="status"></div><div class="p3-clearance" role="status" aria-label="Holguras orientativas en 2D"></div><div class="p3-proximity3d" role="status" aria-label="Cribado volumétrico nominal 3D"></div><div class="p3-machine-envelope" role="status" aria-label="Envolvente de mesa y trancha según medidas introducidas"></div><div class="p3-sweep" role="status" aria-label="Muestreo nominal de proximidades durante el ciclo"></div><div class="p3-sweep-marker" aria-hidden="true"></div><div class="p3-sweep-actions"><button data-p3="scan-export" type="button">Exportar informe de muestreo JSON</button></div><div class="p3-motion-controls" role="group" aria-label="Controles de cinemática de plegado"><button data-p3="play" type="button" aria-pressed="false">▶ Reproducir sin pausas</button><button data-p3="all" type="button" aria-pressed="false">⏵ Desde el primer pliegue</button><button data-p3="rewind" type="button">↤ Reiniciar paso</button><label class="p3-loop-control"><input class="p3-loop" type="checkbox" checked> Repetir secuencia</label><label>Velocidad <select class="p3-speed" aria-label="Velocidad de reproducción"><option value="0.5">0,5×</option><option value="1" selected>1×</option><option value="2">2×</option></select></label></div><div class="p3-order-controls" role="group" aria-label="Orden de plegado editable"><strong>ORDEN DE PLEGADO · Selecciona cada pliegue</strong><p>Elige el B para cada puesto: se mueve a esa posición desplazando los demás (igual que 2D), sin cambiar el ángulo del B.</p><div class="p3-order-list"></div></div><div class="p3-sheet-switch" role="group" aria-label="Visibilidad de la secuencia"><strong>CHAPA POR SECUENCIA</strong><button type="button" data-p3-sheet="highlight" aria-pressed="true">Destacar pliegues previos</button><button type="button" data-p3-sheet="pending" aria-pressed="true">Mostrar pendientes</button><span class="p3-legend"><i class="p3-prior-dot"></i> Realizados <i class="p3-active-dot"></i> Activo <i class="p3-pending-dot"></i> Pendientes</span></div><div class="p3-tool-switch" role="group" aria-label="Elementos 3D visibles"><strong>VISIBILIDAD</strong><button data-p3-toggle="punch" type="button" aria-pressed="true">☑ Punzón</button><button data-p3-toggle="die" type="button" aria-pressed="true">☑ Matriz</button><button data-p3-toggle="gauge" type="button" aria-pressed="true">☑ Tope</button><button data-p3-toggle="table" type="button" aria-pressed="true">☑ Mesa (cotas)</button><button data-p3-toggle="ram" type="button" aria-pressed="true">☑ Trancha (cotas)</button></div><div class="p3-controls"><button data-p3="prev" type="button">← Pliegue</button><span class="p3-step"></span><button data-p3="next" type="button">Siguiente →</button><button data-p3="signed-view" type="button" aria-pressed="false" hidden>⚙ Ver golpe nominal sobre V</button><button data-p3="profile" type="button">Vista de perfil</button><button data-p3="front" type="button">Frontal</button><button data-p3="top" type="button">Superior</button><button data-p3="iso" type="button">Isométrica</button><button data-p3="left" type="button">↶ Girar</button><button data-p3="right" type="button">↷ Girar</button><button data-p3="zin" type="button">+ Zoom</button><button data-p3="zout" type="button">− Zoom</button><button data-p3="reset" type="button">Restablecer vista</button></div><div class="p3-values"><label>Ciclo: aproximación → plegado → retirada <span class="p3-cycle-progress">0 %</span><input class="p3-progress" aria-label="Avance del ciclo cinemático" type="range" min="0" max="100" step="1" value="0"/></label><label>Ancho de previsualización (mm) <input class="p3-width" type="number" min="1" max="5000" step="1" value="100"/></label></div><p class="p3-disclosure">Cinemática esquemática: el punzón desciende, la chapa cambia de curvatura nominal y después el punzón se retira. No es el ciclo real de un control Cybelec, ni simula movimiento de topes/ejes, fuerza, contacto sólido, retorno elástico o recolocación de la pieza entre pliegues. Un pliegue negativo requiere reorientación física no calculada. Punzones y matrices seleccionados desde referencias MECOS con siluetas reconstruidas y cotas parcialmente documentadas; NO son CAD verificados del fabricante. Mesa, trancha y amarres siguen siendo envolventes de aproximación. v0.26 añade muestreo discreto de alas anteriores y prismas nominales; NO comprueba el espacio entre muestras ni el pliegue activo. No existen comprobaciones fiables de colisiones barridas. NO utilizar para fabricación, CNC ni seguridad.</p></section>`;
  const speedPref=host.querySelector('.p3-speed');if(speedPref)speedPref.value=String(active.speed);
  const repeatPref=host.querySelector('.p3-loop');if(repeatPref)repeatPref.checked=active.loop;
  active.touchCamera=window.PlegarTouchView.attach(host.querySelector('.p3-stage'),host.querySelector('.p3-camera-content'));
   host.querySelector('.p3-example-gallery').innerHTML=E.cards(p.name);
  host.onclick=e=>{
   if(!active||active.host!==host)return;
   const c=active;
   const ex=e.target.closest('[data-example-id]')?.dataset.exampleId;
   if(ex){const item=E.get(ex);if(item){
    pause();window.PlegarEditor2D.loadProfile(item.profile);
    c.step=0;c.cycle=0;c.width=item.width;c.cameraKey=null;c.scanKey=null;c.orderKey=null;
    host.querySelector('.p3-example-gallery').innerHTML=E.cards(item.profile.name);render();
   }return;}
   const stepBtn=e.target.closest('[data-p3-step]');
   if(stepBtn){pause();c.step=Math.max(0,Math.min(c.getData().sequence.length-1,Number(stepBtn.dataset.p3Step)));c.cycle=0;c.onSelect(c.getData().sequence[c.step]);render();return;}
   const sheetSwitch=e.target.closest('[data-p3-sheet]')?.dataset.p3Sheet;
   if(sheetSwitch==='highlight'){c.highlightPrior=!c.highlightPrior;render();return;}
   if(sheetSwitch==='pending'){c.showPending=!c.showPending;render();return;}
   const toggle=e.target.closest('[data-p3-toggle]')?.dataset.p3Toggle;
   if(toggle){if(toggle in c.visible){c.visible[toggle]=!c.visible[toggle];render();}return;}
   const k=e.target.closest('[data-p3]')?.dataset.p3;if(!k)return;
   const p=c.getData();
   if(k==='pose-apply'){
    const activeBend=p.sequence[c.step],plan=H.create(p,c.step,{requiresReorientation:p.angles[activeBend-1]<0});
    const phase=H.at(plan,c.operatorProgress);
    if(!plan.timeline.some(item=>item.id==='reorient')||!(phase.phase==='reorient'||plan.timeline.some(item=>item.id==='reorient'&&c.operatorProgress>=item.end))){
     c.manualPoseConfirmed=false;
     const box=host.querySelector('.p3-manual-pose-preview');if(box)box.innerHTML='<p class="p3-pose-state">Primero avanza hasta la fase de reorientación manual.</p>';
     return;
    }
    const read=key=>Number(host.querySelector('[data-p3-pose="'+key+'"]')?.value);
    const pose={pivot:['x','y','z'].map(a=>read('pivot-'+a)),axis:['x','y','z'].map(a=>read('axis-'+a)),angleDeg:read('angle'),translation:['x','y','z'].map(a=>read('translation-'+a))};
    if([...pose.pivot,...pose.axis,pose.angleDeg,...pose.translation].some(v=>!Number.isFinite(v))||Math.hypot(...pose.axis)<1e-12){
     const box=host.querySelector('.p3-manual-pose-preview');if(box)box.innerHTML='<p class="p3-pose-state" role="alert">Revisa los valores: todos deben ser números válidos y el eje no puede ser cero.</p>';
     return;
    }
    c.manualPose=pose;c.manualPoseConfirmed=true;render();return;
   }
   if(k==='pose-reset'){c.manualPose=null;c.manualPoseConfirmed=false;host.querySelectorAll('[data-p3-pose]').forEach(input=>{input.value=input.dataset.p3Pose.startsWith('axis-z')?'1':'0';});render();return;}
   if(k==='new'){pause();window.PlegarNewPiece.open({screen:'Programación 3D'});return;}
   if(k==='edit'){pause();window.PlegarNewPiece.open({screen:'Programación 3D',edit:true});return;}
   if(k==='library'){pause();window.PlegarPieceShelf.open({screen:'Programación 3D'});return;}
   if(k==='save-library'){pause();try{window.PlegarPieceShelf.saveActive();window.PlegarPieceShelf.open({screen:'Programación 3D'});}catch(error){window.alert('No se ha podido guardar la pieza: '+error.message);}return;}
   if(k==='scan-export'){
    const data=S.exportReport(c.scan),blob=new Blob([data],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=`plegar-pro-muestreo-3d-paso-${c.step+1}.json`;host.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);return;
   }
   if(k==='play'){play(false);return;}
   if(k==='all'){play(true);return;}
   if(k==='rewind'){pause();c.cycle=0;render();return;}
   if(k==='signed-view'){pause();c.negativeMachineView=!c.negativeMachineView;render();return;}
   if(k==='prev'||k==='next'){pause();c.step=Math.max(0,Math.min(p.sequence.length-1,c.step+(k==='next'?1:-1)));c.cycle=0;c.onSelect(p.sequence[c.step]);}
   if(k==='profile'){c.yaw=0;c.elevation=0;}
   if(k==='iso'){c.yaw=38;c.elevation=24;}
   if(k==='front'){c.yaw=90;c.elevation=0;}
   if(k==='top'){c.yaw=0;c.elevation=90;}
   if(k==='left')c.yaw-=15;if(k==='right')c.yaw+=15;
   if(k==='zin')c.zoom=Math.min(2.5,c.zoom+.1);if(k==='zout')c.zoom=Math.max(.5,c.zoom-.1);
   if(k==='reset'){c.yaw=38;c.elevation=24;c.zoom=1;c.touchCamera?.reset();}
   render();
  };
  host.oninput=e=>{
   if(!active||active.host!==host)return;
   if(e.target.matches('.p3-progress')){pause();active.cycle=Number(e.target.value)/100;}
   else if(e.target.matches('.p3-operator-progress')){active.operatorProgress=Number(e.target.value)/100;}
   else if(e.target.matches('.p3-width')){const value=Number(e.target.value);if(!Number.isFinite(value)||value<=0||value>5000)return;active.width=value;}
   else return;
   render();
  };
  host.onchange=e=>{
   if(!active||active.host!==host)return;
   const choice=e.target.closest('[data-p3-tool]');
   if(choice){
    const kind=choice.dataset.p3Tool,lib=window.PlegarToolLibrary;
    const items=kind==='punch'?lib?.PUNCHES:kind==='die'?lib?.DIES:null;
    if(!items?.some(item=>item.id===choice.value))return;
    const c=active;
    pause();c.cycle=0;c.scanKey=null;c.cameraKey=null;
    try{
     if(kind==='punch')window.PlegarEditor2D.setPunch(choice.value);
     else window.PlegarEditor2D.setDie(choice.value);
     render();
    }catch(error){
     c.host.querySelector('.p3-mecos-info').textContent='No se pudo cambiar la herramienta: '+error.message;
    }
    return;
   }
   if(e.target.matches('.p3-speed')){
    active.speed=Number(e.target.value);
    try{window.PlegarSettings?.set?.('speed',String(active.speed));}catch{}
    return;
   }
   if(e.target.matches('.p3-loop')){
    active.loop=!!e.target.checked;
    try{window.PlegarSettings?.set?.('repeat',active.loop);}catch{}
    if(!active.loop&&active.holdUntil!==null){pause();render();}
    return;
   }
   if(e.target.matches('[data-p3-order]')){
    const c=active,index=Number(e.target.dataset.p3Order),id=Number(e.target.value),order=c.getData().sequence.slice();
    if(!Number.isInteger(index)||index<0||index>=order.length||!order.includes(id))return;
    pause();const oldIndex=order.indexOf(id);order.splice(oldIndex,1);order.splice(index,0,id);
    if(window.PlegarEditor2D?.setSequence(order)){c.step=index;c.cycle=0;c.scanKey=null;c.cameraKey=null;c.orderKey=null;c.onSelect(id);}
    render();
   }
  };
  render();
 }
 window.PlegarPiece3DView={mount,destroy};
})();
