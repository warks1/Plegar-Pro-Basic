/* Programación 2D: editor de perfil geométrico y orden de pliegues.
   Ni la vista ni la longitud de ejes representan el desarrollo real, la fibra neutra,
   la recuperación elástica o una secuencia de fabricación validada. */
(function(){
'use strict';
const G = window.PlegarGeometry2D;
const C = window.PlegarBendCalc;
const L = window.PlegarToolLibrary;
const REF = window.PlegarManufacturerReferences;
let sourceFilter="all", sourceSelected=null;
const fromEditor = source => ({...G.validate(source),setup:C.validateSetup({...source.setup,backgaugePositionMode:source.setup?.backgaugePositionMode||'wing',machineId:source.setup?.machineId||'trumpf-v85'})});
const STORAGE='plegarpro-editor2d-v1';
const $ = selector => document.querySelector(selector);
const esc = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = n => new Intl.NumberFormat('es-ES',{maximumFractionDigits:2}).format(n);
const initial = {name:'Perfil omega (ejemplo)', material:'Acero S235JR', thickness:2, segments:[60,85,120,85,60], angles:[-90,90,90,-90], sequence:[1,2,4,3]};
// Migración MUY restrictiva: solo el ejemplo Omega intacto guardado por versiones
// antiguas con orden 1,2,3,4. Jamás modificar una pieza de usuario.
const oldDemo=fromEditor({...initial,sequence:[1,2,3,4]});
function migrateDefaultOmega(p){
 const v=fromEditor(p);
 const untouched=v.name===oldDemo.name&&v.material===oldDemo.material&&v.thickness===oldDemo.thickness&&
  JSON.stringify(v.segments)===JSON.stringify(oldDemo.segments)&&
  JSON.stringify(v.angles)===JSON.stringify(oldDemo.angles)&&
  JSON.stringify(v.sequence)===JSON.stringify(oldDemo.sequence)&&
  JSON.stringify({...v.setup,machineId:null})===JSON.stringify({...oldDemo.setup,machineId:null})&&
  JSON.stringify(v.bendOverrides??null)===JSON.stringify(oldDemo.bendOverrides??null);
 return untouched?{...v,sequence:[1,2,4,3]}:v;
}
let state = fromEditor(initial);
try {const raw=localStorage.getItem(STORAGE);if(raw){const saved=JSON.parse(raw);state=migrateDefaultOmega(saved);
 if(JSON.stringify(state.sequence)!==JSON.stringify(saved.sequence))
  localStorage.setItem(STORAGE,JSON.stringify(state));
}}catch { /* Mantener ejemplo por defecto si el perfil guardado está dañado. */ }
let planReference=null, planConfiguredId=null;
const Trace=window.PlegarPlanTrace;
let planVision={zoom:1,dx:0,dy:0,marking:false,pending:null,marks:[]};
function traceKey(id){return 'plegar-pro-plan-visual-v1:'+String(id).slice(0,100);}
function saveMarks(){if(!planReference)return;try{localStorage.setItem(traceKey(planReference.id),JSON.stringify(planVision.marks));}catch{inform('Las marcas no se pudieron guardar localmente.');}}
function loadMarks(id){try{return Trace.restore(JSON.parse(localStorage.getItem(traceKey(id))||'[]'));}catch(error){inform('Las marcas guardadas están dañadas o no se pueden leer; se inicia sin marcas.');return [];}}
function stageTransform(){const stage=$('#ed-plan-stage');if(stage)stage.style.transform=`translate(${planVision.dx}px,${planVision.dy}px) scale(${planVision.zoom})`;const z=$('#ed-plan-zoom-label');if(z)z.textContent=Math.round(planVision.zoom*100)+' %';}
function zoomPlan(factor){planVision.zoom=Trace.clamp(Math.round(planVision.zoom*factor*100)/100,1,5);if(planVision.zoom===1){planVision.dx=0;planVision.dy=0;}stageTransform();}
function bindPlanViewer(){const frame=$('#ed-plan-viewer');if(!frame)return;let gesture=null;
 frame.onwheel=e=>{e.preventDefault();zoomPlan(e.deltaY<0?1.2:1/1.2);};
 frame.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary)return;
  if(planVision.marking){const r=$('#ed-plan-stage')?.getBoundingClientRect();if(!r)return;const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
    try{const pt=Trace.point(x,y);if(!planVision.pending){planVision.pending=pt;}else{planVision.marks=Trace.append(planVision.marks,planVision.pending,pt);planVision.pending=null;saveMarks();}renderPlanReference();inform('Marca visual guardada. Confirma longitudes, ángulos y espesor en los campos: NO se infieren de la fotografía.');}catch(err){inform(err.message);}return;
  }
  if(planVision.zoom<=1)return;gesture={id:e.pointerId,x:e.clientX,y:e.clientY,dx:planVision.dx,dy:planVision.dy};frame.setPointerCapture?.(e.pointerId);
 };
 frame.onpointermove=e=>{if(!gesture||e.pointerId!==gesture.id)return;const limX=frame.clientWidth*(planVision.zoom-1)/2,limY=frame.clientHeight*(planVision.zoom-1)/2;planVision.dx=Trace.clamp(gesture.dx+e.clientX-gesture.x,-limX,limX);planVision.dy=Trace.clamp(gesture.dy+e.clientY-gesture.y,-limY,limY);stageTransform();};
 frame.onpointerup=frame.onpointercancel=e=>{if(gesture?.id===e.pointerId)gesture=null;};
 stageTransform();
}

