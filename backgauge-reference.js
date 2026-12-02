/* Referencia de apoyo por pliegue: lado de chapa separado del tipo Stop/Support. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.PlegarBackgaugeReference=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 function resolve(profile,bendId,setup=profile?.setup||{}){
  if(!profile||!Array.isArray(profile.segments)||!Array.isArray(profile.angles)||
   profile.segments.length!==profile.angles.length+1||
   !profile.segments.every(v=>Number.isFinite(v)&&v>0))
   throw new Error('Perfil inválido para resolver el lado de apoyo.');
  if(!Number.isInteger(bendId)||bendId<1||bendId>profile.angles.length)
   throw new Error('Pliegue fuera de rango para referencia de apoyo.');
  const index=bendId-1,n=profile.angles.length,segments=profile.segments;
  const sideChoice=setup.backgaugeSideByBend?.[index]??'auto';
  if(!['auto','before','after'].includes(sideChoice))
   throw new Error('Lado de apoyo B'+bendId+' desconocido.');
  const explicitSegment=setup.backgaugeSegmentByBend?.[index]??null;
  if(explicitSegment!==null&&(!Number.isInteger(explicitSegment)||
   explicitSegment<1||explicitSegment>segments.length))
   throw new Error('Segmento de apoyo B'+bendId+' fuera de rango.');
  const point=setup.backgaugePointByBend?.[index]??null;
  if(point!==null&&(!Number.isFinite(point)||point<0||point>10000))
   throw new Error('Distancia de apoyo B'+bendId+' debe estar entre 0 y 10000 mm.');
  const beforeFree=index===0,afterFree=index+2===segments.length;
  const shorter=segments[index]<=segments[index+1]?'before':'after';
  const automaticSide=beforeFree!==afterFree?(beforeFree?'before':'after'):shorter;
  const segmentIndex=explicitSegment!==null?explicitSegment-1:
   index+(sideChoice==='auto'?(automaticSide==='after'?1:0):(sideChoice==='after'?1:0));
  const side=segmentIndex<=index?'before':'after';
  const totalLengthMm=segments[segmentIndex];
  const distanceMm=point===null?totalLengthMm:point;
  if(distanceMm>totalLengthMm+1e-7)
   throw new Error('La distancia de apoyo B'+bendId+' supera la longitud del segmento seleccionado ('+totalLengthMm+' mm).');
  const atEnd=Math.abs(totalLengthMm-distanceMm)<=1e-6;
  const freeEdge=atEnd&&(segmentIndex===0||segmentIndex===segments.length-1);
  const manual=sideChoice!=='auto'||explicitSegment!==null||point!==null;
  return {bend:bendId,choice:sideChoice,side,segmentIndex:segmentIndex+1,
   distanceMm,totalLengthMm,manual,manualSegment:explicitSegment!==null,
   manualPoint:point!==null,atEnd,freeEdge,automatic:!manual,
   source:manual?'manual':'automatic',
   label:'Ala '+(segmentIndex+1)+' · '+(side==='before'?'anterior':'posterior'),
   reason:freeEdge?'Canto libre geométrico; accesibilidad física del dedo no evaluada.':
    'Referencia sobre tramo interior: no asumir apoyo válido sin comprobar cara frontal y geometría del dedo.',
   verified:false};
 }
 return {resolve};
});
