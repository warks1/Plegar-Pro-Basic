/* Plegar Pro Plus v0.43 · hoja de proceso nominal para cada paso.
 * No es programación CNC ni un control de colisiones certificado.
 */
(function(root,factory){
 const api=factory(typeof module==='object'&&module.exports?require('./geometry2d.js'):root.PlegarGeometry2D,
  typeof module==='object'&&module.exports?require('./bendcalc.js'):root.PlegarBendCalc,
  typeof module==='object'&&module.exports?require('./engineering-checks.js'):root.PlegarEngineeringChecks);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.PlegarWorkplan=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(G,C,Checks){
 'use strict';
 function estimateProductionTime(model,bendCount){
  const unknown={status:'NO_CONFIGURADO',evaluated:false,perPieceSeconds:null,batchSeconds:null,
   reason:'Introduce tiempos medidos de ciclo, manipulación y cambio de útiles; no se usan tiempos inventados.'};
  if(!model||typeof model!=='object'||Array.isArray(model))return unknown;
  const keys=['cycleSecondsPerBend','handlingSecondsPerBend','toolChangeSeconds','toolChangesPerBatch','setupSecondsPerBatch','quantity'];
  const values={};
  for(const key of keys){
   const value=model[key];
   if(typeof value!=='number'||!Number.isFinite(value)||value<0)return {...unknown,reason:'Falta un valor numérico válido para '+key+'.'};
   values[key]=value;
  }
  if(!Number.isInteger(values.toolChangesPerBatch)||!Number.isInteger(values.quantity)||values.quantity<1)
   return {...unknown,reason:'Los cambios de útiles y la cantidad deben ser enteros; la cantidad mínima es 1.'};
  const formingPerPiece=bendCount*(values.cycleSecondsPerBend+values.handlingSecondsPerBend);
  const toolChanges=values.toolChangesPerBatch*values.toolChangeSeconds;
  const batchSeconds=(formingPerPiece+toolChanges)*values.quantity+values.setupSecondsPerBatch;
  return {status:'ESTIMACIÓN_CONFIGURADA',evaluated:true,source:'TIEMPOS_MEDIDOS_POR_OPERARIO',
   bendCount,quantity:values.quantity,formingPerPieceSeconds:formingPerPiece,
   toolChangeBatchSeconds:toolChanges*values.quantity,setupBatchSeconds:values.setupSecondsPerBatch,
   perPieceSeconds:batchSeconds/values.quantity,batchSeconds,
   reason:'Estimación basada exclusivamente en tiempos introducidos por el taller; no es tiempo CNC calculado por la máquina.'};
 }
 function build(profile,{width=100}={}){
  const p=G.validate(profile),setup=C.validateSetup(profile.setup),calc=C.estimate(p,setup);
  const review=Checks.analyse({...p,setup},{width});
  const productionTime=estimateProductionTime(profile.productionTimeModel,p.sequence.length);
  const rows=p.sequence.map((bend,i)=>{
   const index=bend-1,angle=p.angles[index],a=p.segments[index],b=p.segments[index+1];
   const minFlange=.7*calc.die.opening,near=(a<minFlange||b<minFlange);
   const inside=180-Math.abs(angle);
   const issues=[];
   if(near)issues.push('Tramo contiguo bajo regla orientativa de 0,7×V');
   if(inside<calc.punch.angle||inside<calc.die.angle)issues.push('Ángulo interior inferior al ángulo nominal de herramienta');
   const row=calc.rows[index];
   if(row&&row.usedSetback*2>a+b)issues.push('Retranqueos del pliegue superan la suma de tramos contiguos');
   return {step:i+1,bend,angle,inside,preceding:a,following:b,
    die:setup.die,punch:setup.punch,opening:calc.die.opening,
    ...(()=>{const gauge=C.backgaugeTarget(p,bend,setup);return {backgaugeX:gauge.x,backgaugeSource:gauge.source,backgaugeZ:gauge.z,backgaugeZReference:gauge.zReference,backgaugeZSource:gauge.zSource,backgaugeFingerIds:gauge.fingerIds};})(),
    minFlange,radius:row.radius,kFactor:row.kFactor,allowance:row.allowance,deduction:row.deduction,flatCenter:calc.flat===null?null:row.flatCenter,issues};
  });
  return {name:p.name,material:p.material,thickness:p.thickness,width,
   setup,rows,nominalLength:calc.nominal,flat:calc.flat,estimatedForceKN:review.forceKN,dimensionBasis:calc.dimensionBasis,productionTime,productionTimeModel:profile.productionTimeModel||{},
   issues:[...calc.problems,...review.warnings],intersections:review.intersections,
   warning:'Ficha geométrica orientativa. NO CNC / NO APTO PARA FABRICACIÓN. Sin máquina calibrada, radios, colisiones o utillaje real validado.'};
 }
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function html(plan){
  return '<div class="ed-workplan-heading"><strong>HOJA DE PLEGADO · ORDEN SELECCIONADO</strong><span>Se actualiza al tocar los pliegues, cambiar el orden, los útiles o las coordenadas nominales X/Z de cada B.</span></div>'+
   '<div class="ed-workplan-scroll"><table><thead><tr><th>Paso</th><th>Pliegue</th><th>Giro</th><th>Interior</th><th>Tramo antes</th><th>Tramo después</th><th>Ri efectivo (mm)</th><th>K efectivo</th><th>Punzón</th><th>Matriz</th><th>Tope X (mm)</th><th>Tope Z nominal (mm)</th><th>Dedos asignados</th><th>Centro desarrollo (mm)</th><th>Revisión</th></tr></thead><tbody>'+
   plan.rows.map(r=>'<tr><td>'+r.step+'</td><td>B'+r.bend+'</td><td>'+r.angle+'°</td><td>'+r.inside+'°</td><td>'+r.preceding+' mm</td><td>'+r.following+' mm</td><td>'+r.radius.toFixed(3)+'</td><td>'+r.kFactor.toFixed(4)+'</td><td>'+esc(r.punch)+'</td><td>'+esc(r.die)+'</td><td>'+esc(r.backgaugeX)+' mm ('+(r.backgaugeSource==='por-pliegue'?'B':esc(r.backgaugeSource))+')</td><td>'+(r.backgaugeZ===null||r.backgaugeZ===undefined?'Sin definir':esc(r.backgaugeZ)+' mm · '+esc(r.backgaugeZReference||'sin referencia'))+'</td><td>'+(Array.isArray(r.backgaugeFingerIds)&&r.backgaugeFingerIds.length?esc(r.backgaugeFingerIds.join(', ')):'Sin asignar')+'</td><td>'+(r.flatCenter===null?'—':r.flatCenter.toFixed(2))+'</td><td>'+(r.issues.length?esc(r.issues.join(' · ')):'Sin alertas locales')+'</td></tr>').join('')+'</tbody></table></div>'+
   '<p class="ed-workplan-note">Desarrollo nominal: '+(plan.flat===null?'no calculable':plan.flat.toFixed(2)+' mm')+
   ' · Base cotas: '+(plan.dimensionBasis==='outer'?'exterior':plan.dimensionBasis==='inner'?'interior':'tangentes')+' · Fuerza aproximada: '+(plan.estimatedForceKN===null?'no calculable':plan.estimatedForceKN.toFixed(1)+' kN')+
   '. '+(plan.productionTime?.evaluated?'Tiempo estimado por pieza: '+(plan.productionTime.perPieceSeconds/60).toFixed(2)+' min · lote: '+(plan.productionTime.batchSeconds/60).toFixed(2)+' min. ':'Tiempo de producción: NO CONFIGURADO. ')+
   '<b>NO CNC / NO ACEPTACIÓN DE FABRICACIÓN.</b></p>'+
   '<fieldset class="ed-production-time"><legend>TIEMPOS DE PRODUCCIÓN · DATOS MEDIDOS EN TU TALLER</legend><div class="ed-production-time-grid">'+
   [['cycleSecondsPerBend','Ciclo máquina por pliegue (s)',0,3600],['handlingSecondsPerBend','Manipulación por pliegue (s)',0,3600],['toolChangeSeconds','Cambio de útiles (s)',0,7200],['toolChangesPerBatch','Cambios de útiles por lote',0,1000],['setupSecondsPerBatch','Preparación del lote (s)',0,86400],['quantity','Unidades del lote',1,1000000]].map(([key,label,min,max])=>'<label>'+label+'<input type="number" min="'+min+'" max="'+max+'" step="any" data-ed-production-time="'+key+'" value="'+(plan.productionTimeModel[key]??'')+'" placeholder="Sin medir"></label>').join('')+
   '</div><small>Sin los seis valores no se calcula el tiempo. Introduce promedios medidos; el resultado es una estimación de taller, no un tiempo CNC.</small></fieldset>'+
   '<button id="ed-export-workplan" type="button">↓ Exportar hoja de secuencia CSV</button>';
 }
 function field(v){let x=String(v??'');if(/^[\s]*[=+@-]/.test(x)&&typeof v==='string')x="'"+x;return '"'+x.replace(/"/g,'""')+'"';}
 function csv(plan){
  const body=[
   ['PLEGAR PRO PLUS','HOJA DE PLEGADO NOMINAL'],
   ['Pieza',plan.name],['Material',plan.material],['Espesor (mm)',plan.thickness],['Referencia cotas',plan.dimensionBasis],
   ['Ancho introducido (mm)',plan.width],['Punzón nominal',plan.setup.punch],['Matriz nominal',plan.setup.die],
   ['Desarrollo nominal (mm)',plan.flat===null?'NO CALCULABLE':plan.flat],
   ['Fuerza aproximada (kN)',plan.estimatedForceKN===null?'NO CALCULABLE':plan.estimatedForceKN],
   ['Estado tiempo producción',plan.productionTime.status],['Tiempo por pieza (s)',plan.productionTime.perPieceSeconds??'NO CONFIGURADO'],['Tiempo lote (s)',plan.productionTime.batchSeconds??'NO CONFIGURADO'],
   ['AVISO',plan.warning],
   ['Paso','Pliegue','Giro (°)','Interior (°)','Tramo anterior (mm)','Tramo posterior (mm)','Ri efectivo (mm)','K efectivo','Apertura V (mm)','Punzón','Matriz','Tope X (mm)','Origen X','Tope Z nominal (mm)','Referencia/origen Z','Dedos asignados (IDs nominales)','Centro en desarrollo (mm)','Incidencias'],
   ...plan.rows.map(r=>[r.step,r.bend,r.angle,r.inside,r.preceding,r.following,r.radius,r.kFactor,r.opening,r.punch,r.die,r.backgaugeX,r.backgaugeSource,r.backgaugeZ??'SIN DEFINIR',r.backgaugeZReference??'SIN REFERENCIA',Array.isArray(r.backgaugeFingerIds)&&r.backgaugeFingerIds.length?r.backgaugeFingerIds.join(', '):'SIN ASIGNAR',r.flatCenter===null?'NO CALCULABLE':r.flatCenter,r.issues.join(' · ')])
  ];
  return '\uFEFF'+body.map(line=>line.map(field).join(';')).join('\r\n')+'\r\n';
 }
 return {build,html,csv,estimateProductionTime};
});
