/* Plegar Pro Plus — bridge between manual handling phases and explicit rigid sheet pose.
 * A reorientation is never guessed: vertices change only when the operator supplies
 * a complete pivot/axis/angle/translation definition. This is not a swept path.
 */
(function(root,factory){
 const api=factory(
  typeof module==='object'&&module.exports?require('./operator-handling.js'):root.PlegarOperatorHandling,
  typeof module==='object'&&module.exports?require('./operator-sheet-pose.js'):root.PlegarOperatorSheetPose
 );
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PlegarOperatorPoseSequence=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(Handling,Pose){
 'use strict';
 function evaluate(plan,progress,vertices,pose=null){
  if(!Handling||!Pose)throw Error('Motores de manipulación manual no disponibles.');
  if(!Array.isArray(vertices)||vertices.length<3||
   vertices.some(v=>!Array.isArray(v)||v.length!==3||v.some(n=>!Number.isFinite(n))))
   throw Error('Se requieren al menos tres vértices 3D válidos en mm.');
  const action=Handling.at(plan,progress);
  const reorientation=plan.timeline.find(x=>x.id==='reorient');
  const reorientationReached=!!reorientation&&progress>=reorientation.start;
  if(!reorientationReached||pose===null){
   return {phase:action,vertices:vertices.map(v=>v.slice()),poseApplied:false,
    status:reorientationReached?'reorientación pendiente de definición; geometría sin transformar':'sin reorientación aplicada',
    collisionChecked:false,safePathProven:false,sheetTransferSimulated:false,
    disclosure:'La secuencia manual es conceptual. Sin pose explícita no se modifica la geometría; no se calcula trayectoria, agarre ni colisiones.'};
  }
  if(!pose||typeof pose!=='object'||!Array.isArray(pose.pivot)||
   !Array.isArray(pose.axis)||!Number.isFinite(pose.angleDeg)||
   !Array.isArray(pose.translation))
   throw Error('Define pivote, eje, ángulo y traslación para aplicar la pose manual.');
  const transformed=Pose.transform(vertices,{pivot:pose.pivot,axis:pose.axis,
   angleDeg:pose.angleDeg,translation:pose.translation});
  return {phase:action,vertices:transformed.vertices,poseApplied:true,
   bounds:transformed.bounds,status:'pose rígida definida por el usuario; trayectoria no evaluada',
   collisionChecked:false,safePathProven:false,sheetTransferSimulated:false,
   disclosure:'Se aplica una transformación rígida explícita definida por el usuario. No representa manos ni agarres, no calcula la trayectoria entre poses ni demuestra ausencia de colisiones.'};
 }
 return {evaluate};
});