let selected=1, undoStack=[], redoStack=[], isInitialized=false, orderPick=0, orderUsed=new Set();
let projectWidth=100;
try{const width=Number(localStorage.getItem('plegarpro-program-width-v1'));if(Number.isFinite(width)&&width>=1&&width<=5000)projectWidth=width;}catch(error){inform('No se pudo recuperar el ancho guardado del proyecto; se usa el valor predeterminado.');}
function clone(value){return JSON.parse(JSON.stringify(value));}
function inform(message){const el=$('#editor-status');if(el){el.textContent=message;el.setAttribute('role','status');}}
function persist(){try{localStorage.setItem(STORAGE,JSON.stringify(state));return true;}catch(e){inform('El navegador no pudo guardar los datos locales. Exporta un archivo JSON.');return false;}}
function modify(fn){
 const next=clone(state);
 fn(next);
 try{state=fromEditor(next);}catch(error){inform(error.message);return false;}
 undoStack.push(clone(fromEditor(lastState()))); // estado anterior exacto
 if(undoStack.length>50)undoStack.shift();redoStack=[];
 selected=Math.min(selected,state.angles.length);
 const saved=persist();render();if(!saved)inform('CAMBIO SOLO EN MEMORIA: no se pudo guardar en este dispositivo. Exporta el perfil JSON antes de cerrar.');return true;
}
// Se guarda la versión previa explícitamente al entrar en cada modificación.
let historySource=null;
function lastState(){return historySource || state;}
function edit(fn){historySource=clone(state);try{return modify(fn);}finally{historySource=null;}}
function history(action){const from=action==='undo'?undoStack:redoStack, to=action==='undo'?redoStack:undoStack;if(!from.length)return;to.push(clone(state));state=from.pop();selected=Math.min(selected,state.angles.length);const saved=persist();render();inform(saved?(action==='undo'?'Cambio deshecho.':'Cambio rehecho.'):'CAMBIO SOLO EN MEMORIA: no se pudo guardar en este dispositivo. Exporta el perfil JSON antes de cerrar.');}
function readNumber(input,min,max){const v=Number(input.value);if(!input.value.trim()||!Number.isFinite(v)||v<min||v>max){inform(`Valor no válido: ${input.getAttribute('aria-label')||input.name||'campo'}.`);render();return null;}return v;}
function draw(){
 const points=G.vertices(state);
 const minX=Math.min(...points.map(p=>p.x)), maxX=Math.max(...points.map(p=>p.x));
 const minY=Math.min(...points.map(p=>p.y)), maxY=Math.max(...points.map(p=>p.y));
 const scale=Math.min(600/Math.max(30,maxX-minX),322/Math.max(30,maxY-minY));
 const offX=(760-(maxX-minX)*scale)/2,offY=(460-(maxY-minY)*scale)/2;
 const cv=p=>({x:offX+(p.x-minX)*scale,y:offY+(p.y-minY)*scale});
 const coords=points.map(cv);
 const polylines=coords.map(p=>`${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
 const labels=coords.slice(0,-1).map((p,i)=>{
  const q=coords[i+1];const midX=(p.x+q.x)/2,midY=(p.y+q.y)/2;
  return `<text class="ed-dim" x="${midX.toFixed(2)}" y="${(midY-12).toFixed(2)}" text-anchor="middle">${fmt(state.segments[i])} mm</text>`;
 }).join('');
 const bends=coords.slice(1,-1).map((p,i)=>{
  const id=i+1,position=state.sequence.indexOf(i+1)+1;
  return `<g data-ed-bend="${id}" class="ed-bend-point ${selected===id?'current':''} ${orderUsed.has(id)?'ed-order-chosen':''}" role="button" tabindex="0" aria-label="Pliegue ${id}, ${state.angles[i]>0?'arriba':state.angles[i]<0?'abajo':'plano'}, paso ${position}; toca para ordenar"><circle cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r="21"/><text x="${p.x.toFixed(2)}" y="${(p.y+4).toFixed(2)}" text-anchor="middle">${id}</text><text class="ed-order-small" x="${p.x.toFixed(2)}" y="${(p.y+34).toFixed(2)}" text-anchor="middle">Paso ${position}</text></g>`;
 }).join('');
 $('#ed-svg').innerHTML=`<defs><pattern id="ed-grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M 24 0 L 0 0 0 24" fill="none" stroke="#21445c" stroke-width=".8"/></pattern></defs><rect width="760" height="460" fill="url(#ed-grid)"/><polyline points="${polylines}" stroke="#031321" stroke-width="13" fill="none" stroke-linejoin="round" stroke-linecap="round"/><polyline points="${polylines}" stroke="#5bc8ff" stroke-width="7" fill="none" stroke-linejoin="round" stroke-linecap="round"/>${labels}${bends}`;
 $('#ed-total').textContent=`${fmt(G.totalLength(state))} mm nominales entre vértices`;
 $('#ed-count').textContent=`${state.segments.length} tramos · ${state.angles.length} pliegues`;
}
function renderDimensionTable(){
 const host=$('#ed-dimensions-body');if(!host)return;
 let accumulated=0;
 host.innerHTML=state.segments.map((length,i)=>{
  accumulated+=length;
  const bend=i+1,hasBend=i<state.angles.length,angle=state.angles[i];
  return '<tr'+(hasBend&&selected===bend?' class="ed-dim-selected"':'')+'>'+
   '<th scope="row">Tramo '+(i+1)+'</th>'+
   '<td data-label="Longitud (mm)"><input data-ed-program-segment="'+i+'" type="number" inputmode="decimal" min="0.1" max="100000" step="0.1" value="'+length+'" aria-label="Medida del tramo '+(i+1)+' en milímetros"></td>'+
   '<td data-label="Pliegue">'+(hasBend?'<button type="button" data-ed-focus="'+bend+'" class="ed-dim-bend-button" aria-label="Seleccionar pliegue '+bend+'">B'+bend+'</button>':'—')+'</td>'+
   '<td data-label="Giro (°)">'+(hasBend?'<div class="ed-angle-pair"><input data-ed-program-angle="'+i+'" type="number" inputmode="decimal" min="0" max="179" step="0.1" value="'+Math.abs(angle)+'" aria-label="Grados del pliegue B'+bend+' sin signo negativo"><select data-ed-program-direction="'+i+'" aria-label="Sentido del pliegue B'+bend+'"><option value="up"'+(angle>=0?' selected':'')+'>↑ Arriba (+)</option><option value="down"'+(angle<0?' selected':'')+'>↓ Abajo (−)</option></select></div>':'—')+'</td>'+
   '<td data-label="Ri local (mm)">'+(hasBend?'<input data-ed-bend-radius="'+i+'" type="number" min="0.1" max="500" step="0.01" inputmode="decimal" placeholder="General" value="'+(state.bendOverrides?.[i]?.radius??'')+'" aria-label="Radio local del pliegue '+bend+' (vacío hereda Ri general)">':'—')+'</td>'+
   '<td data-label="K local">'+(hasBend?'<input data-ed-bend-k="'+i+'" type="number" min="0.2" max="0.6" step="0.001" inputmode="decimal" placeholder="General" value="'+(state.bendOverrides?.[i]?.kFactor??'')+'" aria-label="K local del pliegue '+bend+' (vacío hereda K general)">':'—')+'</td>'+
   '<td data-label="Tope X B'+bend+'">'+(hasBend?'<input data-ed-bend-gauge="'+i+'" type="number" min="1" max="10000" step="0.1" inputmode="decimal" placeholder="Según ala contigua" value="'+(state.setup.backgaugeByBend?.[i]??'')+'" aria-label="Tope X B'+bend+'; vacío usa modo automático o X manual">':'—')+'</td>'+
   '<td data-label="Tope Z B'+bend+'">'+(hasBend?'<input data-ed-bend-gauge-z="'+i+'" type="number" min="-10000" max="10000" step="0.1" inputmode="decimal" placeholder="Sin definir" value="'+(state.setup.backgaugeZByBend?.[i]??'')+'" aria-label="Tope Z B'+bend+' en mm; coordenada axial nominal">':'—')+'</td>'+
    '<td data-label="Dedo de tope B'+bend+'">'+(hasBend?'<select data-ed-bend-stop="'+i+'" aria-label="Tipo de tope del pliegue B'+bend+'"><option value=""'+(state.setup.backgaugeModeByBend?.[i]==null?' selected':'')+'>General</option><option value="stop"'+(state.setup.backgaugeModeByBend?.[i]==='stop'?' selected':'')+'>Tope 1 · Stop</option><option value="support"'+(state.setup.backgaugeModeByBend?.[i]==='support'?' selected':'')+'>Tope 2 · Support</option></select>':'—')+'</td>'+
    '<td data-label="Dedos asignados B'+bend+'">'+(hasBend?(Array.isArray(state.setup.backgaugeFingers)&&state.setup.backgaugeFingers.length?'<div class="ed-finger-choices" role="group" aria-label="Dedos asignados al pliegue B'+bend+'">'+state.setup.backgaugeFingers.map(f=>'<label class="ed-finger-choice"><input type="checkbox" data-ed-bend-finger="'+i+'" value="'+esc(f.id)+'"'+(state.setup.backgaugeFingerIdsByBend?.[i]?.includes(f.id)?' checked':'')+'><span>'+esc(f.id)+'</span></label>').join('')+'</div>':'Configura dedos individuales'):'—')+'</td>'+
   '<td data-label="Orden">'+(hasBend?'<select data-ed-program-position="'+bend+'" aria-label="Orden del pliegue '+bend+'">'+state.sequence.map((id,j)=>'<option value="'+(j+1)+'"'+(id===bend?' selected':'')+'>Paso '+(j+1)+'</option>').join('')+'</select>':'—')+'</td>'+
   '<td class="ed-dim-sum" data-label="Posición nominal">'+fmt(accumulated)+' mm</td></tr>';
 }).join('');
 const total=$('#ed-dimensions-total');
 if(total)total.textContent=state.segments.length+' tramos · '+state.angles.length+' pliegues · '+fmt(G.totalLength(state))+' mm nominales en cadena (NO desarrollo)';
}
function render(){
 if(!$('#ed-svg'))return;
 renderPlanReference();
 renderDimensionTable();
 $('#ed-name').value=state.name;
 $('#ed-material').value=state.material;
 $('#ed-thickness').value=String(state.thickness);
 $('#ed-radius').value=String(state.setup.radius);
 $('#ed-kfactor').value=String(state.setup.kFactor);
 $('#ed-basis').value=state.setup.dimensionBasis;
 $('#ed-quick-basis').value=state.setup.dimensionBasis;
 $('#ed-punch').value=state.setup.punch;
 $('#ed-die').value=state.setup.die;
 const hInput=$('#ed-die-height');if(hInput)hInput.value=state.setup.dieHeight===null?'':String(state.setup.dieHeight);
  for(const item of [{"key":"tableLeft","quick":"table-left"},{"key":"tableRight","quick":"table-right"},{"key":"ramWidth","quick":"ram-width"},{"key":"ramBottomOffset","quick":"ram-offset"}]){
   for(const sel of ['#ed-'+item.quick,'#ed-quick-'+item.quick]){const target=$(sel);if(target)target.value=state.setup[item.key]===null?'':String(state.setup[item.key]);}
  }
 $('#ed-backgauge').value=String(state.setup.backgaugeX);
 const zReference=$('#ed-backgauge-z-reference');if(zReference)zReference.value=state.setup.backgaugeZReference||'';
 const gaugeMode=$('#ed-backgauge-mode');if(gaugeMode)gaugeMode.value=state.setup.backgaugePositionMode;
 const fingerJson=$('#ed-finger-layout-json');if(fingerJson)fingerJson.value=JSON.stringify({source:state.setup.fingerLayoutSource||'',sheetZOriginMm:state.setup.sheetZOriginMm??null,sheetAxialRangeZmm:state.setup.sheetAxialRangeZmm??null,fingers:state.setup.backgaugeFingers||[]},null,2);
 const planWidth=$('#ed-plan-width');if(planWidth)planWidth.value=String(projectWidth);
 for(const [field,value] of Object.entries({
  material:state.material,thickness:state.thickness,punch:state.setup.punch,die:state.setup.die,
  radius:state.setup.radius,kfactor:state.setup.kFactor,backgauge:state.setup.backgaugeX,width:projectWidth,height:state.setup.dieHeight===null?'':state.setup.dieHeight
 })){const input=$('#ed-quick-'+field);if(input)input.value=String(value);}
 const quickOrder=$('#ed-quick-order');
 if(quickOrder){quickOrder.textContent=orderPick?'Asignando paso '+orderPick+' · toca la pieza':'☞ Elegir orden tocando los pliegues';quickOrder.setAttribute('aria-pressed',String(orderPick>0));}
 const diagnostics=$('#ed-quick-analysis');
 if(diagnostics)try{
  const a=window.PlegarEngineeringChecks.analyse(state,{width:projectWidth});
  diagnostics.textContent='V≈8×e: '+fmt(a.vNominal)+' mm · V/e: '+fmt(a.vRatio)+
   ' · Desarrollo: '+(a.flat===null?'no calculable':fmt(a.flat)+' mm')+
   ' · Fuerza aproximada: '+(a.forceKN===null?'sin resistencia':fmt(a.forceKN)+' kN / '+fmt(a.tonnes)+' t')+
   ' · '+a.warnings.slice(0,3).join(' · ')+'. Orientativo; NO datos CNC.';
 }catch(error){diagnostics.textContent='Datos por revisar: '+error.message;}
 const workplan=$('#ed-workplan');if(workplan)try{
  workplan.innerHTML=window.PlegarWorkplan.html(window.PlegarWorkplan.build(state,{width:projectWidth}));
 }catch(error){workplan.textContent='Hoja de plegado no disponible: '+error.message;}

 $('#ed-tool-punch').textContent=L.details(L.get('punch',state.setup.punch));
 const auto=$('#ed-auto-plan');if(auto)try{
  const result=window.PlegarSequencePlanner.suggest(state),best=result.best,eligible=result.recommended;
  const height=window.PlegarMachineClearance.dieHeight(state),unknown=best?.missingDimensions||[];
  const pendingPhysical=[...new Map((best?.rows||[]).flatMap(row=>row.transferAssessment?.operations||[]).filter(op=>op.evaluated===false).map(op=>[op.id,op.label||op.id])).entries()].map(([,label])=>label);
  auto.innerHTML='<strong>ORDEN INTELIGENTE · CRIBADO NOMINAL (NO CNC)</strong>'+
   '<p>Matriz H: '+(height===null?'desconocida':fmt(height)+' mm')+' · Orden actual: '+result.current.sequence.join(' → ')+' · Puntuación '+fmt(result.current.score)+'</p>'+
   (best?'<p>Mejor candidato nominal: <b>'+best.sequence.join(' → ')+'</b> · puntuación '+fmt(best.score)+' · <strong>'+esc(best.status)+'</strong> · alertas '+best.riskCount+'.</p>':'<p>'+esc(result.note)+'</p>')+
   (result.preferredOmega?'<p>OMEGA · secuencia para estudio: <b>1 → 2 → 4 → 3</b> · '+result.preferredOmega.riskCount+' alertas nominales. SIN VALIDAR COLISIONES. <button type="button" id="ed-omega-proposal">Usar propuesta en la simulación (NO CNC)</button></p>':'')+
   (result.preferredOmega?'<p>Revisión de zonas para Omega (sección reconstruida o ilustrativa): '+
    esc(result.preferredOmega.rows.map(row=>'Paso '+row.position+' / B'+row.bend+': '+(row.componentProximities.join(', ')||'sin cruce estructural proyectado')).join(' · '))+
    '. Los contactos de conformado con punzón/matriz no se consideran choque por sí solos. NO CNC.</p>':'')+
   (!eligible&&best?'<p role="alert">Aplicación automática BLOQUEADA: '+
     (best.projectedComponents.length?'Proximidad proyectada en '+esc(best.projectedComponents.join(', '))+'. ':'')+
     (best.riskCount?'posibles interferencias modeladas ('+best.riskCount+'). ':'')+
     (unknown.length?'Faltan medidas locales: '+esc(unknown.join(', '))+'. ':'')+
     'Operaciones físicas sin evaluar: '+esc(pendingPhysical.join(', ')||'sin desglose disponible')+'. Los candidatos nominales NO acreditan ausencia de colisiones ni autorización de fabricación.</p>':'')+
   '<p>'+esc((best?.issues||result.current.issues).filter(x=>/omega|mesa|Trancha|Matriz H|altura/i.test(x)).slice(0,3).join(' · ')||'Falta validar geometría de trancha, mesa, útiles y recolocación con cotas reales.')+'</p>'+
   '<p>'+esc(result.note)+'</p>'+
   (unknown.length?'<p>Cotas pendientes: '+esc(unknown[0])+'</p>':'');
  const b=$('#ed-apply-auto');if(b){b.disabled=!eligible||eligible.sequence.every((v,i)=>v===state.sequence[i]);b.title=eligible?'Cotas introducidas y sin alertas nominales; comprobar en máquina: NO CNC':
    'Bloqueado: transferencia física, cotas o interferencias sin validar. No aplicar como proceso de fabricación.';}
 }catch(error){auto.textContent='Secuenciador pendiente de revisar: '+error.message;}
 $('#ed-tool-die').textContent=L.details(L.get('die',state.setup.die));
 const toolDrawings=$('#ed-tool-drawings'),drawings=window.PlegarCatalogToolView;
 if(toolDrawings&&drawings){
  const punchTool=L.get('punch',state.setup.punch),dieTool=L.get('die',state.setup.die);
  toolDrawings.innerHTML=[punchTool,dieTool].filter(Boolean).map(tool=>
   '<div class="ed-tool-preview"><strong>'+esc(tool.kind==='punch'?'Punzón · ':'Matriz · ')+esc(tool.name)+'</strong>'+
   drawings.cardArt(tool)+'</div>').join('');
 }
 renderOfficialReferences();
 $('#ed-segments').innerHTML=state.segments.map((length,i)=>`<label class="ed-cell"><span>Tramo ${i+1} (mm)</span><input type="number" min="0.1" max="100000" step="0.1" inputmode="decimal" data-ed-segment="${i}" aria-label="Longitud tramo ${i+1}" value="${length}"></label>`).join('');
 $('#ed-angles').innerHTML=state.angles.map((value,i)=>`<div class="ed-cell"><label for="ed-unsigned-${i}">Grados del pliegue B${i+1}</label><input id="ed-unsigned-${i}" type="number" min="0" max="179" step="0.1" inputmode="decimal" data-ed-angle="${i}" aria-label="Grados positivos del pliegue B${i+1}" value="${Math.abs(value)}"><label for="ed-sign-${i}">Sentido</label><select id="ed-sign-${i}" data-ed-direction="${i}" aria-label="Sentido B${i+1}"><option value="up" ${value>=0?'selected':''}>↑ Arriba (+)</option><option value="down" ${value<0?'selected':''}>↓ Abajo (−)</option></select><small>Resultado: ${value>0?'+':''}${fmt(value)}°</small></div>`).join('');
 $('#ed-order').innerHTML=state.sequence.map((id,i)=>`<div class="ed-order-slot"><button class="ed-order-item ${selected===id?'current':''}" data-ed-select="${id}" type="button" aria-pressed="${selected===id}"><strong>${i+1}</strong> Pliegue ${id} <small>${state.angles[id-1]>0?'+':''}${fmt(state.angles[id-1])}°</small></button><label class="ed-order-position">Posición <select data-ed-position="${id}" aria-label="Posición en secuencia del pliegue ${id}">${state.sequence.map((_,j)=>`<option value="${j+1}" ${i===j?'selected':''}>${j+1}</option>`).join('')}</select></label></div>`).join('');
 const orderButton=$('#ed-order-pick');if(orderButton){orderButton.textContent=orderPick?'✓ Marcando paso '+orderPick+' · toca pliegues':'☞ Elegir orden tocando los pliegues';orderButton.setAttribute('aria-pressed',String(orderPick>0));}
 const gallery=$('#ed-example-gallery');if(gallery&&window.PlegarExamples3D)gallery.innerHTML=window.PlegarExamples3D.cards(state.name);
 $('#ed-undo').disabled=!undoStack.length;$('#ed-redo').disabled=!redoStack.length;
 $('#ed-remove').disabled=state.segments.length<=2;
 $('#ed-up').disabled=state.sequence.indexOf(selected)<=0;
 $('#ed-down').disabled=state.sequence.indexOf(selected)>=state.sequence.length-1;
 draw();renderCalc();window.PlegarForming2D?.refresh();inform('Perfil actualizado. Estimación de desarrollo no validada para fabricación.');
}
function renderPlanReference(){
 const target=$('#ed-plan-reference');if(!target)return;
 if(!planReference){target.hidden=true;target.innerHTML='';return;}
 const previous={};for(const id of ['length1','length2','angle','thickness'])previous[id]=$('#ed-plan-'+id)?.value??'';
 target.hidden=false;const valid=planConfiguredId===planReference.id;
 const src=planReference.preview||planReference.thumbnail||'';
 const pic=/^(data:image\/(jpeg|png|webp);base64,|planos\/trenirtrade\/(?:vistas|miniaturas)\/)/.test(src)?`<img src="${esc(src)}" alt="Plano de referencia ampliable" draggable="false" loading="eager"/>`:'<span class="ed-plan-unavailable">Este plano no tiene imagen disponible; abre el PDF original.</span>';
 const marks=Trace.svg(planVision.marks,planVision.pending);
 const markText=planVision.pending?'Marca el segundo extremo para completar la línea.':planVision.marks.length?`${planVision.marks.length} marcas visuales guardadas (B1–B${planVision.marks.length}). No contienen cotas.`: 'Aún no hay líneas marcadas sobre el plano.';
 target.innerHTML=`<div class="ed-plan-header"><strong>PLANO EN PROGRAMACIÓN · ${esc(planReference.name)}</strong><span>${esc(planReference.source)}</span></div>
 <div class="ed-plan-visual"><div class="ed-plan-visual-toolbar" role="toolbar" aria-label="Visor del plano"><button type="button" id="ed-plan-zoom-out" aria-label="Reducir plano">− Zoom</button><span id="ed-plan-zoom-label">100 %</span><button type="button" id="ed-plan-zoom-in" aria-label="Ampliar plano">+ Zoom</button><button type="button" id="ed-plan-zoom-reset">Centrar</button><button type="button" id="ed-plan-mark-mode" aria-pressed="${planVision.marking}" class="${planVision.marking?'active':''}">✎ Marcar pliegue</button><button type="button" id="ed-plan-undo-mark" ${planVision.marks.length||planVision.pending?'':'disabled'}>Deshacer marca</button></div>
 <div id="ed-plan-viewer" class="ed-plan-viewer ${planVision.marking?'is-marking':''}" aria-label="Visor del plano. Usa zoom y arrastra para desplazarte. Marca dos extremos por línea visual." tabindex="0"><div class="ed-plan-stage" id="ed-plan-stage">${pic}<svg class="ed-plan-overlay" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">${marks}</svg></div></div><p class="ed-plan-visual-note" id="ed-plan-visual-note">${markText} ${planVision.marking?'Modo marcar activo: pulsa dos puntos sobre el dibujo.':'Usa +/− para ampliar y arrastra con un dedo para mover.'}</p></div>
 <div class="ed-plan-body"><div><p><b>${valid?'Perfil editable creado':'Geometría pendiente de introducir'}</b>. Las marcas son orientativas; el simulador utiliza solo las medidas y ángulos confirmados manualmente. <b>SIN VERIFICAR / NO CNC.</b></p><div class="ed-plan-inputs"><label>Tramo 1 (mm)<input id="ed-plan-length1" type="number" min="0.1" max="100000" step="0.1" value="" placeholder="Ej. 30" /></label><label>Tramo 2 (mm)<input id="ed-plan-length2" type="number" min="0.1" max="100000" step="0.1" value="" placeholder="Ej. 30" /></label><label>Ángulo firmado (°)<input id="ed-plan-angle" type="number" min="-179" max="179" value="" placeholder="Ej. 90" /></label><label>Espesor (mm)<input id="ed-plan-thickness" type="number" min="0.1" max="100" step="0.1" value="" placeholder="Ej. 1.5" /></label></div><div class="ed-actions"><button id="ed-plan-create" type="button">Crear perfil 2D desde las medidas indicadas</button><button id="ed-plan-sim2d" type="button" ${!valid?'disabled':''}>Simular 2D</button><button id="ed-plan-sim3d" type="button" ${!valid?'disabled':''}>Simular 3D</button></div>${planReference.pdfUrl?`<a href="${esc(planReference.pdfUrl)}" target="_blank" rel="noopener noreferrer">Abrir PDF original en otra pestaña</a>`:''}</div></div>`;
 for(const [id,value] of Object.entries(previous))if($('#ed-plan-'+id))$('#ed-plan-'+id).value=value;
 bindPlanViewer();
}
function setPlanReference(ref){if(!ref||!ref.id)return;const changed=planReference?.id!==ref.id;planReference=ref;planConfiguredId=null;if(changed)planVision={zoom:1,dx:0,dy:0,marking:false,pending:null,marks:loadMarks(ref.id)};renderPlanReference();}
function configurePlan(){if(!planReference)return;const ids=['length1','length2','angle','thickness'];const values=ids.map(id=>Number($('#ed-plan-'+id)?.value));if(ids.some((id,i)=>!$('#ed-plan-'+id)?.value.trim()||!Number.isFinite(values[i]))||values[0]<=0||values[1]<=0||values[0]>100000||values[1]>100000||Math.abs(values[2])>179||Math.abs(values[2])<.01||values[3]<.1||values[3]>100){inform('Introduce dos tramos positivos, un ángulo distinto de 0° y el espesor real del plano.');return;}
 const previous=clone(state);try{state=fromEditor({name:planReference.name.replace(/\.pdf$/i,''),material:'Acero S235JR',thickness:values[3],segments:values.slice(0,2),angles:[values[2]],sequence:[1]});}catch(e){inform(e.message);return;}
 undoStack.push(previous);redoStack=[];selected=1;planConfiguredId=planReference.id;persist();render();inform('Perfil inicial creado desde las medidas que has introducido. Completa los demás pliegues antes de simular. NO CNC.');}
function renderOfficialReferences(){
 const dropdown=$('#ed-ref-item'), filter=$('#ed-ref-filter');if(!dropdown||!REF)return;
 filter.value=sourceFilter;
 const items=REF.list(sourceFilter);
 if(!items.some(r=>r.id===sourceSelected))sourceSelected=items[0]?.id||null;
 dropdown.innerHTML=items.map(r=>`<option value="${esc(r.id)}">${esc(r.model)} (${esc(r.orderNumber)})</option>`).join('');
 dropdown.value=sourceSelected||'';
 const record=REF.get(sourceSelected);
 if(!record)return;
 $('#ed-ref-family').textContent=`${record.manufacturer} · ${record.family} · ref. ${record.orderNumber}`;
 $('#ed-ref-dimensions').textContent=REF.summary(record);
 $('#ed-ref-mounting').textContent=`${record.mounting}. ${record.note}`;
 $('#ed-ref-origin').textContent=`Fuente: ${record.source.title} · consultada ${record.source.inspected} · revisión ${record.source.revision||'no indicada'}.`;
 const a=$('#ed-ref-link');a.href=record.source.url;
 const catalogs=$('#ed-ref-catalogs');
 catalogs.replaceChildren();
 for(const item of REF.SOURCES){
  const link=document.createElement('a');link.href=item.source.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=`${item.manufacturer}: ${item.source.title}`;
  catalogs.appendChild(link);
 }
 window.PlegarCadImport?.refresh();
}
function renderCalc(){
 const result=C.estimate(state,state.setup);
 $('#ed-flat-pattern').innerHTML=window.PlegarFlatPatternView.html(result);
 $('#ed-equation').textContent=result.dimensionBasis==='outer'
  ?'EXTERIOR: BA=θ(rad)·(Ri+K·e) · OSSB=(Ri+e)·tan(θ/2) · BD=2·OSSB−BA · Desarrollo=Σtramos−ΣBD'
  :result.dimensionBasis==='inner'
  ?'INTERIOR: BA=θ(rad)·(Ri+K·e) · ISSB=Ri·tan(θ/2) · BD=2·ISSB−BA · Desarrollo=Σtramos−ΣBD'
  :'TANGENCIA: tramos rectos hasta los puntos tangentes · Desarrollo=Σrectas+ΣBA';
 const sensitivity=C.sensitivity(state,state.setup);
 $('#ed-sensitivity').textContent=sensitivity.spread===null?'Intervalo de K no calculable por geometría':
  'K=0,30 → '+fmt(sensitivity.flatMin)+' mm · K=0,50 → '+fmt(sensitivity.flatMax)+
  ' mm · Diferencia '+fmt(sensitivity.spread)+' mm (variación de hipótesis, no tolerancia). '+sensitivity.note;
 $('#ed-flat').textContent=result.flat===null?'No calculable':`${fmt(result.flat)} mm`;
 $('#ed-deduction').textContent=`${fmt(result.deduction)} mm`;
 $('#ed-allowance').textContent=`${fmt(result.allowance)} mm`;
 $('#ed-vratio').textContent=`${fmt(result.vRatio)} × espesor`;
 $('#ed-bend-table').innerHTML=result.rows.map(row=>`<tr><th scope="row">${row.bend}</th><td>${fmt(row.angle)}°</td><td>${fmt(row.inside)}°</td><td>${fmt(row.radius)}${row.localRadius?' *':''}</td><td>${fmt(row.kFactor)}${row.localK?' *':''}</td><td>${fmt(row.allowance)}</td><td>${fmt(row.deduction)}</td></tr>`).join('');
 const warnings=[...result.problems,...result.warnings];
 $('#ed-calc-warnings').innerHTML=warnings.map(line=>`<li>${esc(line)}</li>`).join('');
 $('#ed-calc-result').setAttribute('data-calculable',String(result.flat!==null));
}
function layout(){return `<section class="editor2d" aria-label="Editor de programación 2D">
 <section class="ed-dimensions-panel" aria-label="Introducir medidas de la pieza y los pliegues">
 <div class="ed-dimensions-heading"><strong>MEDIDAS DE LA PIEZA · EDITAR TRAMOS Y PLIEGUES</strong><span id="ed-dimensions-total"></span></div><div class="ed-new-piece-top"><button type="button" id="ed-create-piece">＋ Crear nueva pieza · configurar medidas y pliegues</button></div><div class="ed-library-buttons"><button type="button" id="ed-edit-piece">✎ Editar pieza actual</button><button type="button" id="ed-my-pieces">▤ Mis piezas</button><button type="button" id="ed-save-library">Guardar en Mis piezas</button></div>
 <p>Introduce los grados SIN teclear el signo negativo: selecciona ↑ Arriba (+) o ↓ Abajo (−). Toca los pliegues en el orden deseado. El sentido y la secuencia se comparten con 2D/3D. El volteo físico de la chapa aún no se representa.</p>
 <div class="ed-dimensions-scroll" role="region" tabindex="0" aria-label="Tabla editable de medidas de plegado; desplazamiento horizontal en móvil">
 <table class="ed-dimensions-table"><thead><tr><th>Tramo</th><th>Longitud (mm)</th><th>Pliegue</th><th>Grados y sentido (↑/↓)</th><th>Ri local (mm)</th><th>K local</th><th>Tope X B (mm)</th><th>Tope Z B (mm)</th><th>Tipo tope B</th><th>Dedos asignados B</th><th>Orden</th><th>Posición acumulada*</th></tr></thead><tbody id="ed-dimensions-body"></tbody></table></div>
 <p class="ed-dimensions-foot">Ri/K, X, Z y tipo Stop/Support por B: deja vacío o General para heredar el valor general. Z exige indicar su origen en los parámetros del tope. Se asocian al B, nunca al número de paso. Debes verificar el radio con una probeta. *Posición acumulada: suma de tramos introducidos, no medida real del desarrollo. Ángulo positivo/negativo indica el sentido nominal; la reorientación de la chapa no está validada.</p>
 <div class="ed-dimensions-actions"><button type="button" id="ed-dim-add">＋ Añadir tramo / pliegue</button><button type="button" id="ed-dim-remove">− Quitar último tramo</button><button type="button" id="ed-dim-view">Ver pliegues en el dibujo ↓</button></div>
 </section>
 <div class="ed-toolbar"><span class="ed-chip">EDITOR GEOMÉTRICO · v0.7</span><div class="ed-actions"><button type="button" id="ed-undo" aria-label="Deshacer">↶ Deshacer</button><button type="button" id="ed-redo" aria-label="Rehacer">↷ Rehacer</button><button type="button" id="ed-save">Guardar</button><label class="ed-plan-export-width">Ancho 3D (mm)<input id="ed-plan-width" type="number" min="1" max="5000" step="1" value="100" inputmode="decimal"/></label><button type="button" id="ed-save-plan">Crear y guardar plano 2D + 3D</button><button type="button" id="ed-export">Exportar JSON</button><label class="ed-import">Importar JSON<input type="file" id="ed-import" accept=".json,application/json" aria-label="Importar pieza JSON"></label></div></div>
 <div class="ed-quick-setup" role="group" aria-label="Configuración esencial de plegado">
 <div class="ed-quick-intro"><strong>PROGRAMACIÓN DE PLEGADO · CONTROLES PRINCIPALES</strong><span>Todos los parámetros se sincronizan con el editor inferior y el visor 3D.</span></div>
 <label>Material<select id="ed-quick-material">${['Acero S235JR','Acero S355JR','Inox 304','Aluminio 5754'].map(m=>`<option value="${m}">${m}</option>`).join('')}</select></label>
 <label>Espesor de chapa (mm)<input id="ed-quick-thickness" type="number" min="0.1" max="100" step="0.1" inputmode="decimal"/></label>
 <label>Ancho de plegado (mm)<input id="ed-quick-width" type="number" min="1" max="5000" step="1" inputmode="decimal"/></label>
 <label>Seleccionar punzón<select id="ed-quick-punch">${C.PUNCHES.map(t=>`<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select></label>
 <label>Seleccionar matriz<select id="ed-quick-die">${C.DIES.map(t=>`<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select></label>
 <label>Altura matriz H (mm) · dejar vacío si se desconoce<input id="ed-quick-height" type="number" min="5" max="400" step="0.1" placeholder="Sin verificar" inputmode="decimal"/></label>
 <label>Mesa X− desde eje (mm) · opcional<input id="ed-quick-table-left" type="number" min="20" max="2000" step="0.1" placeholder="Sin verificar" inputmode="decimal"/></label>
 <label>Mesa X+ desde eje (mm) · opcional<input id="ed-quick-table-right" type="number" min="20" max="2000" step="0.1" placeholder="Sin verificar" inputmode="decimal"/></label>
 <label>Ancho trancha en perfil (mm) · opcional<input id="ed-quick-ram-width" type="number" min="20" max="2000" step="0.1" placeholder="Sin verificar" inputmode="decimal"/></label>
 <label>Punta punzón → canto inferior trancha (mm) · opcional<input id="ed-quick-ram-offset" type="number" min="10" max="500" step="0.1" placeholder="Sin verificar" inputmode="decimal"/></label>
 <label>Radio interior supuesto (mm)<input id="ed-quick-radius" type="number" min="0.1" max="500" step="0.1" inputmode="decimal"/></label>
 <label>Factor K<input id="ed-quick-kfactor" type="number" min="0.2" max="0.6" step="0.001" inputmode="decimal"/></label><label>Referencia de las cotas<select id="ed-quick-basis"><option value="outer">Exteriores (caras exteriores)</option><option value="inner">Interiores (caras interiores)</option><option value="tangent">Tramos rectos hasta tangencia</option></select></label>
 <label>Posición del tope X (mm)<input id="ed-quick-backgauge" type="number" min="1" max="10000" step="0.1" inputmode="decimal"/></label>
 <div class="ed-quick-buttons"><button id="ed-quick-order" type="button" aria-pressed="false">☞ Elegir orden tocando los pliegues</button><button id="ed-quick-new" type="button">＋ Crear nueva pieza</button><button id="ed-quick-v" type="button">Sugerir matriz V≈8×e</button><button id="ed-quick-sim" type="button">Simulación 3D</button></div>
 <div id="ed-quick-analysis" class="ed-quick-info" role="status">Estimación orientativa de desarrollo, matriz y fuerza.</div>
 <div class="ed-quick-info" id="ed-auto-plan" role="status">Preparando cribado del orden de plegado.</div>
 <div class="ed-quick-buttons"><button type="button" id="ed-apply-auto">Aplicar orden sugerido (sin verificar)</button></div>
 </div><div id="ed-workplan" class="ed-workplan-panel" aria-label="Hoja de secuencia según orden de plegado"></div><div class="example-gallery-wrap"><div class="example-gallery-title"><strong>CUATRO PIEZAS DE EJEMPLO · vista de su forma 3D</strong><small>Toca una tarjeta para cargarla y editar sus pliegues.</small></div><div class="example-gallery" id="ed-example-gallery"></div></div><div class="ed-plan-reference" id="ed-plan-reference" hidden></div><div class="ed-grid"><div class="ed-primary"><div class="ed-canvas-top"><strong>PERFIL 2D DE LA PIEZA</strong><span id="ed-count"></span></div><svg id="ed-svg" viewBox="0 0 760 460" role="img" aria-label="Perfil de ejes de chapa y pliegues numerados"></svg><div class="ed-caption"><strong id="ed-total"></strong><span>Ángulo firmado: positivo antihorario, negativo horario. Dibujo de ejes nominal; para desarrollo la referencia se selecciona en el panel.</span></div><p class="ed-warning">El perfil visual representa ejes teóricos, NO caras interiores ni exteriores acotadas. Para desarrollo indica qué significan los tramos introducidos: cota exterior, interior o recta hasta tangencia. No sustituye validación real ni es un programa CNC.</p><div class="f2-inline" id="ed-forming"></div><div class="ed-section ed-calculation"><div class="ed-section-head"><strong>Estimación del desarrollo · hipótesis geométrica</strong><span>Selecciona primero la referencia de cotas y confirma Ri, K y espesor</span></div><div class="ed-results"><div id="ed-calc-result"><small>Desarrollo nominal estimado</small><strong id="ed-flat"></strong></div><div><small>Deducción total</small><strong id="ed-deduction"></strong></div><div><small>Suma BA (arcos)</small><strong id="ed-allowance"></strong></div><div><small>Apertura V/e</small><strong id="ed-vratio"></strong></div></div><div id="ed-flat-pattern" aria-label="Vista geométrica del desarrollo de chapa"></div>
 <p id="ed-sensitivity" class="ed-sensitivity" role="status"></p>
 <div class="ed-calibrate-controls"><label>Desarrollo REAL de probeta medida (mm)<input id="ed-trial-flat" type="number" min="0.01" step="0.001" inputmode="decimal" placeholder="Ej. 194,25" aria-label="Longitud real medida del desarrollo de prueba"/></label><button id="ed-calibrate-k" type="button">Calcular y aplicar K del ensayo</button></div>
 <p class="ed-measurement-note">La probeta debe corresponder al MISMO perfil, radio, espesor y referencia dimensional. El ajuste no certifica una máquina ni una serie.</p>
 <p class="ed-table-hint">Desliza la tabla hacia los lados para consultar todas las columnas →</p><div class="ed-table-wrap" tabindex="0" role="region" aria-label="Tabla de cotas por pliegue: desplázate horizontalmente"><table class="ed-bend-table"><thead><tr><th>Pliegue</th><th>Giro</th><th>Ángulo interior</th><th>Ri (mm)</th><th>K</th><th>BA (mm)</th><th>BD (mm)</th></tr></thead><tbody id="ed-bend-table"></tbody></table></div><p class="ed-equation" id="ed-equation"></p><ul id="ed-calc-warnings" class="ed-calc-warnings"></ul></div><div class="ed-section"><div class="ed-section-head"><strong>Orden de plegado</strong><span>Cambia la posición o toca los pliegues en el dibujo en el orden deseado</span></div><div class="ed-actions"><button type="button" id="ed-order-pick" aria-pressed="false">☞ Elegir orden tocando los pliegues</button><button type="button" id="ed-order-reset">1, 2, 3… Restablecer</button></div><div id="ed-order" class="ed-order"></div><div class="ed-actions"><button type="button" id="ed-up">↑ Adelantar</button><button type="button" id="ed-down">↓ Retrasar</button></div></div></div>
 <div class="ed-controls"><div class="ed-section"><strong>Datos de la pieza</strong><label class="ed-cell"><span>Nombre</span><input id="ed-name" maxlength="70" autocomplete="off"></label><label class="ed-cell"><span>Material (texto de proyecto)</span><select id="ed-material"><option value="Acero S235JR">Acero S235JR</option><option value="Acero S355JR">Acero S355JR</option><option value="Inox 304">Inox 304</option><option value="Aluminio 5754">Aluminio 5754</option></select></label><label class="ed-cell"><span>Espesor nominal (mm)</span><input id="ed-thickness" type="number" min="0.1" max="100" step="0.1" inputmode="decimal"></label></div>
 <div class="ed-section"><strong>Parámetros de desarrollo</strong><label class="ed-cell"><span>Radio interior supuesto Ri (mm) · introducido por usuario</span><input id="ed-radius" type="number" min="0.1" max="500" step="0.1" inputmode="decimal"></label><label class="ed-cell"><span>Factor K (0,20–0,60) · ajustar con ensayo</span><input id="ed-kfactor" type="number" min="0.2" max="0.6" step="0.001" inputmode="decimal"></label><label class="ed-cell"><span>Referencia dimensional de todos los tramos</span><select id="ed-basis"><option value="outer">Cota exterior hasta vértice teórico de caras externas</option><option value="inner">Cota interior hasta vértice teórico de caras internas</option><option value="tangent">Recta útil hasta puntos de tangencia con el radio</option></select></label><label class="ed-cell"><span>Punzón — biblioteca nominal sin verificar</span><select id="ed-punch">${C.PUNCHES.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label><label class="ed-cell"><span>Matriz — biblioteca nominal sin verificar</span><select id="ed-die">${C.DIES.map(d=>`<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select></label><label class="ed-cell"><span>Altura real de la matriz H (mm) · vacío = sin verificar</span><input id="ed-die-height" type="number" min="5" max="400" step="0.1" inputmode="decimal" placeholder="Desconocida"></label><label class="ed-cell"><span>Mesa X− desde eje (mm) · dejar vacío sin dato real</span><input id="ed-table-left" type="number" min="20" max="2000" step="0.1" inputmode="decimal" placeholder="Desconocida"></label><label class="ed-cell"><span>Mesa X+ desde eje (mm) · dejar vacío sin dato real</span><input id="ed-table-right" type="number" min="20" max="2000" step="0.1" inputmode="decimal" placeholder="Desconocida"></label><label class="ed-cell"><span>Ancho trancha en perfil (mm) · dejar vacío sin dato real</span><input id="ed-ram-width" type="number" min="20" max="2000" step="0.1" inputmode="decimal" placeholder="Desconocida"></label><label class="ed-cell"><span>Punta punzón → canto inferior trancha (mm) · dejar vacío sin dato real</span><input id="ed-ram-offset" type="number" min="10" max="500" step="0.1" inputmode="decimal" placeholder="Desconocida"></label><p class="ed-mini">Mesa X− y X+ se miden en el perfil desde el centro de la V hacia ambos extremos. Trancha: ancho en ese mismo perfil y distancia vertical desde la punta del punzón a su cara inferior. Son envolventes RECTANGULARES aproximadas, no CAD ni geometría de amarre.</p><div class="ed-tool-card" aria-label="Ficha de herramienta seleccionada"><strong>Fichas de utillaje · biblioteca paramétrica v0.12</strong><p><b>Punzón:</b> <span id="ed-tool-punch"></span></p><p><b>Matriz:</b> <span id="ed-tool-die"></span></p><div id="ed-tool-drawings" class="ed-tool-drawings" aria-label="Secciones 2D y 3D de punzón y matriz seleccionados"></div><p class="ed-tool-warning">Cotas transcritas de páginas del catálogo MECOS con marcas impresas WILA/TRUMPF o AMADA/PROMECAM. Siluetas reconstruidas donde faltan cotas: NO SON CAD NI ESTÁN CERTIFICADAS para colisiones. Comprobar montaje real.</p></div><div class="ed-reference-library" aria-label="Referencias dimensionales de fabricantes"><strong>Referencias de fabricante · v0.13</strong><p class="ed-ref-note">Cotas documentadas de herramientas AMADA concretas. <b>SOLO CONSULTA:</b> no cambian el punzón o la matriz genéricos del cálculo ni su simulación. No hay DXF/CAD completo ni compatibilidad certificada.</p><label class="ed-cell"><span>Tipo de útil documentado</span><select id="ed-ref-filter"><option value="all">Todos</option><option value="punch">Punzones</option><option value="die">Matrices</option></select></label><label class="ed-cell"><span>Referencia concreta de fabricante</span><select id="ed-ref-item"></select></label><div class="ed-ref-details" role="group" aria-label="Ficha oficial de dimensiones"><b id="ed-ref-family"></b><p id="ed-ref-dimensions"></p><p id="ed-ref-mounting"></p><p id="ed-ref-origin"></p><a id="ed-ref-link" href="#" target="_blank" rel="noopener noreferrer">Abrir ficha o catálogo del fabricante ↗</a></div><div class="ed-ref-catalogs" id="ed-ref-catalogs" aria-label="Catálogos de fabricante"></div><p class="ed-ref-warning">Dimensiones publicadas por fabricante ≠ sólido CAD verificado. El modelo geométrico seleccionado arriba sigue siendo interno y SIN VERIFICAR. No usar estas fichas como certificación de fabricación.</p></div><div id="ed-cad-slot"></div><label class="ed-cell"><span>Posición del tope X</span><select id="ed-backgauge-mode"><option value="wing">Automática según longitud del ala contigua</option><option value="manual">Manual: X fijo</option></select></label><label class="ed-cell"><span>Tope X manual/fallback desde el eje (mm)</span><input id="ed-backgauge" type="number" min="1" max="10000" step="0.1" inputmode="decimal"></label><label class="ed-cell"><span>Referencia/origen de coordenadas Z</span><input id="ed-backgauge-z-reference" type="text" maxlength="120" placeholder="Ej. origen Z máquina medido"></label><p class="ed-mini">En la tabla puedes introducir X y Z para cada B. Z es una coordenada axial nominal y exige indicar su origen; no mueve ejes ni comprueba límites, apoyo o contacto. X tampoco es un eje CNC calibrado. Verifica las medidas en máquina.</p><div class="ed-finger-setup"><strong>Geometría individual de dedos · TRUMPF V85</strong><p class="ed-mini">Introduce medidas reales en JSON. Puedes añadir sheetAxialRangeZmm: {"minMm":0,"maxMm":300,"sheetZOriginMm":0} si has medido los límites axiales de la chapa en ese mismo origen. El visor 3D toma maxMm−minMm como ancho Z solo si el datum coincide con uno de los dos bordes y el rango no supera 5000 mm; si no, conserva el ancho del proyecto y lo advierte. Ejemplo de dedos: {"id":"F1","zMm":0,"widthZmm":30,"depthXmm":40,"xCenterMm":120,"retractTravelMm":0}. La coincidencia Z solo es un cribado de intervalos, no demuestra apoyo.</p><textarea id="ed-finger-layout-json" rows="5" spellcheck="false" aria-label="Configuración JSON de dedos individuales"></textarea><button type="button" id="ed-save-finger-layout">Guardar geometría de dedos</button></div></div><div class="ed-section"><div class="ed-section-head"><strong>Tramos rectos</strong><span>Longitudes en mm</span></div><div id="ed-segments" class="ed-fieldgrid"></div><div class="ed-actions"><button type="button" id="ed-add">+ Añadir tramo</button><button type="button" id="ed-remove">− Quitar último</button></div></div>
 <div class="ed-section"><div class="ed-section-head"><strong>Ángulos entre tramos</strong><span>Valores entre −179° y +179°</span></div><div id="ed-angles" class="ed-fieldgrid"></div></div></div></div><p id="editor-status" class="ed-status" role="status"></p></section>`;}
function change(event){
 const el=event.target;
 if(el.id.startsWith('ed-quick-')){
  const field=el.id.slice(9);
  if(field==='width'){const v=readNumber(el,1,5000);if(v!==null){projectWidth=v;try{localStorage.setItem('plegarpro-program-width-v1',String(v));}catch(error){inform('No se pudo guardar el ancho del proyecto en este dispositivo.');}render();}return;}
  const mapping={material:'ed-material',thickness:'ed-thickness',punch:'ed-punch',die:'ed-die',radius:'ed-radius',kfactor:'ed-kfactor',basis:'ed-basis',backgauge:'ed-backgauge',height:'ed-die-height','table-left':'ed-table-left','table-right':'ed-table-right','ram-width':'ed-ram-width','ram-offset':'ed-ram-offset'};
  if(mapping[field]){const original=$('#'+mapping[field]);if(original){original.value=el.value;change({target:original});}return;}
 }
 if(el.id==='ed-plan-width'){const v=readNumber(el,1,5000);if(v!==null){projectWidth=v;try{localStorage.setItem('plegarpro-program-width-v1',String(v));}catch(error){inform('No se pudo guardar el ancho del proyecto en este dispositivo.');}render();}return;}
 if(['ed-plan-length1','ed-plan-length2','ed-plan-angle','ed-plan-thickness'].includes(el.id)){
  if(planConfiguredId!==null){planConfiguredId=null;const a=$('#ed-plan-sim2d'),b=$('#ed-plan-sim3d');if(a)a.disabled=true;if(b)b.disabled=true;inform('Medidas modificadas: vuelve a pulsar Crear perfil para actualizar la simulación.');}
  return;
 }
 if(el.id==='ed-ref-filter'){sourceFilter=el.value;sourceSelected=null;renderOfficialReferences();return;}
 if(el.id==='ed-ref-item'){sourceSelected=el.value;renderOfficialReferences();return;}
 if(el.id==='ed-name'){const value=el.value.trim();if(!value){inform('El nombre no puede estar vacío.');render();return;}edit(d=>{d.name=value;});return;}
 if(el.id==='ed-material'){edit(d=>{d.material=el.value;});return;}
 if(el.id==='ed-radius'){const v=readNumber(el,.1,500);if(v!==null)edit(d=>{d.setup.radius=v;});return;}
 if(el.id==='ed-kfactor'){const v=readNumber(el,.2,.6);if(v!==null)edit(d=>{d.setup.kFactor=v;});return;}
 if(el.id==='ed-basis'){if(!['outer','inner','tangent'].includes(el.value))return;edit(d=>{d.setup.dimensionBasis=el.value;});return;}
 if(el.id==='ed-punch'){edit(d=>{d.setup.punch=el.value;});return;}
 if(el.id==='ed-die'){edit(d=>{d.setup.die=el.value;});return;}
 if(el.id==='ed-die-height'){if(el.value.trim()===''){edit(d=>{d.setup.dieHeight=null;});return;}const v=readNumber(el,5,400);if(v!==null)edit(d=>{d.setup.dieHeight=v;});return;}
if(el.id==='ed-table-left'){if(el.value.trim()===''){edit(d=>{d.setup.tableLeft=null;});return;}const v=readNumber(el,20,2000);if(v!==null)edit(d=>{d.setup.tableLeft=v;});return;}
 if(el.id==='ed-table-right'){if(el.value.trim()===''){edit(d=>{d.setup.tableRight=null;});return;}const v=readNumber(el,20,2000);if(v!==null)edit(d=>{d.setup.tableRight=v;});return;}
 if(el.id==='ed-ram-width'){if(el.value.trim()===''){edit(d=>{d.setup.ramWidth=null;});return;}const v=readNumber(el,20,2000);if(v!==null)edit(d=>{d.setup.ramWidth=v;});return;}
 if(el.id==='ed-ram-offset'){if(el.value.trim()===''){edit(d=>{d.setup.ramBottomOffset=null;});return;}const v=readNumber(el,10,500);if(v!==null)edit(d=>{d.setup.ramBottomOffset=v;});return;}
 if(el.id==='ed-backgauge-mode'){if(!['wing','manual'].includes(el.value))return;edit(d=>{d.setup.backgaugePositionMode=el.value;});return;}
 if(el.id==='ed-backgauge'){const v=readNumber(el,1,10000);if(v!==null)edit(d=>{d.setup.backgaugeX=v;});return;}
 if(el.id==='ed-backgauge-z-reference'){const value=el.value.trim();if(value.length>120){inform('La referencia de Z no puede superar 120 caracteres.');render();return;}if(!value&&state.setup.backgaugeZByBend?.some(z=>z!==null)){inform('Antes de borrar la referencia, deja vacías todas las coordenadas Z individuales.');render();return;}const saved=edit(d=>{d.setup.backgaugeZReference=value||null;});if(saved)inform('Referencia de Z guardada. Las coordenadas siguen siendo nominales, no posiciones CNC.');return;}
 if(el.matches('[data-ed-production-time]')){
  const key=el.dataset.edProductionTime;
  const limits={cycleSecondsPerBend:[0,3600],handlingSecondsPerBend:[0,3600],toolChangeSeconds:[0,7200],
   toolChangesPerBatch:[0,1000],setupSecondsPerBatch:[0,86400],quantity:[1,1000000]};
  if(!Object.prototype.hasOwnProperty.call(limits,key))return;
  const raw=el.value.trim(),value=raw===''?null:readNumber(el,limits[key][0],limits[key][1]);
  if(raw!==''&&value===null)return;
  if(value!==null&&['toolChangesPerBatch','quantity'].includes(key)&&!Number.isInteger(value)){
   inform('Los cambios de útiles y las unidades del lote deben ser números enteros.');return;
  }
  edit(d=>{
   if(!d.productionTimeModel)d.productionTimeModel={};
   d.productionTimeModel[key]=value;
  });
  return;
 }
 if(el.id==='ed-thickness'){const v=readNumber(el,.1,100);if(v!==null)edit(d=>{d.thickness=v;});return;}
 if(el.matches('[data-ed-bend-finger]')){
  const i=Number(el.dataset.edBendFinger);
  if(!Number.isInteger(i)||i<0||i>=state.angles.length)return;
  const row=el.closest('tr');
  const ids=Array.from(row?.querySelectorAll('input[data-ed-bend-finger]:checked')||[]).map(input=>input.value);
  edit(d=>{
   if(!d.setup.backgaugeFingerIdsByBend)d.setup.backgaugeFingerIdsByBend=d.angles.map(()=>null);
   d.setup.backgaugeFingerIdsByBend[i]=ids.length?ids:null;
  });
  inform('B'+(i+1)+': dedos '+(ids.join(', ')||'sin asignar')+'. Asignación nominal: no demuestra apoyo, contacto ni retracción.');
  return;
 }
 if(el.matches('[data-ed-bend-stop]')){
  const i=Number(el.dataset.edBendStop);
  if(!Number.isInteger(i)||i<0||i>=state.angles.length)return;
  const mode=el.value||null;
  if(mode!==null&&!['stop','support'].includes(mode))return;
  edit(d=>{
   if(!d.setup.backgaugeModeByBend)d.setup.backgaugeModeByBend=d.angles.map(()=>null);
   d.setup.backgaugeModeByBend[i]=mode;
  });
  inform('B'+(i+1)+': '+(mode==='support'?'Tope 2 Support':mode==='stop'?'Tope 1 Stop':'tope general')+
   '. La silueta de dedo es nominal, verifica altura de apoyo y distancia real antes de fabricar.');
  return;
 }
 if(el.matches('[data-ed-bend-gauge-z]')){
  const i=Number(el.dataset.edBendGaugeZ);
  if(!Number.isInteger(i)||i<0||i>=state.angles.length)return;
  const raw=el.value.trim(),z=raw===''?null:readNumber(el,-10000,10000);
  if(raw!==''&&z===null)return;
  if(z!==null&&!state.setup.backgaugeZReference){inform('Indica primero la referencia/origen Z en los parámetros del tope.');render();return;}
  edit(d=>{
   if(!d.setup.backgaugeZByBend)d.setup.backgaugeZByBend=d.angles.map(()=>null);
   d.setup.backgaugeZByBend[i]=z;
  });
  inform('Tope Z B'+(i+1)+' guardado como coordenada axial nominal. Indica una referencia de origen y verifica físicamente el eje.');
  return;
 }
 if(el.matches('[data-ed-bend-gauge]')){
  const i=Number(el.dataset.edBendGauge);
  if(!Number.isInteger(i)||i<0||i>=state.angles.length)return;
  const raw=el.value.trim(),x=raw===''?null:readNumber(el,1,10000);
  if(raw!==''&&x===null)return;
  edit(d=>{
   if(!d.setup.backgaugeByBend)d.setup.backgaugeByBend=d.angles.map(()=>null);
   d.setup.backgaugeByBend[i]=x;
  });
  inform('Tope nominal X B'+(i+1)+' guardado. No garantiza contacto con chapa ni reproduce el desplazamiento del eje.');
  return;
 }
 if(el.matches('[data-ed-segment],[data-ed-program-segment]')){const v=readNumber(el,.1,100000);if(v!==null)edit(d=>{d.segments[Number(el.dataset.edSegment??el.dataset.edProgramSegment)]=v;});return;}
 if(el.matches('[data-ed-angle],[data-ed-program-angle]')){
  const i=Number(el.dataset.edAngle??el.dataset.edProgramAngle),v=readNumber(el,0,179);
  if(v===null||!Number.isInteger(i)||i<0||i>=state.angles.length)return;
  edit(d=>{d.angles[i]=d.angles[i]<0?-v:v;});
  inform('B'+(i+1)+' = '+state.angles[i]+'°. Selecciona ↑ o ↓ para cambiar el signo.');return;
 }
 if(el.matches('[data-ed-direction],[data-ed-program-direction]')){
  const i=Number(el.dataset.edDirection??el.dataset.edProgramDirection);
  if(!Number.isInteger(i)||i<0||i>=state.angles.length||!['up','down'].includes(el.value))return;
  const sign=el.value==='down'?-1:1;
  edit(d=>{d.angles[i]=Math.abs(d.angles[i])*sign;});
  inform('B'+(i+1)+' = '+state.angles[i]+'° ('+(sign<0?'abajo':'arriba')+').');return;
 }
  if(el.matches('[data-ed-bend-radius],[data-ed-bend-k]')){
  const isRadius=el.matches('[data-ed-bend-radius]'),index=Number(isRadius?el.dataset.edBendRadius:el.dataset.edBendK);
  if(!Number.isInteger(index)||index<0||index>=state.angles.length)return;
  const v=el.value.trim()===''?null:readNumber(el,isRadius?.1:.2,isRadius?500:.6);
  if(v===null&&el.value.trim()!=='')return;
  const key=isRadius?'radius':'kFactor';
  edit(d=>{
    if(!d.bendOverrides)d.bendOverrides=d.angles.map(()=>({radius:null,kFactor:null}));
    d.bendOverrides[index][key]=v;
  });
  inform('Parámetros B'+(index+1)+' guardados. Revisa el desarrollo y confirma el radio medido.');
  return;
 }
  if(el.matches('[data-ed-position],[data-ed-program-position]')){const id=Number(el.dataset.edPosition??el.dataset.edProgramPosition),position=Number(el.value);
   if(!Number.isInteger(position)||position<1||position>state.sequence.length)return;
   selected=id;edit(d=>{const at=d.sequence.indexOf(id);d.sequence.splice(at,1);d.sequence.splice(position-1,0,id);});
   inform('Orden actualizado y sincronizado con simulación 2D/3D.');return;}
}
function actions(event){
 const b=event.target.closest('button,[data-ed-bend]');if(!b)return;
 const example=b.closest('[data-example-id]')?.dataset.exampleId;
 if(example){const record=window.PlegarExamples3D?.get(example);if(record){orderPick=0;orderUsed.clear();loadProfile(record.profile,{width:record.width});inform('Pieza '+record.label+' cargada. Cambia el orden o reproduce sus pliegues.');}return;}
 if(b.dataset.edFocus){selected=Number(b.dataset.edFocus);render();inform('Pliegue '+selected+' seleccionado. Puedes modificar su longitud, ángulo y orden desde la tabla superior.');return;}
 const sel=b.dataset.edSelect??b.dataset.edBend;
 if(sel){selected=Number(sel);
  if(orderPick&&b.dataset.edBend){
   if(orderUsed.has(selected)){inform('Ese pliegue ya está elegido. Toca otro.');return;}
   orderUsed.add(selected);
   const position=orderPick-1;
   if(state.sequence.indexOf(selected)!==position){edit(d=>{const at=d.sequence.indexOf(selected);d.sequence.splice(at,1);d.sequence.splice(position,0,selected);});}
   orderPick=orderPick>=state.angles.length?0:orderPick+1;
   render();inform(orderPick?'Selecciona el pliegue del paso '+orderPick+'.':'Orden de plegado guardado.');
  }else render();
  return;
 }
 switch(b.id){
 case 'ed-save-finger-layout':{
  try{
   const raw=$('#ed-finger-layout-json')?.value||'';const parsed=JSON.parse(raw);
   if(!parsed||typeof parsed!=='object'||Array.isArray(parsed)||!Array.isArray(parsed.fingers))throw Error('El JSON debe incluir source, sheetZOriginMm y fingers[].');
   setMachineEnvelope({machineId:'trumpf-v85',backgaugeFingers:parsed.fingers,fingerLayoutSource:parsed.source,sheetZOriginMm:parsed.sheetZOriginMm,sheetAxialRangeZmm:parsed.sheetAxialRangeZmm??null});
   inform('Geometría nominal de dedos guardada. Ahora puedes asignarlos por pliegue B; el apoyo físico sigue sin evaluar.');
  }catch(error){inform('No se guardó la geometría de dedos: '+error.message);}
  return;
 }
 case 'ed-create-piece':case 'ed-quick-new':window.PlegarNewPiece.open({screen:'Programación 2D'});return;
 case 'ed-edit-piece':window.PlegarNewPiece.open({screen:'Programación 2D',edit:true});return;
 case 'ed-my-pieces':window.PlegarPieceShelf.open({screen:'Programación 2D'});return;
 case 'ed-save-library':case 'ed-save':{
  try{const saved=window.PlegarPieceShelf.saveActive();inform('Pieza «'+saved.name+'» guardada en Mis piezas. Exporta una copia JSON de seguridad.');}
  catch(error){inform('No se ha podido guardar: '+error.message);}return;
 }
 case 'ed-quick-v':{const wanted=8*state.thickness,selectedDie=C.DIES.filter(d=>d.angle===88).sort((a,b)=>Math.abs(a.opening-wanted)-Math.abs(b.opening-wanted))[0];if(selectedDie){edit(d=>{d.setup.die=selectedDie.id;});inform('Matriz orientativa '+selectedDie.name+' seleccionada. Confirmar compatibilidad antes de fabricar.');}return;}
 case 'ed-quick-sim':window.PlegarApp?.switchScreen('Simulación 3D');return;
 case 'ed-omega-proposal':{
  const proposal=window.PlegarSequencePlanner.suggest(state).preferredOmega;
  if(!proposal){inform('No es una Omega de cuatro pliegues.');return;}
  orderPick=0;orderUsed.clear();selected=proposal.sequence[0];edit(d=>{d.sequence=proposal.sequence.slice();});
  inform('B1-B2-B4-B3 aplicado al modelo de simulación. Sin validación física de interferencias ni movimientos de tope. NO CNC.');return;
 }
 case 'ed-apply-auto':{
  try{const advice=window.PlegarSequencePlanner.suggest(state),next=advice.recommended?.sequence;
   if(!next){inform('Aplicación automática bloqueada: faltan cotas locales de mesa/trancha o se han detectado posibles interferencias. Revisar antes de fabricar.');return;}
   orderPick=0;orderUsed.clear();selected=next[0];edit(d=>{d.sequence=next.slice();});
   inform('Orden sugerido aplicado al modelo 2D/3D. AÚN NO VALIDADO: comprobar trancha, mesa, matriz y recorrido en máquina real.');
  }catch(error){inform('No se pudo aplicar el orden: '+error.message);}return;
 }
 case 'ed-quick-order':case 'ed-order-pick':orderPick=orderPick?0:1;orderUsed.clear();render();if(orderPick)$('#ed-svg')?.scrollIntoView({behavior:'smooth',block:'center'});inform(orderPick?'Toca los pliegues numerados sobre el dibujo, desde el primero.':'Selección cancelada.');return;
 case 'ed-order-reset':orderPick=0;orderUsed.clear();selected=1;edit(d=>{d.sequence=window.PlegarMachineClearance.omegaPocket(d)!==null&&d.angles.length===4?[1,2,4,3]:d.angles.map((_,i)=>i+1);});inform('Orden de estudio restablecido. No certifica ausencia de colisiones.');return;
 case 'ed-plan-zoom-in':zoomPlan(1.3);return;
 case 'ed-plan-zoom-out':zoomPlan(1/1.3);return;
 case 'ed-plan-zoom-reset':planVision.zoom=1;planVision.dx=0;planVision.dy=0;stageTransform();return;
 case 'ed-plan-mark-mode':planVision.marking=!planVision.marking;planVision.pending=null;renderPlanReference();return;
 case 'ed-plan-undo-mark':if(planVision.pending)planVision.pending=null;else planVision.marks.pop();saveMarks();renderPlanReference();return;
 case 'ed-plan-create':configurePlan();return;
 case 'ed-plan-sim2d':if(planConfiguredId===planReference?.id)window.PlegarApp?.switchScreen('Simulación 2D');return;
 case 'ed-plan-sim3d':if(planConfiguredId===planReference?.id)window.PlegarApp?.switchScreen('Simulación 3D');return;
 case 'ed-dim-view':$('#ed-svg')?.scrollIntoView({behavior:'smooth',block:'center'});return;
 case 'ed-dim-add':case 'ed-add': if(state.segments.length>=G.MAX_SEGMENTS){inform('Máximo 24 tramos.');return;}edit(d=>{d.segments.push(60);d.angles.push(90);d.sequence.push(d.sequence.length+1);if(d.bendOverrides)d.bendOverrides.push({radius:null,kFactor:null});if(d.setup.backgaugeByBend)d.setup.backgaugeByBend.push(null);if(d.setup.backgaugeZByBend)d.setup.backgaugeZByBend.push(null);if(d.setup.backgaugeModeByBend)d.setup.backgaugeModeByBend.push(null);if(d.setup.backgaugeFingerIdsByBend)d.setup.backgaugeFingerIdsByBend.push(null);});break;
 case 'ed-dim-remove':case 'ed-remove': if(state.segments.length<=2)return;edit(d=>{d.segments.pop();d.angles.pop();d.sequence=d.sequence.filter(id=>id<=d.angles.length);if(d.bendOverrides)d.bendOverrides.pop();if(d.setup.backgaugeByBend)d.setup.backgaugeByBend.pop();if(d.setup.backgaugeZByBend)d.setup.backgaugeZByBend.pop();if(d.setup.backgaugeModeByBend)d.setup.backgaugeModeByBend.pop();if(d.setup.backgaugeFingerIdsByBend)d.setup.backgaugeFingerIdsByBend.pop();});break;
 case 'ed-undo':history('undo');break;
 case 'ed-redo':history('redo');break;
 case 'ed-up':case 'ed-down':{
  const delta=b.id==='ed-up'?-1:1;
  edit(d=>{const at=d.sequence.indexOf(selected);const dest=at+delta;if(dest<0||dest>=d.sequence.length)return;[d.sequence[at],d.sequence[dest]]=[d.sequence[dest],d.sequence[at]];});break;
 }
 case 'ed-calibrate-k':{
  const field=$('#ed-trial-flat');
  if(!field?.value.trim()){inform('Introduce el desarrollo medido de una probeta real.');return;}
  try{
   const result=C.calibrateK(state,state.setup,Number(field.value));
   edit(d=>{d.setup.kFactor=Math.round(result.kFactor*100000)/100000;});
   inform('K del ensayo = '+fmt(result.kFactor)+'. Desarrollo = '+fmt(result.correctedFlat)+' mm. Solo válido para el montaje ensayado; confirma radio y cotas.');
  }catch(error){inform('No se puede calibrar K: '+error.message);}
  return;
 }
 case 'ed-export-workplan':{
  try{
   const result=window.PlegarWorkplan.build(state,{width:projectWidth});
   const url=URL.createObjectURL(new Blob([window.PlegarWorkplan.csv(result)],{type:'text/csv;charset=utf-8'}));
   const a=document.createElement('a');a.href=url;a.download='secuencia-'+state.name.replace(/[^a-z0-9_-]/gi,'_').slice(0,50)+'.csv';
   document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
   inform('Hoja de plegado exportada: referencia nominal, no CNC.');
  }catch(error){inform('Error al exportar: '+error.message);}break;
 }
 
  case 'ed-save-plan':{
   const widthField=$('#ed-plan-width'),width=projectWidth;
   if(!widthField?.value.trim()||!Number.isFinite(width)||width<1||width>5000){inform('Introduce un ancho 3D entre 1 y 5000 mm.');break;}
   if(!window.PlegarPlans?.saveProgram){inform('Motor Planos no disponible.');break;}
   window.PlegarPlans.saveProgram(clone(state),{width,sourcePlanId:planReference?.id||null})
    .then(row=>{persist();inform('Plano '+row.name+' guardado en Planos: PDF 2D/3D, SVG y JSON editable.');})
    .catch(e=>inform('No se pudo guardar el plano: '+e.message));break;
  }
 case 'ed-export':{
  const content=JSON.stringify({format:'plegar-pro-profile2d',version:2,...state},null,2);
  const url=URL.createObjectURL(new Blob([content],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='plegar-pro-perfil2d.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);inform('Archivo JSON de geometría exportado (no es CAD/CAM).');break;
 }
 }
}
async function imported(event){
 const file=event.target.files?.[0];if(!file)return;
 try{if(file.size>1024*1024)throw new Error('El archivo debe ocupar menos de 1 MB.');
  const incoming=JSON.parse(await file.text());
  if(incoming.format!=='plegar-pro-profile2d'||![1,2].includes(incoming.version))throw new Error('Formato de archivo no compatible.');
  const next=fromEditor(incoming);
  undoStack.push(clone(state));if(undoStack.length>50)undoStack.shift();redoStack=[];state=next;selected=1;const saved=persist();render();inform(saved?'Perfil importado y guardado.':'Perfil importado, pero NO guardado en este dispositivo. Exporta el perfil JSON antes de cerrar.');
 }catch(e){inform(`No se pudo importar: ${e.message}`);}finally{event.target.value='';}
}
function mount(){
 const target=$('#module-sample');if(!target)return;
 target.innerHTML=layout();target.classList.remove('module-forming');target.classList.add('module-editor');
 window.PlegarCadImport?.mount($('#ed-cad-slot'),()=>REF.get(sourceSelected));
 const restored=loadLocal();if(restored)state=restored;
 window.PlegarForming2D.mount($('#ed-forming'),()=>clone(state),()=>selected,id=>{selected=id;render();});
 render();
 // Escucha delegada en el contenedor: la interfaz se reconstruye al cambiar de módulo.
 target.onchange=event=>{if(event.target.id==='ed-import')imported(event);else change(event);};
 target.onclick=actions;
 // Capturar el toque sobre la tarjeta para que siga funcionando tras re-renderizar.
 if(!target.dataset.examplePickerBound){
  const openExample=event=>{
   const button=event.target.closest?.('#ed-example-gallery [data-example-id]');
   if(!button)return;
   const record=window.PlegarExamples3D?.get(button.dataset.exampleId);
   if(!record)return;
   event.preventDefault();event.stopPropagation();
   orderPick=0;orderUsed.clear();
   loadProfile(record.profile,{width:record.width});
   inform('Pieza '+record.label+' cargada. Cambia el orden o reproduce sus pliegues.');
  };
  // El botón puede ser reconstruido durante la pulsación: resolver en pointerdown
  // conserva la pulsación táctil / ratón aun si un render elimina el nodo antes de mouseup.
  target.addEventListener('pointerdown',event=>{
   if(event.button!==0||!event.target.closest?.('#ed-example-gallery [data-example-id]'))return;
   openExample(event);
  },true);
  // Los lectores y controles de teclado activan click sin pointerdown.
  target.addEventListener('click',openExample,true);
  target.dataset.examplePickerBound='true';
 }
 target.onkeydown=event=>{if((event.key==='Enter'||event.key===' ')&&event.target.matches('[data-ed-bend]')){event.preventDefault();event.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));}};
 isInitialized=true;
}
function loadProfile(profile,{width=null}={}){
 const next=fromEditor(profile);
 window.PlegarPieceShelf?.resetActive();
 if(Number.isFinite(width)&&width>=1&&width<=5000){projectWidth=width;try{localStorage.setItem('plegarpro-program-width-v1',String(width));}catch(error){inform('No se pudo guardar el ancho del proyecto en este dispositivo.');}}
 orderPick=0;orderUsed.clear();
 undoStack.push(clone(state));if(undoStack.length>50)undoStack.shift();
 redoStack=[];state=next;selected=next.sequence[0]||1;planReference=null;planConfiguredId=null;
 planVision={zoom:1,dx:0,dy:0,marking:false,pending:null,marks:[]};
 persist();if(document.querySelector('#ed-svg'))render();return clone(state);
}
function loadLocal(){try{const raw=localStorage.getItem(STORAGE);return raw?migrateDefaultOmega(JSON.parse(raw)):null;}catch(error){inform('No se pudo recuperar el proyecto guardado: los datos están dañados o no son accesibles.');return null;}}
function setSequence(next){orderPick=0;orderUsed.clear();return edit(d=>{d.sequence=[...next];});}
 function setBendAngle(id,signedAngle){
  if(!Number.isInteger(id)||id<1||id>state.angles.length||!Number.isFinite(signedAngle)||Math.abs(signedAngle)>179)throw Error('Pliegue o giro fuera de rango.');
  selected=id;
  const saved=edit(d=>{d.angles[id-1]=signedAngle;});
  if(!document.querySelector('#ed-svg'))window.PlegarForming2D?.refresh?.();
  return saved;
 }
function setMachineEnvelope(values){
 const keys=['dieHeight','tableLeft','tableRight','ramWidth','ramBottomOffset','machineId','backgaugeMode','backgaugePositionMode','backgaugeFingers','fingerLayoutSource','sheetZOriginMm','sheetAxialRangeZmm'];
 if(!values||typeof values!=='object'||Array.isArray(values))throw Error('Medidas de máquina no válidas.');
 if(Object.keys(values).some(key=>!keys.includes(key)))throw Error('Campo de geometría de máquina desconocido.');
 // Validar la configuración completa antes de alterar el programa o el historial.
 const next=C.validateSetup({...state.setup,...values});
 return edit(d=>{for(const key of keys)if(key in values)d.setup[key]=next[key];});
}
function setPunch(id){if(!C.PUNCHES.some(d=>d.id===id))throw Error('Punzón no reconocido.');return edit(d=>{d.setup.punch=id;});}
function setDie(id){if(!C.DIES.some(d=>d.id===id))throw Error('Matriz no reconocida.');return edit(d=>{d.setup.die=id;});}
window.PlegarEditor2D={mount,setPlanReference,loadProfile,setSequence,setBendAngle,migrateLegacyDemo:migrateDefaultOmega,setPunch,setDie,setMachineEnvelope,getPlanReference:()=>planReference,isPlanConfigured:()=>!planReference||planConfiguredId===planReference.id,getData:()=>clone(state),getWidth:()=>projectWidth,getSelection:()=>selected,selectBend:id=>{if(state.sequence.includes(id)){selected=id;render();}}};
})();
