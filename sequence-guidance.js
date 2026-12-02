/* Ayuda contextual de secuencia: orienta la revisión del operario; no valida fabricación. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PlegarSequenceGuidance=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const GUIDANCE=Object.freeze({
  TOOL_ANGLE:{level:'REVISAR ÚTIL',title:'Ángulo de herramienta',action:'Comparar el ángulo interior requerido con los ángulos nominales de punzón y matriz; comprobar también radio, apertura V y ficha exacta del útil.'},
  SHORT_FLANGE:{level:'REVISAR APOYO',title:'Ala corta',action:'Comprobar físicamente el apoyo de la pieza sobre los dedos, la posición de contacto y el riesgo de basculación. La regla 0,7×V es un aviso orientativo, no un límite universal.'},
  TABLE:{level:'POSIBLE INTERFERENCIA',title:'Mesa',action:'Verificar con cotas y CAD de la máquina la trayectoria completa de la pieza frente a mesa y apoyos.'},
  RAM:{level:'POSIBLE INTERFERENCIA',title:'Trancha',action:'Comprobar envolvente real de la trancha, portaherramientas, amarres y pieza durante todo el ciclo.'},
  PRIOR_FLANGE:{level:'POSIBLE INTERFERENCIA',title:'Pliegue anterior',action:'Revisar el ala ya formada respecto al punzón, matriz y útil montado en la posición real de trabajo.'},
  GAUGE:{level:'REVISAR TOPE',title:'Tope trasero',action:'Comprobar contacto de apoyo, dedo utilizado, posición X y posible choque del ala. No se ordena retracción automática.'},
  SECTION_PROXIMITY:{level:'CRUCE PROYECTADO',title:'Sección 2D',action:'Inspeccionar la zona marcada en la vista y contrastarla con geometría CAD 3D; una proyección no demuestra contacto ni holgura real.'}
 });
 const OPERATIONS=Object.freeze({
  retirada:'Retirada de la pieza de la zona de plegado',
  agarre:'Agarre y cambio de sujeción',
  trayectoria:'Trayectoria libre de manipulación',
  volteo:'Volteo físico de la chapa',
  recolocacion:'Recolocación y orientación',
  apoyo:'Apoyo y posicionamiento sobre topes'
 });
 function forRow(row){
  if(!row||typeof row!=='object')throw Error('Fila de secuencia inválida.');
  const result=[];
  const codes=Array.isArray(row.riskCodes)?row.riskCodes:[];
  for(const code of [...new Set(codes)]){
   const item=GUIDANCE[code];
   if(item)result.push({...item,code});
   else result.push({level:'REVISAR',title:'Alerta '+String(code).slice(0,60),action:'Consultar el diagnóstico técnico del paso antes de continuar.',code});
  }
  for(const name of Array.isArray(row.transferAssessment?.operations)?row.transferAssessment.operations:[]){
   const key=name?.id||name?.operation||name?.name;
   const pending=name?.evaluated===false;
   if(pending)result.push({level:'PENDIENTE FÍSICO',title:OPERATIONS[key]||'Maniobra física sin evaluar',action:'Definir y comprobar esta operación con la pieza, útiles, topes y máquina reales antes de aceptar la secuencia.',code:'TRANSFER_'+String(key||'UNKNOWN')});
  }
  if(!result.length)result.push({level:'SIN ALERTA NOMINAL',title:'No se han detectado disparadores en este cribado',action:'Esto no acredita ausencia de colisión: faltan la validación física, el CAD completo y la comprobación de la manipulación.'});
  return result;
 }

 function forBackgaugeAssessment(assessment){
  if(!assessment||typeof assessment!=='object')throw Error('Diagnóstico de tope inválido.');
  const result=[];
  const layout=assessment.individualFingerLayout||{};
  const retract=assessment.retractionAssessment||{};
  if(Array.isArray(layout.assignedFingerIds)&&layout.assignedFingerIds.length){
   result.push({level:'ASIGNACIÓN NOMINAL',title:'Dedos seleccionados: '+layout.assignedFingerIds.join(', '),action:'La selección está asociada a este pliegue B, pero no demuestra contacto, apoyo estable, capacidad de carga ni ausencia de colisión. Verificar la huella real de cada dedo.'});
  }
  const integrity=layout.assignmentIntegrity;
  if(integrity?.complete===false&&integrity.configured){
   const details=[
    ...(integrity.unknownFingerIds||[]).map(id=>'no encontrado: '+id),
    ...(integrity.duplicateFingerIds||[]).map(id=>'duplicado: '+id),
    ...(integrity.invalidFingerIds||[]).map(id=>'inválido: '+String(id||'(vacío)'))
   ];
   result.push({level:'ASIGNACIÓN INCONSISTENTE',title:details.length?'Revisar IDs de dedos · '+details.join(', '):'Asignación sin geometría contrastable',action:integrity.reason||'Corregir la asignación o registrar la geometría del dedo antes de continuar.'});
  }
  if(!layout.configured){
   result.push({level:'DATOS PENDIENTES',title:'Dedos individuales sin configurar',action:'Medir y registrar cada dedo: identificador, centro Z, anchura Z, fondo X, centro X cuando proceda y recorrido máximo disponible. No se asigna un número ni una posición supuesta.'});
  }else{
   for(const finger of layout.measurementReadiness||[]){
    if(finger.missing?.length)result.push({level:'MEDICIÓN INCOMPLETA',title:'Dedo '+String(finger.id||'?')+' · faltan cotas',action:'Completar: '+finger.missing.join(', ')+'. Mantener ese dedo fuera de cualquier conclusión de apoyo o retracción.'});
   }
   if(!layout.zEvaluated)result.push({level:'APOYO Z SIN EVALUAR',title:'Posición axial registrada, contacto pendiente',action:layout.reason||'Cruzar la anchura real de la pieza y la huella de apoyo con la geometría 3D del dedo. Las cotas del dedo por sí solas no demuestran apoyo.'});
   const axial=layout.axialOverlapAssessment;
   if(axial?.evaluated){
    result.push({level:'SOLAPAMIENTO AXIAL NOMINAL',title:'Intervalos Z coincidentes: '+((axial.overlapFingerIds||[]).length?(axial.overlapFingerIds||[]).join(', '):'ninguno'),action:axial.reason});
    if((axial.noOverlapFingerIds||[]).length)result.push({level:'SIN SOLAPAMIENTO AXIAL',title:'Dedos sin coincidencia Z: '+axial.noOverlapFingerIds.join(', '),action:'La geometría axial declarada no coincide con la banda de chapa para esos dedos. Revisar origen, anchura y asignación.'});
   }else if(axial?.reason)result.push({level:'SOLAPAMIENTO AXIAL PENDIENTE',title:'No se puede comprobar la coincidencia Z',action:axial.reason});
  }
  const footprint=assessment.supportFootprint;
  if(footprint&&footprint.evaluated===false)result.push({level:'HUELLA SIN EVALUAR',title:'Superficie real de apoyo',action:footprint.reason||'El perfil X/Y no acredita el apoyo sobre la superficie real del dedo.'});
  if(retract.evaluated===false)result.push({level:'RETRACCIÓN NO CALCULADA',title:'Necesidad y recorrido de retracción',action:retract.reason||'No se puede decidir si hace falta retracción ni cuánto recorrido sin trayectoria física y geometría verificada.'});
  if(assessment.z?.evaluated===false)result.push({level:'EJE Z SIN EVALUAR',title:'Posición axial del tope',action:assessment.z.reason||'La posición Z y la anchura de apoyo no están comprobadas.'});
  if(!result.length)result.push({level:'REVISIÓN PENDIENTE',title:'No hay una conclusión física disponible',action:'Comprobar el resultado con medidas de máquina, útiles y proceso reales antes de aceptar la secuencia.'});
  return result;
 }
 return Object.freeze({forRow,forBackgaugeAssessment});
});
