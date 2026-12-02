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
  trayectoriaLibre:'Trayectoria libre de manipulación',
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
 return Object.freeze({forRow});
});
