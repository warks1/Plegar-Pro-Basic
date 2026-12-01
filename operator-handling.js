/* Plegar Pro Plus — manual operator sheet-handling sequence.
 * Conceptual action timeline only. No human/hand mesh, grip point, trajectory,
 * swept volume, ergonomics or collision-free path is inferred or certified.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PlegarOperatorHandling=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const clamp=n=>Math.max(0,Math.min(1,n));
 const smooth=n=>{const x=clamp(n);return x*x*(3-2*x);};
 const DEFAULTS=[
  ['release-backgauge','Liberar apoyo en los topes',1],
  ['grip-and-support','Sujetar la chapa manualmente y soportar su peso',2],
  ['lift-clear','Elevar hasta separar la pieza de punzón y matriz',2],
  ['withdraw','Retirar la chapa de la zona de plegado',2],
  ['reorient','Girar o cambiar la orientación de la pieza si el siguiente pliegue lo requiere',2],
  ['present','Presentar la chapa frente a la matriz',2],
  ['seat-backgauge','Apoyar contra los topes seleccionados',1],
  ['operator-confirmation','Confirmación del operario: apoyo, orientación y zona despejada',1]
 ];
 function create(profile,step,{requiresReorientation=false,phases=null}={}){
  if(!profile||!Array.isArray(profile.sequence)||!Number.isInteger(step)||step<0||step>=profile.sequence.length)
   throw new Error('Perfil y paso de secuencia válidos requeridos.');
  if(typeof requiresReorientation!=='boolean')throw new Error('La necesidad de reorientación debe ser booleana.');
  const definitions=phases??DEFAULTS;
  if(!Array.isArray(definitions)||!definitions.length)throw new Error('Fases manuales requeridas.');
  // Validate the complete custom definition before destructuring/filtering it.
  const validated=definitions.map(item=>{
   if(!Array.isArray(item)||item.length!==3||typeof item[0]!=='string'||!item[0]||
    typeof item[1]!=='string'||!item[1]||!Number.isFinite(item[2])||item[2]<=0)
    throw new Error('Fase manual inválida.');
   return {id:item[0],label:item[1],weight:item[2]};
  });
  const ids=validated.map(row=>row.id);
  if(new Set(ids).size!==ids.length)throw new Error('No se permiten fases manuales duplicadas.');
  if(ids.at(-1)!=='operator-confirmation')
   throw new Error('La confirmación del operario debe ser la última fase.');
  const rows=validated.filter(row=>row.id!=='reorient'||requiresReorientation);
  const total=rows.reduce((n,x)=>n+x.weight,0);
  let cursor=0;
  const timeline=rows.map(row=>{
   const start=cursor/total;cursor+=row.weight;
   return {...row,start,end:cursor/total};
  });
  return Object.freeze({
   step,bend:profile.sequence[step],timeline,totalWeight:total,
   operatorMode:'manual',
   status:'maniobra manual conceptual · trayectoria no evaluable',
   sheetTransferSimulated:false,handGeometryAvailable:false,
   gripValidated:false,ergonomicsValidated:false,collisionChecked:false,
   safePathProven:false,requiresOperatorConfirmation:true,
   note:'Secuencia orientativa de acciones del operario. No representa manos ni puntos de agarre, no calcula la trayectoria espacial de la chapa y no demuestra separación de obstáculos. Requiere validación presencial por personal cualificado.'
  });
 }
 function at(plan,t){
  if(!plan||plan.operatorMode!=='manual'||!Array.isArray(plan.timeline)||!plan.timeline.length)
   throw new Error('Plan manual inválido.');
  if(!Number.isFinite(t)||t<0||t>1)throw new Error('Tiempo de maniobra fuera de rango.');
  const phase=plan.timeline.find((x,i)=>t>=x.start&&(t<x.end||i===plan.timeline.length-1))||plan.timeline.at(-1);
  const local=clamp((t-phase.start)/(phase.end-phase.start));
  return {t,phase:phase.id,label:phase.label,phaseProgress:smooth(local),
   operatorMode:'manual',status:plan.status,
   sheetTransferSimulated:false,collisionChecked:false,safePathProven:false,
   requiresOperatorConfirmation:true,note:plan.note};
 }
 return {create,at};
});
