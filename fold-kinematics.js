/* Plegar Pro Plus v0.90 — shared 2D/3D illustrative kinematics.
 * Preparation of backgauge X between nominal bends, approach, forming and retract.
 * NOT an actual axis trajectory, sheet turnover or verified collision sequence.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PlegarFoldKinematics=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const G=typeof require==='function'?require('./forming2d.js'):window.PlegarFormingGeometry;
 const I=typeof require==='function'?require('./interference2d.js'):window.PlegarInterference2D;
 const Pose=typeof require==='function'?require('./sequence-pose.js'):window.PlegarSequencePose;
 const GaugeReference=typeof require==='function'?require('./backgauge-reference.js'):window.PlegarBackgaugeReference;
 const clamp=n=>Math.max(0,Math.min(1,n));
 // Smootherstep quintic: posición, velocidad y aceleración continuas en ambos extremos.
 // Es una ley de interpolación visual normalizada, no un perfil servo calibrado.
 const smooth=n=>{const x=clamp(n);return x*x*x*(x*(x*6-15)+10);};
 const smoothDerivative=n=>{const x=clamp(n);return 30*x*x*(x-1)*(x-1);};
 const PREP_END=.12,APPROACH=.22,FORM_START=.28,FORM_END=.78;
 const rounded=n=>Math.round(n*1000000)/1000000;
 function frame(profile,step,t=0){
  if(!Number.isFinite(t)||t<0||t>1)throw new Error('Posición del ciclo fuera del rango 0–1.');
  const initial=G.scene(profile,step,0),gap=Math.max(18,Math.min(60,initial.dieOpening*1.8));
  const xTarget=initial.stop.x,prevBend=step>0?profile.sequence[step-1]:null;
  // El cambio X se asocia al B precedente, no a su posición en el programa.
  // La configuración ha sido validada previamente por G.scene.
  const xPrevious=prevBend===null?xTarget:
   (G.scene(profile,step-1,0).stop.x);
  const hasTravel=step>0&&Math.abs(xTarget-xPrevious)>1e-9;
  const moving=hasTravel&&t<PREP_END;
  const ratio=hasTravel?smooth(t/PREP_END):1;
  const x=rounded(xPrevious+(xTarget-xPrevious)*ratio);
  let phase,formingProgress,lift;
  if(moving){
   // El punzón permanece levantado mientras X se desplaza en el dibujo;
   // no se reproduce el amarre, la retirada de chapa ni la lógica CNC.
   phase='reposicionamiento X';formingProgress=0;lift=gap;
  }else if(t<APPROACH){
   phase='aproximación';formingProgress=0;
   const from=hasTravel?PREP_END:0;
   lift=gap*(1-smooth((t-from)/(APPROACH-from)));
  }else if(t<FORM_START){
   // Mantener el contacto nominal del punzón antes de iniciar la deformación.
   // Fase HOLD visual: sin descenso adicional ni movimiento de chapa.
   phase='sujeción';formingProgress=0;lift=0;
  }else if(t<FORM_END){
   phase='plegado';formingProgress=smooth((t-FORM_START)/(FORM_END-FORM_START));lift=0;
  }else{
   phase='retirada';formingProgress=1;
   lift=gap*smooth((t-FORM_END)/(1-FORM_END));
  }
  const xVelocity=hasTravel&&t<PREP_END?
   (xTarget-xPrevious)*smoothDerivative(t/PREP_END)/PREP_END:0;
  let punchLiftVelocity=0,formingVelocity=0;
  if(!moving&&t>= (hasTravel?PREP_END:0)&&t<APPROACH){
   const from=hasTravel?PREP_END:0;
   punchLiftVelocity=-gap*smoothDerivative((t-from)/(APPROACH-from))/(APPROACH-from);
  }else if(t>=FORM_END){
   punchLiftVelocity=gap*smoothDerivative((t-FORM_END)/(1-FORM_END))/(1-FORM_END);
  }
  if(t>=FORM_START&&t<FORM_END)
   formingVelocity=smoothDerivative((t-FORM_START)/(FORM_END-FORM_START))/(FORM_END-FORM_START);
  const motionMetrics={xMmPerCycle:xVelocity,punchLiftMmPerCycle:punchLiftVelocity,
   formingProgressPerCycle:formingVelocity,units:'mm or normalized progress per full illustrative cycle',
   calibratedToMachine:false};
  const scene=G.scene(profile,step,formingProgress);
  scene.stop={...scene.stop,supportReference:GaugeReference.resolve(profile,scene.bend)};
  // Reconstruir la pieza entera con todas las curvas ejecutadas. El antiguo
  // ensamblaje local omitía pliegues no contiguos al B activo (p. ej. Omega 1-2-4-3).
  scene.assembly=Pose.assemble(profile,step,formingProgress,scene);
  scene.interferences=I.inspect(scene);
  // El tope móvil se comparte con herramientas 2D, malla 3D y cribado.
  // No desplazar la chapa para hacer coincidir artificialmente ambos bordes.
  // Durante el traslado de X no se puede dejar la chapa del B siguiente
  // visualmente atravesada por el tope. Representar la preparación CON LA
  // PIEZA FUERA DEL ÁREA DE PLEGADO, sin inventar trayectoria de retirada.
  // La inspección geométrica sigue referida a la hipótesis de chapa colocada.
  scene.sheetPresented=!moving;
  scene.sheetPresentation=moving?'retirada-nominal':'montada-nominal';
  scene.sheetPositionValidated=false;
  scene.stop={...scene.stop,x,previousX:xPrevious,targetX:xTarget,
   travelRatio:hasTravel?ratio:1,travelling:moving,axisValidated:false};
  scene.interferences=I.inspect(scene);
  const punchTipY=scene.punchTipY-lift;
  scene.punchTipY=punchTipY;
  scene.toolProfiles={...scene.toolProfiles,punch:{...scene.toolProfiles.punch,
   outline:scene.toolProfiles.punch.outline.map(p=>({x:p.x,y:p.y-lift}))}};
  scene.punchContact={gapMm:rounded(Math.max(0,scene.center.y-scene.thickness/2-punchTipY)),
   state:lift>0.05?'separado':'contacto geométrico nominal',verified:false};
  const turnoverRequired=scene.turn<0;
  const nominalTriggerDetected=hasTravel||turnoverRequired;
  const physicalAxis=turnoverRequired?'Requiere volteo o recolocación de chapa no calculada':'Orientación de chapa nominal ilustrativa';
  // Desglosar la maniobra en operaciones físicas independientes. El estado
  // nominal sólo detecta disparadores; ninguna operación manual se da por hecha.
  const trigger=nominalTriggerDetected?true:null;
  const transferOperations=[
   {id:'retirada',label:'Retirada de chapa',required:trigger,evaluated:false,status:trigger===true?'REQUERIDA_NOMINAL_NO_SIMULADA':'NO_DETERMINADA',reason:'No se calcula cómo se libera la chapa de los útiles.'},
   {id:'agarre',label:'Agarre y sujeción',required:null,evaluated:false,status:'NO_EVALUADA',reason:'No hay modelo de manos, pinza ni puntos de agarre.'},
   {id:'trayectoria',label:'Trayectoria libre',required:null,evaluated:false,status:'NO_EVALUADA',reason:'No se calcula un recorrido 3D ni sus holguras.'},
   {id:'volteo',label:'Volteo de chapa',required:turnoverRequired?true:null,evaluated:false,status:turnoverRequired?'REQUERIDO_NOMINAL_NO_SIMULADO':'NO_DETERMINADO',reason:turnoverRequired?'El signo del pliegue activa un posible volteo; el giro físico no está simulado.':'No se deduce que no haga falta girar la pieza.'},
   {id:'recolocacion',label:'Recolocación y orientación',required:trigger,evaluated:false,status:trigger===true?'REQUERIDA_NOMINAL_NO_SIMULADA':'NO_DETERMINADA',reason:'La nueva pose, orientación y datum de apoyo no están verificados.'},
   {id:'apoyo',label:'Apoyo y posicionamiento',required:null,evaluated:false,status:'NO_EVALUADO',reason:'No se comprueban puntos reales de apoyo ni estabilidad de la pieza.'}
  ];
  const sheetTransferAssessment={
   evaluated:false,required:nominalTriggerDetected?true:null,nominalTriggerDetected,operations:transferOperations,
   phase:moving?'retirada nominal antes del cambio X':turnoverRequired?'volteo/recolocación pendiente':'transferencia física no evaluada',
   xRepositionRequired:hasTravel,turnoverRequired,
   sheetRemovedNominally:moving,sheetPresentedNominally:!moving,
   physicalPathSimulated:false,orientationVerified:false,placementVerified:false,
   reason:turnoverRequired?
    'El pliegue tiene signo negativo y requiere voltear o recolocar la chapa. Se muestra la orientación nominal del pliegue, pero no se calcula el agarre, la trayectoria, la nueva pose ni las colisiones durante el volteo.':
    hasTravel?
    'La chapa se oculta durante el cambio X y reaparece nominalmente al finalizar. No se calcula extracción, agarre, trayectoria ni apoyo posterior; la recolocación no está verificada.':
    'No se ha solicitado cambio X ni volteo por el signo del pliegue. La pose de chapa continúa siendo nominal, no una colocación física validada.'
  };
  scene.sheetTransferAssessment=sheetTransferAssessment;
  const backgaugeMotion={fromX:xPrevious,toX:xTarget,x,progress:hasTravel?ratio:1,
   active:moving,required:hasTravel,axisValidated:false,completed:!moving,
   sheetPresented:!moving,physicalSheetTransferSimulated:false,
   note:moving?
    'Preparación: se representa la chapa retirada antes de mover X. NO se reproduce la extracción, agarre, volteo ni colocación posterior; el cribado con la chapa colocada no es aplicable al movimiento de X.':
    'Desplazamiento X ilustrativo finalizado, sin aceleración/velocidad real ni contacto calibrado.'};
  return {cycle:t,phase,formingProgress,angle:scene.currentAngle,
   punchY:punchTipY,dieY:0,punchLift:lift,approachGap:gap,
   partMoved:formingProgress>0,partFormed:formingProgress>=1,
   scene,backgaugeMotion,sheetTransferAssessment,motionMetrics,notice:physicalAxis,
   warning:'CINEMÁTICA ILUSTRATIVA: la chapa se oculta de la zona de máquina durante el traslado X, sin simular agarre ni recorrido físico de retirada. El movimiento real de retirada, volteo y recolocación entre golpes aún no está modelado. Sin servo real, fuerzas, recorrido verificado, seguridad CNC ni colisiones certificadas.'};
 }
 return {frame,easing:smooth,phases:{backgaugeEnd:PREP_END,approachEnd:APPROACH,formingEnd:FORM_END},motionModel:{name:'smootherstep-quintic',calibratedToMachine:false,velocityUnits:'normalized',accelerationUnits:'normalized'}};
});

