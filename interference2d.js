/* Plegar Pro Plus v0.7: cribado de interferencias geométricas de un
 * pliegue aislado, perfiles genéricos. Sin sólidos CAD, calibración,
 * deformación física ni acreditación de seguridad industrial. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PlegarInterference2D=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const EPS=0.05;
 const Clearance=typeof require==='function'?require('./clearance2d.js'):window.PlegarClearance2D;
 // Extremo trasero del espesor de chapa dentro de la altura del dedo.
 // Se consideran todas las alas, incluidas las que no tocan el pliegue activo.
 function rearExtent(model){
  const line=model.assembly?.contour||model.centerline,stop=model.stop,r=model.thickness/2;
  let extent=null;
  for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
   if(len<1e-9)continue;
   const nx=-dy/len*r,ny=dx/len*r;
   const poly=[{x:a.x+nx,y:a.y+ny},{x:b.x+nx,y:b.y+ny},{x:b.x-nx,y:b.y-ny},{x:a.x-nx,y:a.y-ny}];
   const candidates=[];
   for(let j=0;j<4;j++){
    const u=poly[j],v=poly[(j+1)%4];
    if(u.y>=stop.top&&u.y<=stop.bottom)candidates.push(u.x);
    if(Math.abs(v.y-u.y)>1e-9)for(const y of [stop.top,stop.bottom]){
     const t=(y-u.y)/(v.y-u.y);if(t>=0&&t<=1)candidates.push(u.x+t*(v.x-u.x));
    }
   }
   if(candidates.length)extent=Math.max(extent??-Infinity,...candidates);
  }
  return extent;
 }
 function assessFingerAxialOverlap(fingers,assignedIds,sheetRange,sheetReference){
  const base={evaluated:false,scope:'AXIAL_INTERVAL_OVERLAP_ONLY',contactVerified:false,supportVerified:false,reason:'Falta un intervalo axial explícito de la chapa, expresado en el mismo datum Z que los dedos.'};
  if(!Array.isArray(fingers)||!fingers.length||!Array.isArray(assignedIds)||!assignedIds.length)return base;
  if(!sheetRange||!Number.isFinite(sheetRange.minMm)||!Number.isFinite(sheetRange.maxMm)||sheetRange.maxMm<=sheetRange.minMm)return {...base,reason:'El intervalo axial de chapa no está definido o sus límites no son válidos.'};
  if(!Number.isFinite(sheetRange.sheetZOriginMm)||!Number.isFinite(sheetReference)||sheetRange.sheetZOriginMm!==sheetReference)return {...base,reason:'La coordenada de origen Z declarada para la banda de chapa no coincide con el origen Z registrado para los dedos.'};
  const results=assignedIds.map(id=>{
   const f=fingers.find(item=>item.id===id);
   if(!f)return {id,evaluated:false,overlapMm:null,state:'ID_NO_ENCONTRADO'};
   if(!Number.isFinite(f.zMm)||!Number.isFinite(f.widthZmm)||f.widthZmm<=0)return {id,evaluated:false,overlapMm:null,state:'GEOMETRIA_AXIAL_INCOMPLETA'};
   const fMin=f.zMm-f.widthZmm/2,fMax=f.zMm+f.widthZmm/2;
   const overlap=Math.max(0,Math.min(fMax,sheetRange.maxMm)-Math.max(fMin,sheetRange.minMm));
   return {id,evaluated:true,fingerIntervalMm:{min:fMin,max:fMax},sheetIntervalMm:{min:sheetRange.minMm,max:sheetRange.maxMm},overlapMm:Math.round(overlap*1000)/1000,state:overlap>0?'INTERVALOS_SOLAPADOS':'SIN_SOLAPAMIENTO_AXIAL'};
  });
  const allEvaluated=results.every(item=>item.evaluated);
  return {evaluated:allEvaluated,scope:'AXIAL_INTERVAL_OVERLAP_ONLY',contactVerified:false,supportVerified:false,results,
   overlapFingerIds:results.filter(item=>item.evaluated&&item.overlapMm>0).map(item=>item.id),
   noOverlapFingerIds:results.filter(item=>item.evaluated&&item.overlapMm===0).map(item=>item.id),
   reason:!allEvaluated?'Hay dedos sin geometría axial completa; no se puede evaluar toda la asignación.':'Solo se ha calculado la intersección de intervalos Z declarados. No demuestra contacto superficial, apoyo estable, reparto de carga ni ausencia de colisión.'};
 }
 function fingerLayout(model){
  const fingers=model.machineSetup?.backgaugeFingers;
  const configured=Array.isArray(fingers)&&fingers.length>0;
  const measurements=configured?fingers.map(f=>{
   const missing=[];
   for(const key of ['zMm','widthZmm','depthXmm'])if(!Number.isFinite(f[key]))missing.push(key);
   if(!Number.isFinite(f.xCenterMm))missing.push('xCenterMm');
   if(!Number.isFinite(f.retractTravelMm))missing.push('retractTravelMm');
   return {id:f.id,measured:{zMm:Number.isFinite(f.zMm),widthZmm:Number.isFinite(f.widthZmm),
    depthXmm:Number.isFinite(f.depthXmm),xCenterMm:Number.isFinite(f.xCenterMm),
    retractTravelMm:Number.isFinite(f.retractTravelMm)},missing};
  }):[];
  const complete=measurements.filter(f=>f.missing.length===0).length;
  const assigned=Array.isArray(model.stop?.fingerIds)?[...model.stop.fingerIds]:null;
  const assignedRecords=configured&&assigned?assigned.map(id=>fingers.find(f=>f.id===id)).filter(Boolean):[];
  const unknownAssignedFingerIds=assigned&&configured?assigned.filter(id=>!fingers.some(f=>f.id===id)):[];
  const duplicateAssignedFingerIds=assigned?assigned.filter((id,i)=>assigned.indexOf(id)!==i).filter((id,i,a)=>a.indexOf(id)===i):[];
  const invalidAssignedFingerIds=assigned?assigned.filter(id=>typeof id!=='string'||!id.trim()):[];
  const assignmentComplete=assigned!==null&&configured&&!unknownAssignedFingerIds.length&&!duplicateAssignedFingerIds.length&&!invalidAssignedFingerIds.length;
  const assignmentReason=assigned===null?'No se ha declarado una asignación de dedos para este pliegue.':!configured?'La asignación no puede contrastarse: falta la geometría individual.':unknownAssignedFingerIds.length?'Hay IDs asignados que no existen en la geometría registrada.':duplicateAssignedFingerIds.length?'Hay IDs de dedos repetidos en la asignación.':invalidAssignedFingerIds.length?'Hay identificadores vacíos o no válidos.':'Los IDs coinciden con la lista de dedos registrada; esto solo comprueba identidad, no apoyo.';
  return {evaluated:false,configured,count:configured?fingers.length:null,
   assignedFingerIds:assigned,
   assignmentIntegrity:{evaluated:false,configured:assigned!==null,complete:assignmentComplete,unknownFingerIds:unknownAssignedFingerIds,duplicateFingerIds:duplicateAssignedFingerIds,invalidFingerIds:invalidAssignedFingerIds,reason:assignmentReason},
   assignedFingerRecords:assignedRecords.map(f=>({id:f.id,zMm:f.zMm,widthZmm:f.widthZmm,depthXmm:f.depthXmm})),
   positionsZmm:configured?fingers.map(f=>f.zMm):null,
   fingers:configured?fingers.map(f=>({...f})):null,
   measurementReadiness:measurements,fullyMeasuredCount:complete,
   incompleteFingerIds:measurements.filter(f=>f.missing.length).map(f=>f.id),
   xDatumEvaluatedCount:configured?fingers.filter(f=>Number.isFinite(f.xCenterMm)).length:0,
   xDatumMissingIds:configured?fingers.filter(f=>!Number.isFinite(f.xCenterMm)).map(f=>f.id):[],
   source:configured?(model.machineSetup.fingerLayoutSource||null):null,
   sheetZOriginMm:configured?(model.machineSetup.sheetZOriginMm??null):null,
   axialOverlapAssessment:assessFingerAxialOverlap(fingers,assigned,model.machineSetup?.sheetAxialRangeZmm,model.machineSetup?.sheetZOriginMm),
   zEvaluated:false,
   reason:configured?
    'Se informa qué cotas constan por dedo. Aunque todas estén medidas, el contacto y apoyo siguen sin evaluar: falta cruzar la pieza en Z, su contorno axial y la pose 3D con la superficie real de cada dedo.':
    'No se han aportado número de dedos, separación ni posiciones Z individuales; no se puede atribuir el contacto a un dedo concreto.'};
 }
 function retractionAssessment(model){
  const fingers=model.machineSetup?.backgaugeFingers;
  const configured=Array.isArray(fingers)&&fingers.length>0;
  const perFinger=configured?fingers.map(f=>({
   id:f.id,
   maximumAvailableMm:Number.isFinite(f.retractTravelMm)?f.retractTravelMm:null,
   capacityKnown:Number.isFinite(f.retractTravelMm),
   requiredMm:null,
   state:Number.isFinite(f.retractTravelMm)?'capacidad máxima registrada · necesidad sin calcular':'capacidad máxima desconocida · necesidad sin calcular'
  })):[];
  return {evaluated:false,required:null,amountMm:null,perFinger,
   reason:configured?
    'Se informa el recorrido máximo registrado por dedo. La retracción necesaria sigue sin calcularse: faltan la trayectoria física de la chapa, el datum X del dedo y la geometría verificada de apoyo/obstáculos.':
    'Sin geometría individual de dedos y movimiento físico de la pieza no se puede decidir si hace falta retracción ni cuánto recorrido.'};
 }
 function assessSupportSeat2d(line,thickness,feature){
  const wall=feature?.frontFace;
  if(feature?.surface!=='horizontal-shelf'||!feature?.from||!feature?.to||
     !wall?.from||!wall?.to||Math.abs(wall.from.x-wall.to.x)>1e-7||
     !Array.isArray(line)||line.length<2||
     ![feature.from,feature.to,wall.from,wall.to].every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))){
   return {evaluated:false,seated:null,verified:false,scope:'2D_SECTION_ONLY',
    reason:'No hay repisa Support y contrahuella vertical 2D utilizables o faltan coordenadas.'};
  }
  const t=Number(thickness),tol=Math.max(.1,Math.min(.35,t*.1));
  if(!Number.isFinite(t)||t<=0)return {evaluated:false,seated:null,
   verified:false,scope:'2D_SECTION_ONLY',reason:'Espesor de chapa no válido.'};
  // Y crece hacia abajo: la fibra media queda medio espesor por encima
  // de la cara inferior que asienta sobre la repisa horizontal.
  const shelfY=feature.from.y;
  const targetCenterY=shelfY-t/2;
  const shelfMin=Math.min(feature.from.x,feature.to.x);
  const shelfMax=Math.max(feature.from.x,feature.to.x);
  let best={overlapMm:0,maxOffsetMm:Infinity,segment:null};
  const wallX=wall.from.x,wallMinY=Math.min(wall.from.y,wall.to.y),
   wallMaxY=Math.max(wall.from.y,wall.to.y),edgeCenterX=wallX;
  let frontContact=false,frontPoint=null;
  for(let i=0;i<line.length-1;i++){
   const a=line[i],b=line[i+1];
   if(!a||!b||![a.x,a.y,b.x,b.y].every(Number.isFinite))continue;
   const overlap=Math.max(0,Math.min(Math.max(a.x,b.x),shelfMax)-
    Math.max(Math.min(a.x,b.x),shelfMin));
   const offset=Math.max(Math.abs(a.y-targetCenterY),Math.abs(b.y-targetCenterY));
   if(overlap>best.overlapMm||(overlap===best.overlapMm&&offset<best.maxOffsetMm))
    best={overlapMm:overlap,maxOffsetMm:offset,segment:i};
   for(const p of [a,b]){
    if(Math.abs(p.x-edgeCenterX)<=tol&&Math.abs(p.y-targetCenterY)<=tol&&
       p.y>=wallMinY-tol&&p.y<=wallMaxY+tol){
     frontContact=true;frontPoint={x:p.x,y:p.y};
    }
   }
  }
  const requiredOverlap=Math.max(.5,t*.25);
  const shelfSeated=best.overlapMm>=requiredOverlap&&best.maxOffsetMm<=tol;
  const seated=shelfSeated&&frontContact;
  return {evaluated:true,seated,verified:false,scope:'2D_SECTION_ONLY',
   shelfSeated,frontContact2d:frontContact,frontPoint,
   shelfYmm:shelfY,targetCenterlineYmm:targetCenterY,
   frontWallXmm:wallX,expectedSheetEdgeCenterXmm:edgeCenterX,
   overlapMm:Math.round(best.overlapMm*1000)/1000,
   requiredOverlapMm:requiredOverlap,
   maxOffsetMm:Number.isFinite(best.maxOffsetMm)?Math.round(best.maxOffsetMm*1000)/1000:null,
   toleranceMm:tol,segment:best.segment,
   reason:!shelfSeated?'No se observa una longitud suficiente de chapa asentada sobre la repisa Support en esta sección 2D.':
    !frontContact?'La chapa asienta sobre la repisa, pero no llega a la contrahuella frontal del Support.':
    'La fibra media asienta medio espesor sobre la repisa y el canto llega a la contrahuella en esta sección 2D.'};
 }
 function inspect(model){
  // Durante la retirada nominal de la chapa no hay pieza en la zona de
  // trabajo: no evaluar matriz, tope ni alas previas como si siguiera montada.
  // La propiedad ausente conserva compatibilidad con escenas estáticas antiguas.
  if(model.sheetPresented===false){
   return {evaluated:false,sheetPresented:false,status:'no evaluable · chapa retirada',
    problems:[],flangeClearances:[],priorBendsEvaluated:[],
    backgaugeState:'no evaluable · chapa retirada',backgaugeGap:null,
    backgaugeRearX:null,backgaugeAssessment:{evaluated:false,state:'sheet-not-present',xMm:null,rearEdgeXmm:null,gapMm:null,contactHeightMm:null,supportSeat2d:{evaluated:false,seated:null,verified:false,scope:'2D_SECTION_ONLY',reason:'La chapa está retirada; no hay asiento que evaluar.'},supportReference:model.stop?.supportReference??null,individualFingerLayout:fingerLayout(model),retractionAssessment:retractionAssessment(model),z:{evaluated:false,reason:'La posición Z y la anchura real de apoyo del dedo no están modeladas.'}},maxDiePenetration:null,dieOverlapSegments:[],
    backgaugeOverlapSegments:[],contactTolerance:Math.min(EPS,(model.thickness||0)/4),
    disclosure:'Chapa no presentada durante el traslado X: no se evalúan interferencias de chapa con matriz, tope ni alas previas en esta fase.'};
  }
  const problems=[];
  const t=model.thickness;
  const stop=model.stop;
  const rear=rearExtent(model);
  const tipGap=rear===null?null:stop.x-rear;
  let backgaugeState=rear===null?'sin borde a altura del dedo':'separado';
  const contactLine=model.assembly?.contour||model.centerline;
  const machine=typeof require==='function'?require('./machine-v85.js'):window.PlegarMachineV85;
  const machineGeometry=machine?.geometry(model);
  const gaugePolygon=machineGeometry?.finger||[{x:stop.x,y:stop.top},{x:stop.x+stop.width,y:stop.top},{x:stop.x+stop.width,y:stop.bottom},{x:stop.x,y:stop.bottom}];
  const supportSeat2d=assessSupportSeat2d(contactLine,t,machineGeometry?.fingerContact);
  const supportReference=model.stop?.supportReference??null;
  const gaugeHits=Clearance.sheetPolygonOverlaps(contactLine,t,gaugePolygon,EPS);
  if(machineGeometry?.fingerMode==='support'&&supportSeat2d.evaluated&&!supportSeat2d.seated){
   problems.push({code:'SUPPORT_NOT_SEATED',component:'Tope Support',message:'No se observa asiento de la cara inferior de la chapa sobre la repisa Support en la sección 2D. Revisar presentación y punto de apoyo.'});
  }
  if(gaugeHits.length){
   backgaugeState='interferencia';
   problems.push({code:'BACKGAUGE_OVERLAP',component:'Tope',message:'El espesor del perfil de chapa invade el contorno del tope representado. Revisar posición X, altura y orientación.'});
  }else if(tipGap!==null&&tipGap < -EPS){
   backgaugeState='detrás del tope';
   problems.push({code:'BACKGAUGE_WRONG_SIDE',component:'Tope',message:'Hay chapa detrás de la cara frontal del tope a su altura. Revisar la colocación; no se ha detectado cruce con su contorno.'});
  }else if(tipGap!==null&&Math.abs(tipGap)<=EPS)backgaugeState='contacto nominal';
  const dieHits=Clearance.sheetPolygonOverlaps(contactLine,t,model.toolProfiles.die.outline,EPS);
  if(dieHits.length)problems.push({code:'DIE_ENVELOPE',component:'Matriz',message:'El espesor del perfil de chapa invade el contorno de la matriz representada. Revisar geometría, apoyo y pliegues previos.'});
  const flangeClearances=[];
  // La cadena local anterior se detenía en el primer pliegue pendiente.
  // Eso omitía pliegues ya realizados más allá de un pliegue aún pendiente
  // (por ejemplo B1/B2 al trabajar B4 en la secuencia Omega 1-2-4-3).
  // La pose completa contiene todos los tramos; filtrar por estado realizado.
  const priorSegments=[];
  for(const side of ['left','right']){
   const items=model.assembly?.[side]?.items;
   if(Array.isArray(items)){
    for(const item of items)if(item.status==='realizado'&&item.from&&item.to){
     priorSegments.push({side,points:[item.from,item.to],bends:[item.throughBend]});
    }
   }
  }
  // Compatibilidad con escenas antiguas que aún no incluyen la pose completa.
  for(const path of model.previous?.paths||[]){
   const represented=priorSegments.some(item=>item.side===path.side&&
    item.points.length===path.points.length&&item.points.every((p,i)=>
     Math.abs(p.x-path.points[i].x)<1e-6&&Math.abs(p.y-path.points[i].y)<1e-6));
   if(!represented)priorSegments.push(path);
  }
  const toolPolys=[['Punzón',model.toolProfiles.punch.outline],['Matriz',model.toolProfiles.die.outline],
   ['Tope',gaugePolygon]];
  for(const path of priorSegments){
   // Distancia del perfil previo idealizado (línea central + t/2).
   // No es volumen barrido: todavía no calcula agarre ni recolocación 3D.
   for(const [name,polygon] of toolPolys){
    const d=Clearance.polylinePolygon(path.points,polygon);
    if(!Number.isFinite(d))continue;
    const gap=Math.max(0,d-t/2);
    flangeClearances.push({side:path.side,component:name,gap:Math.round(gap*1000)/1000});
    if(gap<=EPS)problems.push({code:'PRIOR_FLANGE_NEAR_TOOL',component:name,message:`Ala previa (${path.side==='left'?'izquierda':'derecha'}): posible solapamiento de perfil genérico en el plano. No contempla cambio de sujeción ni radio real de pliegues anteriores.`});
   }
  }
  const result={status:problems.length?'revisar':'sin alertas geométricas',problems,flangeClearances,priorBendsEvaluated:priorSegments.flatMap(p=>p.bends)||[],

   backgaugeState,backgaugeGap:tipGap===null?null:Math.round(tipGap*1000)/1000,backgaugeRearX:rear,
   backgaugeAssessment:{evaluated:rear!==null,state:backgaugeState,xMm:rear!==null&&Number.isFinite(stop.x)?stop.x:null,nominalXmm:Number.isFinite(stop.x)?stop.x:null,rearEdgeXmm:rear,gapMm:tipGap===null?null:Math.round(tipGap*1000)/1000,contactHeightMm:{top:stop.top,bottom:stop.bottom},mode:stop.mode||'unknown',source:stop.source||'unknown',fingerSection2dEvaluated:Array.isArray(machineGeometry?.finger),fingerSection2dSource:machineGeometry?.dimensionsSource||null,supportFootprint:{evaluated:false,reason:'El contorno X/Y del dedo no determina la superficie real de apoyo ni su longitud.'},supportSeat2d,supportReference,individualFingerLayout:fingerLayout(model),retractionAssessment:retractionAssessment(model),z:{evaluated:false,reason:'La posición Z y la anchura real de apoyo del dedo no están modeladas.'}},
   maxDiePenetration:null,dieOverlapSegments:dieHits,backgaugeOverlapSegments:gaugeHits,contactTolerance:Math.min(EPS,t/4),
   disclosure:'Cruces de franjas de espesor con los contornos representados, tolerancia máxima 0,05 mm. Sin resolución de uniones entre franjas ni profundidad exacta de penetración. Cribado NO certificado. Alas previas solo como bisagras planas idealizadas: no se modelan reposicionamiento, colisiones barridas, radios reales anteriores, deformación, sólidos CAD, ejes CNC ni el entorno 3D. La ausencia de alertas NO demuestra seguridad.'};
  return result;
 }
 return {inspect,rearExtent,assessFingerAxialOverlap,assessSupportSeat2d};
});


