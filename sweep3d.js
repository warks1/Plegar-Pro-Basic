/* Plegar Pro Plus v0.27 — muestreo discreto de holguras NOMINALES durante un ciclo.
 * Evalúa únicamente alas anteriores y prismas genéricos (punch/die/gauge).
 * El pliegue activo, los contactos previstos, ejes de máquina y reorientaciones
 * entre pasos quedan FUERA del modelo; los instantes entre muestras NO se evalúan.
 * Los resultados NO constituyen colisiones certificadas ni autorización CNC.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PlegarSweep3D=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const K=typeof require==='function'?require('./fold-kinematics.js'):window.PlegarFoldKinematics;
 const M=typeof require==='function'?require('./piece3d.js'):window.PlegarPiece3D;
 const P=typeof require==='function'?require('./proximity3d.js'):window.PlegarProximity3D;
 const NOTE='MUESTREO DISCRETO ILUSTRATIVO de alas anteriores frente a prismas de herramientas genéricas y dedos individuales medidos cuando están configurados. Usa el rango axial Z medido si está definido y el datum coincide con un borde; en otro caso conserva el ancho de proyecto y lo identifica como no medido. Usa Centro X/Fondo X medidos para dimensionar el perfil X; si falta el datum, conserva el perfil genérico y lo identifica como no evaluado. Informa el ID del dedo más próximo, pero NO calcula retracción necesaria ni movimiento físico del tope. Sin barrido continuo, modelo CAD verificado, pliegue activo, contacto físico, eje X/Y/Z real ni recolocación entre pliegues. Separación positiva NO demuestra ausencia de colisión. NO CNC / SIN VERIFICAR.';
 function sample(profile,step,width=100,{intervals=24,nearMm=2}={}){
  if(!Number.isInteger(intervals)||intervals<4||intervals>64)throw new Error('Número de intervalos de muestreo entre 4 y 64.');
  if(!Number.isFinite(nearMm)||nearMm<0||nearMm>1000)throw new Error('Umbral de proximidad inválido.');
  // K.frame and M.build also validate part/step/tool selection and width.
  const requestedWidth=width;
  const dimensions=M.resolveDimensions(K.frame(profile,step,0).scene,width);
  width=dimensions.width;
  const rows=[];let min=null,earliest=null,totalPairs=0;
  for(let i=0;i<=intervals;i++){
   const time=i/intervals,f=K.frame(profile,step,time);
   // La chapa no se encuentra en la V cuando se desplaza el tope X entre B.
   // No evaluar como colisión una pieza virtual que se ha retirado de la escena.
   if(f.scene.sheetPresented===false){
    rows.push({t:time,percent:Math.round(time*1000)/10,phase:f.phase,angle:f.angle,
     minimum:null,evaluatedSegments:0,checkedPairs:0,sheetPresented:false,
     sheetTransferAssessment:f.sheetTransferAssessment,
     status:'preparación X: chapa fuera de máquina, no evaluable'});
    continue;
   }
   const sheet=M.build(f.scene,width),r=P.inspect(sheet,f.scene,{nearMm});
   const item={t:time,percent:Math.round(time*1000)/10,phase:f.phase,angle:f.angle,sheetPresented:true,
    sheetTransferAssessment:f.sheetTransferAssessment,
    minimum:r.minimum?{mm:r.minimum.mm,segment:r.minimum.segment,tool:r.minimum.tool,fingerId:r.minimum.fingerId||null}:null,
    evaluatedSegments:r.evaluatedSegments,checkedPairs:r.checkedPairs,
    status:!r.minimum?'no evaluable':r.minimum.mm<=1e-9?'solapamiento nominal':r.minimum.mm<nearMm?'proximidad nominal':'separado en muestras'};
   rows.push(item);totalPairs+=r.checkedPairs;
   if(item.minimum && (!min||item.minimum.mm<min.mm-1e-9))min={...item.minimum,t:time,percent:item.percent,phase:item.phase};
   if(!earliest && item.minimum && item.minimum.mm<nearMm)earliest={...item.minimum,t:time,percent:item.percent,phase:item.phase};
  }
  // Comprobar expresamente los límites de fase, aunque no coincidan con
  // la cuadrícula uniforme. No sustituye el barrido continuo entre muestras.
  const phaseBoundaryTimes=[0,.12,.22,.28,.78,1];
  const phaseBoundaryRows=phaseBoundaryTimes.map(time=>{
   const f=K.frame(profile,step,time);
   if(f.scene.sheetPresented===false)return {t:time,phase:f.phase,sheetPresented:false,
    evaluated:false,minimum:null,checkedPairs:0,status:'transferencia de chapa no evaluada'};
   const result=P.inspect(M.build(f.scene,width),f.scene,{nearMm});
   const transfer=f.sheetTransferAssessment;
   const transferEvaluated=transfer?.evaluated===true;
   const placementVerified=transfer?.placementVerified===true;
   const nominalStatus=!result.minimum?'sin pares evaluables':result.minimum.mm<=1e-9?
    'solapamiento nominal en límite de fase':result.minimum.mm<nearMm?
    'proximidad nominal en límite de fase':'separado en límite de fase';
   return {t:time,phase:f.phase,sheetPresented:true,sheetPresentedNominally:true,
    evaluated:result.evaluatedSegments>0,transferEvaluated,placementVerified,
    sheetTransferAssessment:transfer,
    minimum:result.minimum?{mm:result.minimum.mm,segment:result.minimum.segment,
     tool:result.minimum.tool,fingerId:result.minimum.fingerId||null}:null,
    checkedPairs:result.checkedPairs,evaluatedSegments:result.evaluatedSegments,
    status:nominalStatus+(transferEvaluated?'':' · recolocación física NO evaluada')};
  });
  const boundaryMinimum=phaseBoundaryRows.filter(r=>r.minimum).reduce((best,row)=>
   !best||row.minimum.mm<best.mm?{...row.minimum,t:row.t,phase:row.phase}:best,null);
  const boundaryCheckedPairs=phaseBoundaryRows.reduce((sum,row)=>sum+row.checkedPairs,0);
  const count=Math.max(0,...rows.map(r=>r.evaluatedSegments));
  const preparationSamples=rows.filter(r=>r.sheetPresented===false).length;
  return {model:'muestreo_prismas_nominales_v0.27',step:step+1,bend:profile.sequence[step],width,requestedWidth,
   widthSource:dimensions.widthSource,axialRangeUsed:dimensions.axialRangeUsed,
   axialRangeStatus:dimensions.axialRangeStatus,zMinMm:dimensions.zMinMm,zMaxMm:dimensions.zMaxMm,
   intervals,frames:rows.length,nearMm,checkedPairs:totalPairs,evaluatedSegments:count,preparationSamples,unresolvedTransferSamples:rows.filter(r=>r.sheetTransferAssessment?.evaluated!==true).length,
   transferEvaluated:rows.length>0&&rows.every(r=>r.sheetTransferAssessment?.evaluated===true),
   minimum:min,firstNear:earliest,rows,phaseBoundaryRows,boundaryMinimum,boundaryCheckedPairs,phaseBoundaryTransferEvaluated:phaseBoundaryRows.every(row=>row.transferEvaluated===true),
   verdict:count===0?'No hay alas previas representables en este paso':min?.mm<=1e-9?'Posible solapamiento en alguna muestra':min&&min.mm<nearMm?'Proximidad en alguna muestra':'Sin proximidad en muestras evaluables (NO garantiza seguridad)',
   safetyApproved:false,cncApproved:false,manufacturerGeometryVerified:false,continuousSweep:false,
   note:NOTE+' Los instantes de traslado X con chapa retirada se excluyen del cribado; la retirada y recolocación físicas NO se simulan. Se comprueban por separado los límites exactos de fase, pero los intervalos intermedios siguen sin barrido continuo.'};
 }
 function at(report,cycle){
  if(!Array.isArray(report?.rows)||!report.rows.length||!Number.isFinite(cycle)||cycle<0||cycle>1)throw new Error('Informe o posición de ciclo inválidos.');
  return report.rows[Math.min(report.rows.length-1,Math.round(cycle*report.intervals))];
 }
 function exportReport(report){
  if(!Array.isArray(report?.rows)||!Number.isInteger(report.frames))throw new Error('Informe de barrido inválido.');
  return JSON.stringify({application:'Plegar Pro Plus',version:'0.27',type:'cribado_discreto_3d',
   generatedAt:new Date().toISOString(),...report,authorization:{cnc:false,industrialSafety:false,collisionCertification:false}},null,2);
 }
 return {sample,at,exportReport,NOTE};
});
