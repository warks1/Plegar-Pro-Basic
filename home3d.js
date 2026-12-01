/* Plegar Pro Plus v0.40: motor de vistas de portada ligado al perfil del editor.
 * Render CAD nominal interactivo; no es un gemelo digital certificado de una máquina real.
 */
(function(root,factory){
 const api=factory(typeof module==='object'&&module.exports?require('./geometry2d.js'):root.PlegarGeometry2D,
 typeof module==='object'&&module.exports?require('./plan-drawing.js'):root.PlegarPlanDrawing,
 typeof module==='object'&&module.exports?require('./piece3d.js'):root.PlegarPiece3D,
 typeof module==='object'&&module.exports?()=>require('./fold-kinematics.js'):()=>root.PlegarFoldKinematics,
 typeof module==='object'&&module.exports?()=>require('./tooling3d.js'):()=>root.PlegarTooling3D,
 typeof module==='object'&&module.exports?require('./metal-render.js'):root.PlegarMetalRender,
 typeof module==='object'&&module.exports?require('./operator-sheet-pose.js'):root.PlegarOperatorSheetPose);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.PlegarHome3D=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(G,D,M,K,T,R,Pose){
 'use strict';
 const palette={sheet:{upper:'#57c7f1',lower:'#196b9c',edge:'#9cecff'},
 punch:{cap:'#d8e8f4',side:'#8da7ba'},die:{cap:'#9aaec1',side:'#526f86'},
 gauge:{cap:'#ffcd83',side:'#ae7a42'},table:{cap:'#8193a2',side:'#4a5968'},ram:{cap:'#bec6d1',side:'#6c7889'}};
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function steps(profile){return G.validate(profile).angles.length+2;}
 function frame(profile,stage,progress=0){
  const total=steps(profile),index=Math.max(1,Math.min(total,Math.floor(stage)));
  if(index===1)return K().frame(profile,0,0);
  if(index===total)return K().frame(profile,total-3,1);
  return K().frame(profile,index-2,Math.max(0,Math.min(1,progress)));
 }
 function frameMesh(profile,stage,progress,width,tools){
  const f=frame(profile,stage,progress),m=M.build(f.scene,width);
  return {f,mesh:tools?T().assemble(m,f.scene):m};
 }
 function boundsFor(profile,width=100,yaw=38,elevation=24){
  const count=steps(profile),boxes=[];
  for(let step=1;step<=count;step++){
   for(const t of [0,.22,.5,.78,1]){
    const {mesh}=frameMesh(profile,step,t,width,true);
    boxes.push(M.bounds(mesh,yaw,elevation));
   }
  }
  return {minX:Math.min(...boxes.map(b=>b.minX)),maxX:Math.max(...boxes.map(b=>b.maxX)),
   minY:Math.min(...boxes.map(b=>b.minY)),maxY:Math.max(...boxes.map(b=>b.maxY))};
 }
 function polys(mesh,yaw,elevation,zoom,bounds,profile={},id='pp-metal'){
  return R.polys(mesh,M.project(mesh,yaw,elevation,zoom,bounds),id,{material:profile.material||''});
 }
 function machine(profile,{stage=1,progress=0,width=100,yaw=30,elevation=22,zoom=1,bounds=null}={}){
  const {f,mesh}=frameMesh(profile,stage,progress,width,true);
  const svg='<svg class="home-simulation-svg" viewBox="0 0 900 480" role="img" aria-label="Punzón, matriz, tope y chapa en ciclo 3D de plegado">'+
   R.defs('pp-machine-metal')+'<defs><linearGradient id="home-bed" x2="0" y2="1"><stop stop-color="#244158"/><stop offset="1" stop-color="#071724"/></linearGradient></defs>'+
   '<rect width="900" height="480" fill="#091d2d"/><path d="M0 86 H900 M0 372 H900" stroke="#24445b" stroke-width="1"/>'+
   '<rect x="15" y="46" width="870" height="17" rx="4" fill="url(#home-bed)" stroke="#477087"/>'+
   '<rect x="17" y="410" width="866" height="28" rx="5" fill="url(#home-bed)" stroke="#4f738c"/>'+
   '<rect x="30" y="75" width="14" height="334" fill="#284257"/><rect x="855" y="75" width="14" height="334" fill="#284257"/>'+
   '<title>Simulación geométrica de '+esc(f.phase)+'; ángulo '+f.angle.toFixed(1)+' grados. Modelo nominal no CNC.</title>'+
   polys(mesh,yaw,elevation,zoom,bounds,profile,'pp-machine-metal')+'</svg>';
  return {svg,frame:f,faceCount:mesh.faces.length};
 }
 // La pieza objetivo NO depende del último golpe, del orden ni de la recolocación.
 // Usar exactamente el mismo perfil y malla que Planos (referencia nominal).
 function finishedMesh(profile,width){
  const p=G.validate(profile);
  if(!Number.isFinite(width)||width<1||width>5000)throw Error('Ancho final de la pieza de 1 a 5000 mm.');
  return D.meshFromProfile(G.vertices(p),p.thickness,width);
 }
 function preview(profile,{width=100,yaw=38,elevation=25,zoom=1}={}){
  const mesh=finishedMesh(profile,width);
  return '<svg class="home-preview-svg" viewBox="0 0 900 480" role="img" aria-label="Vista previa 3D de la pieza programada">'+
   R.defs('pp-preview-metal')+R.background('pp-preview-metal')+
   '<path d="M0 420 H900 M60 0 V480" stroke="#193b53" stroke-width="1"/>'+
   polys(mesh,yaw,elevation,zoom,null,profile,'pp-preview-metal')+
   '<text x="22" y="34" fill="#8ccff5" font-size="15">PIEZA PROGRAMADA · '+esc(profile.name||'Sin nombre')+'</text>'+
   '<text x="22" y="460" fill="#d6e7f5" font-size="12">Vista nominal 3D desde el perfil del editor · '+Number(width).toFixed(0)+' mm de ancho ilustrativo</text></svg>';
 }
 function operatorPose(profile,{width=100,yaw=38,elevation=25,zoom=1,pivot=[0,0,0],axis=[0,0,1],angleDeg=0,translation=[0,0,0]}={}){
  if(!Pose||typeof Pose.transform!=='function')throw new Error('Motor de pose manual no disponible.');
  const mesh=finishedMesh(profile,width);
  const transformed=Pose.transform(mesh.vertices.map(v=>[v.x,v.y,v.z]),{pivot,axis,angleDeg,translation});
  const posed={...mesh,vertices:transformed.vertices.map(v=>({x:v[0],y:v[1],z:v[2]})),source:'Malla final transformada como cuerpo rígido; sin deformación ni validación de colisiones.'};
  const svg='<svg class="home-preview-svg operator-pose-svg" viewBox="0 0 900 480" role="img" aria-label="Pose rígida de la chapa para manipulación manual, colisiones no evaluadas">'+
   R.defs('pp-operator-pose')+R.background('pp-operator-pose')+
   '<path d="M0 420 H900 M60 0 V480" stroke="#193b53" stroke-width="1"/>'+
   polys(posed,yaw,elevation,zoom,null,profile,'pp-operator-pose')+
   '<text x="22" y="34" fill="#8ccff5" font-size="15">MANIPULACIÓN MANUAL · POSE RÍGIDA</text>'+
   '<text x="22" y="460" fill="#d6e7f5" font-size="12">Sin deformación, agarres ni comprobación de colisiones o trayectoria segura</text></svg>';
  return {svg,mesh:posed,bounds:transformed.bounds,status:transformed.status,collisionChecked:false,safePathProven:false,disclosure:transformed.disclosure};
 }
 function thumb(profile,{width=100}={}){const svg=preview(profile,{width});return svg.replace('home-preview-svg','home-thumb-svg');}
 function stepThumbnail(profile,stage,{width=100}={}){
  const mesh=stage===steps(profile)?finishedMesh(profile,width):frameMesh(profile,stage,stage===1?0:1,width,false).mesh;
  return '<svg class="home-step-svg" viewBox="0 0 900 480" aria-hidden="true">'+R.defs('pp-step-metal')+R.background('pp-step-metal')+polys(mesh,38,25,1,null,profile,'pp-step-metal')+'</svg>';
 }
 return {steps,frame,boundsFor,machine,preview,thumb,stepThumbnail,finishedMesh,operatorPose};
});