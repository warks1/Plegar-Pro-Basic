/* Plegar Pro Plus — rigid pose helper for manual sheet handling.
 * Applies a user-defined rigid transform to supplied sheet vertices.
 * It does not infer grip points, deform sheet metal, model a human, or test collisions.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PlegarOperatorSheetPose=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const finite3=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
 const add=(a,b)=>a.map((v,i)=>v+b[i]);
 const sub=(a,b)=>a.map((v,i)=>v-b[i]);
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function transform(vertices,{pivot,axis,angleDeg,translation=[0,0,0]}={}){
  if(!Array.isArray(vertices)||vertices.length<3||vertices.some(v=>!finite3(v)))
   throw new Error('Se requieren al menos tres vértices 3D válidos en milímetros.');
  if(!finite3(pivot)||!finite3(axis)||!finite3(translation)||!Number.isFinite(angleDeg))
   throw new Error('Pivote, eje, ángulo y traslación deben ser finitos.');
  const length=Math.hypot(...axis);
  if(length<1e-9)throw new Error('El eje de giro no puede ser nulo.');
  const u=axis.map(v=>v/length),theta=angleDeg*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta);
  const transformed=vertices.map(point=>{
   const p=sub(point,pivot),rotated=add(add(p.map(v=>v*c),cross(u,p).map(v=>v*s)),u.map(v=>v*dot(u,p)*(1-c)));
   return add(add(rotated,pivot),translation);
  });
  const clean=v=>Math.abs(v-Math.round(v))<1e-10?Math.round(v):v;
  const bounds=[0,1,2].map(i=>({min:clean(Math.min(...transformed.map(p=>p[i]))),max:clean(Math.max(...transformed.map(p=>p[i])))}));
  return Object.freeze({
   vertices:transformed,bounds,units:'mm',transformType:'rigid-user-defined',
   sheetDeformationIncluded:false,gripDefined:false,humanModelIncluded:false,
   collisionChecked:false,safePathProven:false,
   status:'pose geométrica rígida · colisiones no evaluadas',
   disclosure:'Transformación rígida de vértices suministrados por el usuario. No calcula deformación, agarre, peso, manos, obstáculos ni trayectoria segura. La ausencia de colisiones no está demostrada.'
  });
 }
 return {transform};
});
