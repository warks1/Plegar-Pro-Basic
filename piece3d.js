/* Plegar Pro Plus v0.9: dimensional 3D strip mesh of the idealized 2D chain.
 * Projection-only geometry. Uses a measured axial Z band when supplied; otherwise uses the project width as an illustrative dimension.
 * No press brake, tool solids, material physics or verified collisions.
 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PlegarPiece3D=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const rad=d=>d*Math.PI/180;
 const Offset=typeof module==='object'&&module.exports?require('./sheet-offset.js'):window.PlegarSheetOffset;
 function resolveDimensions(scene,requestedWidth=100){
  if(!Number.isFinite(requestedWidth)||requestedWidth<=0||requestedWidth>5000)
   throw new Error('Ancho ilustrativo inválido (0–5000 mm).');
  const setup=scene?.machineSetup||{},range=setup.sheetAxialRangeZmm;
  const origin=Number.isFinite(setup.sheetZOriginMm)?setup.sheetZOriginMm:0;
  if(range&&Number.isFinite(range.minMm)&&Number.isFinite(range.maxMm)&&range.maxMm>range.minMm&&range.maxMm-range.minMm<=5000){
   const minMm=range.minMm,maxMm=range.maxMm,rangeOrigin=range.sheetZOriginMm;
   const originMatches=Number.isFinite(rangeOrigin)&&Math.abs(rangeOrigin-origin)<=1e-6;
   const atMin=Number.isFinite(rangeOrigin)&&Math.abs(rangeOrigin-minMm)<=1e-6;
   const atMax=Number.isFinite(rangeOrigin)&&Math.abs(rangeOrigin-maxMm)<=1e-6;
   if(originMatches&&(atMin||atMax)){
    return {width:maxMm-minMm,zStartMm:rangeOrigin,zEndMm:atMin?maxMm:minMm,
     zMinMm:minMm,zMaxMm:maxMm,zOriginMm:rangeOrigin,zDirection:atMin?1:-1,
     widthSource:'medición axial Z introducida',axialRangeUsed:true,axialRangeStatus:'DATUM_EN_BORDE'};
   }
   const originStatus=!Number.isFinite(rangeOrigin)?'ORIGEN_Z_NO_VALIDO':
    !originMatches?'ORIGEN_Z_INCONSISTENTE':'DATUM_NO_COINCIDE_CON_BORDE';
   const originMessage=!Number.isFinite(rangeOrigin)?'origen de banda Z no válido':
    !originMatches?'origen de banda Z no coincide con el origen de chapa':
    'datum Z no coincide con un borde';
   return {width:requestedWidth,zStartMm:origin,zEndMm:origin+requestedWidth,
    zMinMm:Math.min(origin,origin+requestedWidth),zMaxMm:Math.max(origin,origin+requestedWidth),
    zOriginMm:origin,zDirection:1,widthSource:'ancho de proyecto; '+originMessage,
    axialRangeUsed:false,axialRangeStatus:originStatus};
  }
  return {width:requestedWidth,zStartMm:origin,zEndMm:origin+requestedWidth,
   zMinMm:Math.min(origin,origin+requestedWidth),zMaxMm:Math.max(origin,origin+requestedWidth),
   zOriginMm:origin,zDirection:1,widthSource:range&&Number.isFinite(range.minMm)&&Number.isFinite(range.maxMm)&&range.maxMm-range.minMm>5000?
    'ancho de proyecto; rango axial supera el límite de 5000 mm':
    range?'ancho de proyecto; banda axial Z no válida':'ancho de proyecto (sin banda axial medida)',
   axialRangeUsed:false,axialRangeStatus:range?
    (Number.isFinite(range.minMm)&&Number.isFinite(range.maxMm)&&range.maxMm-range.minMm>5000?
     'RANGO_Z_EXCEDE_MAXIMO':'RANGO_Z_NO_VALIDO'):'SIN_RANGO_Z'};
 }
 function build(scene,width=100){
  const dimensions=resolveDimensions(scene,width);
  width=dimensions.width;
  const contour=scene.assembly?.contour,t=scene.thickness;
  if(!Array.isArray(contour)||contour.length<2||!Number.isFinite(t)||t<=0)throw new Error('Perfil geométrico 2D requerido.');
  // Track original contour stations, otherwise coincident arc samples at zero
  // progress cause the visual status to shift to the wrong flange.
  const stations=[];
  contour.forEach((v,i)=>{if(!stations.length||Math.hypot(v.x-stations.at(-1).point.x,v.y-stations.at(-1).point.y)>1e-7)stations.push({point:v,index:i});});
  const points=stations.map(s=>s.point);
  const left=scene.assembly.left.items.slice().reverse().map(s=>s.status==='realizado'?'completed':'pending');
  const right=scene.assembly.right.items.map(s=>s.status==='realizado'?'completed':'pending');
  const activeEdges=contour.length-1-left.length-right.length;
  if(activeEdges<1)throw new Error('Secuencia de perfil inconsistente.');
  const rawStatuses=[...left,...Array(activeEdges).fill('active'),...right];
  const segmentStatuses=stations.slice(1).map((st,i)=>{
   const slice=rawStatuses.slice(stations[i].index,st.index);
   return slice.includes('active')?'active':slice.at(-1)||'pending';
  });
  if(points.length<2)throw new Error('Perfil degenerado.');
  const vertices=[],offsets=Offset.normals(points,t);
  // El borde inicial de chapa se sitúa en coordenadas Z de máquina cuando el
  // operario ha introducido su origen. Sin ese dato se conserva el origen 0.
  const zOrigin=dimensions.zStartMm,zEnd=dimensions.zEndMm;
  for(let i=0;i<points.length;i++){
   const {x:nx,y:ny}=offsets[i],p=points[i];
   vertices.push({x:p.x+nx,y:p.y+ny,z:zOrigin},{x:p.x-nx,y:p.y-ny,z:zOrigin},
    {x:p.x+nx,y:p.y+ny,z:zEnd},{x:p.x-nx,y:p.y-ny,z:zEnd});
  }
  const faces=[];
  for(let i=0;i<points.length-1;i++){
   const a=i*4,b=a+4,status=segmentStatuses[i];
   faces.push({ids:[a,b,b+2,a+2],kind:'upper',status}, {ids:[a+1,a+3,b+3,b+1],kind:'lower',status},
              {ids:[a,a+1,b+1,b],kind:'edge',status}, {ids:[a+2,b+2,b+3,a+3],kind:'edge',status});
  }
  faces.push({ids:[0,2,3,1],kind:'edge'},{ids:[vertices.length-4,vertices.length-3,vertices.length-1,vertices.length-2],kind:'edge'});
  return {vertices,faces,segmentStatuses,stations:points.length,width,thickness:t,
   zOriginMm:zOrigin,zEndMm:zEnd,zMinMm:dimensions.zMinMm,zMaxMm:dimensions.zMaxMm,
   zDirection:dimensions.zDirection,widthSource:dimensions.widthSource,
   axialRangeUsed:dimensions.axialRangeUsed,axialRangeStatus:dimensions.axialRangeStatus,
   source:dimensions.axialRangeUsed?
    'Perfil 2D idealizado extruido con banda axial Z introducida; no es CAD verificado ni programa CNC.':
    'Perfil 2D idealizado extruido con ancho de proyecto; no es una medida axial de máquina ni programa CNC.'};
 }
 function bounds(mesh,yaw=38,elevation=24){
  if(!mesh?.vertices?.length||![yaw,elevation].every(Number.isFinite))throw new Error('Límites 3D inválidos.');
  const a=rad(yaw),e=rad(elevation),ca=Math.cos(a),sa=Math.sin(a),ce=Math.cos(e),se=Math.sin(e);
  const points=mesh.vertices.map(p=>{const x=p.x*ca+p.z*sa,d=-p.x*sa+p.z*ca;return {x,y:p.y*ce-d*se};});
  return {minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x)),minY:Math.min(...points.map(p=>p.y)),maxY:Math.max(...points.map(p=>p.y))};
 }
 function project(mesh,yaw=38,elevation=24,zoom=1,fixedBounds=null){
  if(![yaw,elevation,zoom].every(Number.isFinite)||zoom<=0||zoom>3)throw new Error('Vista 3D inválida.');
  const a=rad(yaw),e=rad(elevation),ca=Math.cos(a),sa=Math.sin(a),ce=Math.cos(e),se=Math.sin(e);
  const raw=mesh.vertices.map(p=>{const xx=p.x*ca+p.z*sa,deep=-p.x*sa+p.z*ca;return {x:xx,y:p.y*ce-deep*se,depth:deep*ce+p.y*se};});
  const view=fixedBounds||bounds(mesh,yaw,elevation);
  const {minX,maxX,minY,maxY}=view;
  if(![minX,maxX,minY,maxY].every(Number.isFinite)||maxX<minX||maxY<minY)throw new Error('Límites de cámara inválidos.');
  const fit=Math.min(720/Math.max(1,maxX-minX),360/Math.max(1,maxY-minY),7)*zoom;
  const midX=(minX+maxX)/2,midY=(minY+maxY)/2;
  const vertices=raw.map(p=>({x:450+(p.x-midX)*fit,y:238+(p.y-midY)*fit,depth:p.depth}));
  const faces=mesh.faces.map((f,i)=>({kind:f.kind,status:f.status||null,group:f.group||'sheet',points:f.ids.map(id=>vertices[id]),depth:f.ids.reduce((s,id)=>s+vertices[id].depth,0)/f.ids.length,index:i}));
  const rearGauge=faces.filter(f=>f.group==='gauge').sort((a,b)=>b.depth-a.depth);
  const visibleBodies=faces.filter(f=>f.group!=='gauge').sort((a,b)=>b.depth-a.depth);
  // The backgauge stays behind the sheet in every camera; depth sorting alone
  // could paint it over the workpiece when the view is rotated.
  return {vertices,faces:[...rearGauge,...visibleBodies],fit};
 }
 return {build,project,bounds,resolveDimensions};
});
