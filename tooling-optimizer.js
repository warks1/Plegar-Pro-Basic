/* Plegar Pro Plus · agrupador de preparación de útiles por lote.
 * Agrupa sólo identidades exactas de punzón + matriz. No valida compatibilidad física.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PlegarToolingOptimizer=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const text=v=>typeof v==='string'?v.trim():'';
 const keyOf=setup=>JSON.stringify([text(setup?.punch),text(setup?.die)]);
 function optimize(jobs,{currentSetup=null,measuredToolChangeSeconds=null}={}){
  if(!Array.isArray(jobs)||!jobs.length)throw Error('Introduce al menos un trabajo.');
  const normalized=jobs.map((job,index)=>{
   if(!job||typeof job!=='object'||Array.isArray(job))throw Error('Trabajo inválido en posición '+(index+1)+'.');
   const punch=text(job.setup?.punch),die=text(job.setup?.die);
   if(!punch||!die)throw Error('El trabajo '+(job.name||job.id||index+1)+' necesita punzón y matriz identificados.');
   const quantity=job.quantity===undefined?1:job.quantity;
   if(!Number.isSafeInteger(quantity)||quantity<1)throw Error('La cantidad debe ser un entero positivo y seguro.');
   return {id:text(job.id)||String(index+1),name:text(job.name)||('Trabajo '+(index+1)),quantity,
    setup:{punch,die},key:keyOf({punch,die}),sourceIndex:index};
  });
  if(new Set(normalized.map(job=>job.id)).size!==normalized.length)
   throw Error('Hay identificadores de trabajo duplicados; cada orden debe ser única.');
  if(!Number.isSafeInteger(normalized.reduce((n,job)=>n+job.quantity,0)))
   throw Error('La cantidad total supera el rango numérico seguro.');
  const groups=[];
  for(const job of normalized){
   let group=groups.find(g=>g.key===job.key);
   if(!group){group={key:job.key,setup:{...job.setup},jobs:[],quantity:0,firstSourceIndex:job.sourceIndex};groups.push(group);}
   group.jobs.push(job);group.quantity+=job.quantity;
  }
  const initialKey=currentSetup?keyOf(currentSetup):null;
  if(currentSetup&&(!text(currentSetup.punch)||!text(currentSetup.die)))throw Error('El útil inicial debe identificar punzón y matriz.');
  groups.sort((a,b)=>{
   const ac=initialKey&&a.key===initialKey?1:0,bc=initialKey&&b.key===initialKey?1:0;
   return bc-ac||a.firstSourceIndex-b.firstSourceIndex;
  });
  const changesBetweenGroups=Math.max(0,groups.length-1);
  const initialChangeKnown=!!initialKey;
  const initialChange=initialChangeKnown&&groups.length&&groups[0].key!==initialKey?1:0;
  const totalChanges=changesBetweenGroups+initialChange;
  const timeProvided=measuredToolChangeSeconds!==null&&measuredToolChangeSeconds!==undefined;
  if(timeProvided&&(typeof measuredToolChangeSeconds!=='number'||!Number.isFinite(measuredToolChangeSeconds)||measuredToolChangeSeconds<0))
   throw Error('El tiempo medido por cambio debe ser un número finito igual o mayor que cero.');
  const timeValid=timeProvided;
  return {status:'AGRUPACIÓN_NOMINAL',groups:groups.map((g,index)=>({
    order:index+1,setup:g.setup,jobIds:g.jobs.map(j=>j.id),jobs:g.jobs.map(j=>({id:j.id,name:j.name,quantity:j.quantity})),
    jobCount:g.jobs.length,quantity:g.quantity
   })),jobCount:normalized.length,totalQuantity:normalized.reduce((n,j)=>n+j.quantity,0),
   distinctSetups:groups.length,changesBetweenGroups,initialChange,initialChangeKnown,totalToolChanges:totalChanges,
   estimatedChangeSeconds:timeValid?totalChanges*measuredToolChangeSeconds:null,
   measuredToolChangeSeconds:timeValid?measuredToolChangeSeconds:null,
   timeStatus:timeValid?'ESTIMACIÓN_CON_TIEMPO_MEDIDO':'NO_CONFIGURADO',
   assumptions:['Se agrupan sólo coincidencias exactas de identificador de punzón y matriz.',
    'No se presupone que útiles de la misma familia sean intercambiables.',
    'No se comprueban longitud, altura, amarre, segmentos, tonelaje, compatibilidad ni disponibilidad física.',
    'El orden agrupado es una propuesta de preparación; el orden de plegado de cada pieza no cambia.',
    ...(!initialChangeKnown?['Sin útil inicial declarado, los cambios cuentan sólo transiciones entre grupos; no incluyen el montaje inicial.']:[])],
   physicallyValidated:false,cncApproved:false};
 }
 function html(plan){
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  return '<section class="tooling-batch-plan"><h3>Preparación agrupada de útiles · propuesta nominal</h3>'+
   '<p>'+plan.jobCount+' trabajos · '+plan.totalQuantity+' unidades · '+plan.distinctSetups+' preparaciones distintas · '+
   plan.totalToolChanges+' cambios de útil'+(plan.estimatedChangeSeconds===null?' · tiempo no configurado':' · '+plan.estimatedChangeSeconds+' s según medición')+'</p>'+
   '<ol>'+plan.groups.map(g=>'<li><b>Preparación '+g.order+'</b> · Punzón '+esc(g.setup.punch)+' · Matriz '+esc(g.setup.die)+
    '<ul>'+g.jobs.map(j=>'<li>'+esc(j.name)+' × '+j.quantity+'</li>').join('')+'</ul></li>').join('')+'</ol>'+
   '<p><b>Atención:</b> agrupación por identificador, no validación de compatibilidad ni autorización CNC. Confirmar físicamente útiles y montaje.</p></section>';
 }
 return {optimize,html};
});
