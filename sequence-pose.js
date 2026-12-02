/* Pose global del perfil para un golpe. Conserva todas las alas y los pliegues
 * concluidos, incluso los que no tocan el B activo. Los dobleces anteriores
 * siguen siendo bisagras ideales; la orientación de recolocación es nominal.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PlegarSequencePose=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const rad=d=>d*Math.PI/180;
 const point=(x,y)=>({x:Math.round(x*1e6)/1e6,y:Math.round(y*1e6)/1e6});
 const add=(a,b)=>point(a.x+b.x,a.y+b.y);
 const validPoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
 const rotate=(p,origin,angle)=>{
  const x=p.x-origin.x,y=p.y-origin.y,c=Math.cos(angle),s=Math.sin(angle);
  return point(origin.x+x*c-y*s,origin.y+x*s+y*c);
 };
 function validate(profile,step,progress,scene){
  if(!profile||!Array.isArray(profile.angles)||!Array.isArray(profile.segments)||
   !Array.isArray(profile.sequence)||profile.angles.length<1||
   profile.segments.length!==profile.angles.length+1||
   profile.sequence.length!==profile.angles.length)
   throw new Error('Perfil incompleto: se requieren N pliegues, N+1 tramos y una secuencia completa.');
  const n=profile.angles.length;
  if(!profile.angles.every(Number.isFinite)||!profile.segments.every(v=>Number.isFinite(v)&&v>0))
   throw new Error('El perfil contiene ángulos o longitudes no válidos.');
  if(!profile.sequence.every(v=>Number.isInteger(v)&&v>=1&&v<=n)||
   new Set(profile.sequence).size!==n)
   throw new Error('La secuencia debe contener una sola vez cada pliegue B.');
  if(!Number.isInteger(step)||step<0||step>=n)
   throw new Error('Paso de secuencia fuera de rango.');
  if(!Number.isFinite(progress)||progress<0||progress>1)
   throw new Error('Progreso de pose entre 0 y 1.');
  if(!validPoint(scene?.center)||!validPoint(scene?.wingLeft)||!validPoint(scene?.wingRight)||
   !Array.isArray(scene?.centerline)||scene.centerline.length<2||
   !scene.centerline.every(validPoint)||!Number.isFinite(scene.turn))
   throw new Error('Escena incompleta: centro, alas, arco y ángulo deben ser finitos.');
 }
 function assemble(profile,step,progress,scene){
  validate(profile,step,progress,scene);
  const activeBend=profile.sequence[step];
  const completed=new Set(profile.sequence.slice(0,step));
  // Sobre la V el golpe local siempre se representa con las alas elevándose.
  // Si el ángulo firmado es negativo, la chapa debe presentarse volteada:
  // los pliegues YA realizados se reflejan en la cara de montaje, mientras
  // el B activo conserva magnitud positiva. No simula el agarre ni el giro
  // físico entre golpes; solo evita invertir las alas previas en la pose.
  const mountSign=scene.turn<0?-1:1;
  // Usar los vectores de las alas rectas (ala↔tangencia), no centro↔ala:
  // el segundo incluye la flecha del arco y falsea ligeramente el ángulo.
  const incomingHeading=Math.atan2(-(scene.tangentLeft.y-scene.wingLeft.y),
   scene.tangentLeft.x-scene.wingLeft.x);
  const outgoingHeading=Math.atan2(-(scene.wingRight.y-scene.tangentRight.y),
   scene.wingRight.x-scene.tangentRight.x);
  const activeTurnRad=((outgoingHeading-incomingHeading+Math.PI*3)%(Math.PI*2))-Math.PI;
  const activeTurnDeg=Math.abs(activeTurnRad)*180/Math.PI;
  const turns=profile.angles.map((angle,i)=>{
   const bend=i+1;
   if(bend===activeBend)return activeTurnDeg;
   return completed.has(bend)?angle*mountSign:0;
  });
  const vertices=[{x:0,y:0}];let direction=0;
  profile.segments.forEach((length,i)=>{
   if(i>0)direction+=rad(turns[i-1]);
   const last=vertices.at(-1);
   vertices.push(point(last.x+Math.cos(direction)*length,last.y-Math.sin(direction)*length));
  });
  const pivot=vertices[activeBend];
  // Alinear la pieza completa con la dirección REAL del ala izquierda
  // que entrega el modelo de contacto sobre la V. No inferir esta rotación
  // sumando ángulos: con pliegues negativos y secuencias no contiguas esa
  // suma puede colocar las alas previas en el sentido contrario.
  const sourceAngle=Math.atan2(vertices[activeBend-1].y-pivot.y,
   vertices[activeBend-1].x-pivot.x);
  const targetAngle=Math.atan2(scene.wingLeft.y-scene.tangentLeft.y,
   scene.wingLeft.x-scene.tangentLeft.x);
  const mounting=targetAngle-sourceAngle;
  const mapped=vertices.map(v=>rotate(v,pivot,mounting));
  mapped[activeBend]=point(scene.center.x,scene.center.y);
  const leftOffset=point(scene.wingLeft.x-mapped[activeBend-1].x,scene.wingLeft.y-mapped[activeBend-1].y);
  const rightOffset=point(scene.wingRight.x-mapped[activeBend+1].x,scene.wingRight.y-mapped[activeBend+1].y);
  for(let i=0;i<activeBend;i++)mapped[i]=add(mapped[i],leftOffset);
  for(let i=activeBend+1;i<mapped.length;i++)mapped[i]=add(mapped[i],rightOffset);
  mapped[activeBend-1]=point(scene.wingLeft.x,scene.wingLeft.y);
  mapped[activeBend]=point(scene.center.x,scene.center.y);
  mapped[activeBend+1]=point(scene.wingRight.x,scene.wingRight.y);
  const left=[],right=[],hinges=[];
  for(let bend=activeBend-1;bend>=1;bend--){
   left.push({from:mapped[bend],to:mapped[bend-1],throughBend:bend,
    status:completed.has(bend)?'realizado':'pendiente',length:profile.segments[bend-1]});
   hinges.push({bend,point:mapped[bend],status:completed.has(bend)?'realizado':'pendiente'});
  }
  for(let bend=activeBend+1;bend<=profile.angles.length;bend++){
   right.push({from:mapped[bend],to:mapped[bend+1],throughBend:bend,
    status:completed.has(bend)?'realizado':'pendiente',length:profile.segments[bend]});
   hinges.push({bend,point:mapped[bend],status:completed.has(bend)?'realizado':'pendiente'});
  }
  const segmentIntegrity=profile.segments.map((expectedMm,index)=>{
   const actualMm=Math.hypot(mapped[index+1].x-mapped[index].x,mapped[index+1].y-mapped[index].y);
   const activeAdjacent=index===activeBend-1||index===activeBend;
   const errorMm=actualMm-expectedMm;
   return {segment:index+1,expectedMm,actualMm:Math.round(actualMm*1e6)/1e6,
    errorMm:Math.round(errorMm*1e6)/1e6,activeAdjacent,
    status:activeAdjacent?'TRANSICION_AL_PLIEGUE_ACTIVO':
     Math.abs(errorMm)<=1e-5?'LONGITUD_CONSERVADA':'LONGITUD_ALTERADA'};
  });
  const rigidSegments=segmentIntegrity.filter(item=>!item.activeAdjacent);
  const rigidLengthIntegrity=rigidSegments.length===0||rigidSegments.every(item=>item.status==='LONGITUD_CONSERVADA');
  // La curva activa ya está en coordenadas de máquina; no volver a rotarla.
  const curve=scene.centerline.map(p=>point(p.x,p.y));
  curve[0]=point(scene.wingLeft.x,scene.wingLeft.y);
  curve[curve.length-1]=point(scene.wingRight.x,scene.wingRight.y);
  const contour=[...left.slice().reverse().map(item=>item.to),...curve,...right.map(item=>item.to)];
  return {left:{items:left,hinges:left.map(x=>({bend:x.throughBend,point:x.from,status:x.status})),end:mapped[0]},
   right:{items:right,hinges:right.map(x=>({bend:x.throughBend,point:x.from,status:x.status})),end:mapped.at(-1)},
   contour,hinges,completed:[...completed],pending:profile.angles.length-completed.size-1,
   segmentIntegrity,rigidLengthIntegrity,mountSign,
   sheetFaceMirroredForMachine:mountSign<0,
   mountingAngleDeg:mounting*180/Math.PI,physicallyRepositioned:false,
   note:mountSign<0?
    'Pose nominal en cara de montaje volteada: los pliegues previos se reflejan para mantener el sentido local del golpe sobre V. No simula agarre ni trayectoria. No anima ni valida la recolocación física.':
    'Pieza completa reconstruida con giros nominales y bisagras previas agudas. No anima ni valida la recolocación física.'};
 }
 return {assemble};
});
