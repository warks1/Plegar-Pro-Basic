/* Plegar Pro Plus v0.3: estimador geométrico de desarrollo (NO datos de máquina).
   Hipótesis: longitudes entre vértices teóricos agudos, sin zona curva; doblado
   uniforme y espesor constante. BA = θrad·(Ri + K·e), OSSB=(Ri+e)·tan(θ/2),
   BD=2·OSSB−BA. No incluye springback, elasticidad, tolerancias o colisiones. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PlegarBendCalc=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const LIB=typeof module==='object'&&module.exports?require('./tool-library.js'):window.PlegarToolLibrary;
 if(!LIB)throw new Error('Biblioteca de herramientas no cargada.');
 const {PUNCHES,DIES}=LIB;
 const DEFAULT_SETUP=Object.freeze({radius:2,kFactor:0.33,punch:'amada-p-11.101',die:'v16-88',backgaugeX:120,backgaugePositionMode:'wing',dimensionBasis:'outer',dieHeight:null,tableLeft:null,tableRight:null,ramWidth:null,ramBottomOffset:null});
 const LEGACY_PUNCHES=Object.freeze({'p88-r1':'amada-p-11.101','p88-r2':'amada-p-11.101','p30-r1':'amada-p-11.158','p30-r2':'amada-p-11.158','p30-r1-h100':'amada-p-11.528','p30-r1-h120':'amada-p-11.810','p30-r1-h150':'amada-p-11.780','p88-r2-h100':'amada-p-11.230'});
 function lookup(list,id){return list.find(item=>item.id===id);}
 function validateSetup(source){
  const s={...DEFAULT_SETUP,...source};
  // Migración de proyectos antiguos: el selector nuevo solo ofrece referencias
  // de punzón documentadas en el catálogo MECOS.
  if(LEGACY_PUNCHES[s.punch])s.punch=LEGACY_PUNCHES[s.punch];
  const radius=Number(s.radius),kFactor=Number(s.kFactor);
  if(!Number.isFinite(radius)||radius<0.1||radius>500)throw new Error('Radio interior estimado entre 0,1 y 500 mm.');
  if(!Number.isFinite(kFactor)||kFactor<0.2||kFactor>0.6)throw new Error('Factor K entre 0,2 y 0,6.');
  if(!lookup(PUNCHES,s.punch))throw new Error('Punzón no reconocido.');
  if(!lookup(DIES,s.die))throw new Error('Matriz no reconocida.');
  const dimensionBasis=s.dimensionBasis||'outer';
  if(!['outer','inner','tangent'].includes(dimensionBasis))throw new Error('Referencia de cotas desconocida. Selecciona exterior, interior o tramo recto hasta tangencia.');
  const dieHeight=s.dieHeight==null||s.dieHeight===''?null:Number(s.dieHeight);
  if(dieHeight!==null&&(!Number.isFinite(dieHeight)||dieHeight<5||dieHeight>400))throw new Error('Altura de matriz H entre 5 y 400 mm, o desconocida.');
  // Coordenadas de los envolventes de máquina en vista de perfil, nunca supuestas.
  const optional=(key,min,max)=>{
   const value=s[key]==null||s[key]===''?null:Number(s[key]);
   if(value!==null&&(!Number.isFinite(value)||value<min||value>max))throw new Error(key+' debe estar entre '+min+' y '+max+' mm, o quedar sin definir.');
   return value;
  };
  const tableLeft=optional('tableLeft',20,2000),tableRight=optional('tableRight',20,2000);
  const ramWidth=optional('ramWidth',20,2000),ramBottomOffset=optional('ramBottomOffset',10,500);
  const backgaugeX=Number(s.backgaugeX);
  if(!Number.isFinite(backgaugeX)||backgaugeX<1||backgaugeX>10000)throw new Error('Posición nominal del tope X entre 1 y 10000 mm.');
  const backgaugePositionMode=source?.backgaugePositionMode||
   (source&&Object.prototype.hasOwnProperty.call(source,'backgaugeX')?'manual':'wing');
  if(!['wing','manual'].includes(backgaugePositionMode))throw Error('Modo de posicionamiento X del tope desconocido.');
  // X por identificador B; null hereda el X general. Nunca por orden de ejecución.
  let backgaugeByBend;
  if(s.backgaugeByBend!=null){
   if(!Array.isArray(s.backgaugeByBend)||s.backgaugeByBend.length>23)
    throw Error('Tabla de posiciones del tope X inválida (máximo 23).');
   backgaugeByBend=s.backgaugeByBend.map((x,i)=>{
    if(x==null||x==='')return null;
    if(typeof x!=='number'||!Number.isFinite(x)||x<1||x>10000)
     throw Error('Tope X B'+(i+1)+' entre 1 y 10000 mm o vacío.');
    return x;
   });
  }
  // Lado/segmento/distancia de apoyo por pliegue B. Son independientes
  // del tipo de dedo Stop/Support y conservan la selección manual.
  let backgaugeSideByBend,backgaugeSegmentByBend,backgaugePointByBend;
  if(s.backgaugeSideByBend!=null){
   if(!Array.isArray(s.backgaugeSideByBend)||s.backgaugeSideByBend.length>23)
    throw Error('Tabla del lado de apoyo por pliegue inválida (máximo 23).');
   backgaugeSideByBend=s.backgaugeSideByBend.map((side,i)=>{
    if(side==null||side==='')return null;
    if(!['auto','before','after'].includes(side))
     throw Error('Lado de apoyo B'+(i+1)+' debe ser auto, before o after.');
    return side;
   });
  }
  if(s.backgaugeSegmentByBend!=null){
   if(!Array.isArray(s.backgaugeSegmentByBend)||s.backgaugeSegmentByBend.length>23)
    throw Error('Tabla de segmentos de apoyo inválida (máximo 23).');
   backgaugeSegmentByBend=s.backgaugeSegmentByBend.map((segment,i)=>{
    if(segment==null||segment==='')return null;
    if(!Number.isInteger(segment)||segment<1||segment>24)
     throw Error('Segmento de apoyo B'+(i+1)+' debe ser un entero entre 1 y 24.');
    return segment;
   });
  }
  if(s.backgaugePointByBend!=null){
   if(!Array.isArray(s.backgaugePointByBend)||s.backgaugePointByBend.length>23)
    throw Error('Tabla de distancias de apoyo inválida (máximo 23).');
   backgaugePointByBend=s.backgaugePointByBend.map((point,i)=>{
    if(point==null||point==='')return null;
    if(typeof point!=='number'||!Number.isFinite(point)||point<0||point>10000)
     throw Error('Distancia de apoyo B'+(i+1)+' entre 0 y 10000 mm o vacía.');
    return point;
   });
  }
  const machineId=s.machineId==null?'generic':s.machineId;
  if(!['generic','trumpf-v85'].includes(machineId))throw Error('Máquina desconocida.');
  const backgaugeMode=s.backgaugeMode||'stop';
  if(!['stop','support'].includes(backgaugeMode))throw Error('Modo de tope desconocido.');
  // Coordenada axial Z nominal por identidad de pliegue B; no es movimiento CNC.
  let backgaugeZByBend;
  if(s.backgaugeZByBend!=null){
   if(!Array.isArray(s.backgaugeZByBend)||s.backgaugeZByBend.length>23)
    throw Error('Tabla de posiciones axiales Z del tope inválida (máximo 23).');
   backgaugeZByBend=s.backgaugeZByBend.map((z,i)=>{
    if(z==null||z==='')return null;
    if(typeof z!=='number'||!Number.isFinite(z)||z< -10000||z>10000)
     throw Error('Tope Z B'+(i+1)+' entre −10000 y 10000 mm o vacío.');
    return z;
   });
  }
  const backgaugeZReference=s.backgaugeZReference==null?null:String(s.backgaugeZReference).trim()||null;
  if(backgaugeZReference&&backgaugeZReference.length>120)throw Error('La referencia de Z no puede superar 120 caracteres.');
  if(backgaugeZByBend?.some(z=>z!==null)&&!backgaugeZReference)
   throw Error('Indica el origen o referencia de las coordenadas Z introducidas.');
  // Tipo de dedo por identidad de pliegue B, NO por paso de la secuencia.
  // null significa heredar el tipo general (Stop o Support).
  let backgaugeModeByBend;
  if(s.backgaugeModeByBend!=null){
   if(!Array.isArray(s.backgaugeModeByBend)||s.backgaugeModeByBend.length>23)
    throw Error('Tabla del tipo de tope por pliegue inválida (máximo 23).');
   backgaugeModeByBend=s.backgaugeModeByBend.map((mode,i)=>{
    if(mode===null||mode==='')return null;
    if(mode!=='stop'&&mode!=='support')throw Error('Tipo de tope B'+(i+1)+' desconocido.');
    return mode;
   });
  }
  // Asignación de uno o varios dedos reales a cada pliegue B.
  // La identidad se conserva al reordenar la secuencia; no demuestra apoyo físico.
  let backgaugeFingerIdsByBend;
  if(s.backgaugeFingerIdsByBend!=null){
   if(!Array.isArray(s.backgaugeFingerIdsByBend)||s.backgaugeFingerIdsByBend.length>23)
    throw Error('Tabla de asignación de dedos por pliegue inválida (máximo 23).');
   backgaugeFingerIdsByBend=s.backgaugeFingerIdsByBend.map((ids,i)=>{
    if(ids==null)return null;
    if(!Array.isArray(ids)||ids.length>16)throw Error('Asignación de dedos B'+(i+1)+' debe ser una lista de hasta 16 IDs.');
    const clean=ids.map(id=>typeof id==='string'?id.trim():'');
    if(clean.some(id=>!id||id.length>24)||new Set(clean).size!==clean.length)
     throw Error('Asignación de dedos B'+(i+1)+' contiene IDs vacíos, duplicados o demasiado largos.');
    return clean;
   });
  }
  // Geometría individual de dedos traseros: SOLO cotas introducidas por el operario.
  // No se deriva de la sección X/Y ni se inventa una distribución Z.
  let backgaugeFingers;
  if(s.backgaugeFingers!=null){
   if(!Array.isArray(s.backgaugeFingers)||s.backgaugeFingers.length<1||s.backgaugeFingers.length>16)
    throw Error('Configura entre 1 y 16 dedos individuales, o deja la geometría sin definir.');
   const ids=new Set();
   backgaugeFingers=s.backgaugeFingers.map((finger,i)=>{
    if(!finger||typeof finger!=='object'||Array.isArray(finger))throw Error('Geometría del dedo '+(i+1)+' incorrecta.');
    const id=typeof finger.id==='string'?finger.id.trim():'';
    if(!id||id.length>24||ids.has(id))throw Error('Identificador del dedo '+(i+1)+' vacío, duplicado o demasiado largo.');
    ids.add(id);
    const measure=(key,min,max,required=true)=>{
     const raw=finger[key],value=raw==null||raw===''?null:Number(raw);
     if(value===null&&!required)return null;
     if(value===null||!Number.isFinite(value)||value<min||value>max)
      throw Error('Dedo '+id+': '+key+' debe estar entre '+min+' y '+max+' mm.');
     return value;
    };
    const xCenterMm=measure('xCenterMm',-10000,10000,false);
    return {id,zMm:measure('zMm',-10000,10000),widthZmm:measure('widthZmm',1,500),
     depthXmm:measure('depthXmm',1,500),retractTravelMm:measure('retractTravelMm',0,500,false),
     ...(xCenterMm===null?{}:{xCenterMm})};
   });
  }
  if(backgaugeFingerIdsByBend){
   if(!backgaugeFingers)throw Error('Configura primero la geometría individual de los dedos antes de asignarlos a un pliegue.');
   const known=new Set(backgaugeFingers.map(f=>f.id));
   backgaugeFingerIdsByBend.forEach((ids,i)=>{
    for(const id of ids||[])if(!known.has(id))throw Error('B'+(i+1)+': el dedo '+id+' no existe en la geometría configurada.');
   });
  }
  if(s.fingerLayoutSource!=null&&typeof s.fingerLayoutSource!=='string')throw Error('El origen de las medidas de los dedos debe ser texto.');
  const fingerLayoutSource=s.fingerLayoutSource==null?null:s.fingerLayoutSource.trim()||null;
  if(fingerLayoutSource&&fingerLayoutSource.length>120)throw Error('El origen de las medidas no puede superar 120 caracteres.');
  if(backgaugeFingers&&!fingerLayoutSource)
   throw Error('Indica el origen de las medidas de los dedos (por ejemplo, medición manual).');
  const sheetZOriginMm=s.sheetZOriginMm==null||s.sheetZOriginMm===''?null:Number(s.sheetZOriginMm);
  if(sheetZOriginMm!==null&&(!Number.isFinite(sheetZOriginMm)||sheetZOriginMm< -10000||sheetZOriginMm>10000))
   throw Error('El origen Z de la chapa debe estar entre −10000 y 10000 mm, o quedar sin definir.');
  if(backgaugeFingers&&machineId!=='trumpf-v85')
   throw Error('La geometría individual de dedos todavía solo está modelada para la TRUMPF V85.');
  if(backgaugeFingers&&sheetZOriginMm===null)
   throw Error('Indica la posición Z del borde de chapa respecto al origen de la máquina.');
  if(!backgaugeFingers&&sheetZOriginMm!==null)
   throw Error('El origen Z de chapa requiere una geometría individual de dedos configurada.');
  let sheetAxialRangeZmm;
  if(s.sheetAxialRangeZmm!=null){
   const range=s.sheetAxialRangeZmm;
   if(!range||typeof range!=='object'||Array.isArray(range))throw Error('La banda axial Z de la chapa debe ser un objeto con minMm, maxMm y sheetZOriginMm.');
   const minMm=Number(range.minMm),maxMm=Number(range.maxMm),rangeOrigin=Number(range.sheetZOriginMm);
   if(!Number.isFinite(minMm)||!Number.isFinite(maxMm)||minMm< -10000||maxMm>10000||maxMm<=minMm)
    throw Error('La banda axial Z de chapa requiere minMm y maxMm válidos, con maxMm mayor que minMm.');
   if(!Number.isFinite(rangeOrigin))
    throw Error('El origen Z de la banda axial debe ser un número válido.');
   if(!backgaugeFingers)
    throw Error('La banda axial de chapa requiere geometría individual de dedos configurada.');
   if(sheetZOriginMm===null||rangeOrigin!==sheetZOriginMm)
    throw Error('El origen Z de la banda axial debe coincidir con el origen Z registrado para los dedos.');
   sheetAxialRangeZmm={minMm,maxMm,sheetZOriginMm:rangeOrigin};
  }

  return {machineId,backgaugeMode,backgaugePositionMode,radius,kFactor,punch:s.punch,die:s.die,backgaugeX,dimensionBasis,dieHeight,tableLeft,tableRight,ramWidth,ramBottomOffset,
   ...(backgaugeByBend?{backgaugeByBend}:{}),...(backgaugeSideByBend?{backgaugeSideByBend}:{}),...(backgaugeSegmentByBend?{backgaugeSegmentByBend}:{}),...(backgaugePointByBend?{backgaugePointByBend}:{}),...(backgaugeZByBend?{backgaugeZByBend}:{}),...(backgaugeZReference?{backgaugeZReference}:{}),...(backgaugeModeByBend?{backgaugeModeByBend}:{}),...(backgaugeFingerIdsByBend?{backgaugeFingerIdsByBend}:{}),...(backgaugeFingers?{backgaugeFingers,fingerLayoutSource,sheetZOriginMm}:{}),...(sheetAxialRangeZmm?{sheetAxialRangeZmm}:{})};
 }

 // Valores orientativos de K para plegado a 90° en acero: tabla tipo DIN 6935
 // simplificada, según radio interior/espesor. Nunca sustituye calibración física.
 function suggestK(radius,thickness){
  const t=Number(thickness),r=Number(radius);
  if(!Number.isFinite(t)||!Number.isFinite(r)||!(t>0)||!(r>=0))
   throw new Error('Radio y espesor positivos y finitos requeridos.');
  const ratio=r/t;
  const k=ratio<=.65?.33:ratio<=1?.35:ratio<=1.5?.38:ratio<=2.4?.42:ratio<=3.8?.445:.5;
  return {ratio,kFactor:k,basis:'tabla orientativa tipo DIN 6935 · acero · 90°'};
 }
 // El plegado al aire de acero dulce suele aproximarse mediante Ri ≈ 0,16·V.
 function airBendRadius(vOpening){
  const v=Number(vOpening);
  if(!Number.isFinite(v)||!(v>0))throw new Error('Apertura V positiva y finita requerida.');
  return {radius:.16*v,ratioToV:.16,basis:'estimación ≈ 0,16·V para plegado al aire en acero dulce'};
 }
 function backgaugeTarget(profile,bendId,setupInput=profile?.setup){
  const setup=validateSetup(setupInput);
  if(!Number.isInteger(bendId)||bendId<1||bendId>=profile.segments.length)throw Error('Pliegue fuera de rango para posicionar el tope.');
  const override=setup.backgaugeByBend?.[bendId-1];
  const x=override!=null?override:setup.backgaugePositionMode==='wing'?profile.segments[bendId]:setup.backgaugeX;
  const z=setup.backgaugeZByBend?.[bendId-1]??null;
  return {x,z,zReference:z===null?null:setup.backgaugeZReference,
   fingerIds:setup.backgaugeFingerIdsByBend?.[bendId-1]??null,
   source:override!=null?'por-pliegue':setup.backgaugePositionMode==='wing'?'ala contigua':'general',
   zSource:z===null?'no definido':'por-pliegue'};
 }
 function estimate(profile,setupInput){
  const setup=validateSetup(setupInput);
  if(!profile||!Array.isArray(profile.segments)||!Array.isArray(profile.angles)||profile.angles.length!==profile.segments.length-1||!profile.segments.every(v=>Number.isFinite(v)&&v>0)||!profile.angles.every(a=>Number.isFinite(a)&&Math.abs(a)<180)||!Number.isFinite(profile.thickness)||profile.thickness<=0){throw new Error('Perfil nominal no válido para cálculo.');}
  const die=lookup(DIES,setup.die),punch=lookup(PUNCHES,setup.punch);
  const e=profile.thickness,R=setup.radius,K=setup.kFactor,basis=setup.dimensionBasis;
  const overrides=profile.bendOverrides;
  if(overrides!==undefined){
   if(!Array.isArray(overrides)||overrides.length!==profile.angles.length)
    throw new Error('La tabla de Ri/K individuales no coincide con los pliegues.');
   overrides.forEach((v,i)=>{
    if(v===null)return;
    if(!v||typeof v!=='object'||Array.isArray(v))throw new Error('Parámetros del pliegue B'+(i+1)+' incorrectos.');
    for(const [key,min,max] of [['radius',.1,500],['kFactor',.2,.6]]){
     if(v[key]!==undefined&&v[key]!==null&&(!Number.isFinite(v[key])||v[key]<min||v[key]>max))
      throw new Error('Valor '+key+' incorrecto en B'+(i+1)+'.');
    }
   });
  }
  // Las longitudes de tramo se interpretan TODAS según la misma referencia:
  // exterior/interior hasta intersección virtual de caras, o recta hasta tangencia.
  const rows=profile.angles.map((signed,i)=>{
   const theta=Math.abs(signed)*Math.PI/180;
   const override=overrides?.[i],r=override?.radius??R,k=override?.kFactor??K;
   const outsideSetback=(r+e)*Math.tan(theta/2);
   const insideSetback=r*Math.tan(theta/2);
   const usedSetback=basis==='outer'?outsideSetback:basis==='inner'?insideSetback:0;
   const allowance=theta*(r+k*e);
   const deduction=2*usedSetback-allowance;
   return {bend:i+1,angle:Math.abs(signed),signedAngle:signed,inside:180-Math.abs(signed),
    theta,allowance,setback:outsideSetback,outsideSetback,insideSetback,usedSetback,deduction,
    radius:r,kFactor:k,localRadius:override?.radius!=null,localK:override?.kFactor!=null,neutralRadius:r+k*e};
  });
  const nominal=profile.segments.reduce((a,b)=>a+b,0);
  const deduction=rows.reduce((a,r)=>a+r.deduction,0);
  const allowance=rows.reduce((a,r)=>a+r.allowance,0);
  const flat=nominal-deduction;
  const problems=[];
  const straight=profile.segments.map((length,i)=>{
   const required=(rows[i-1]?.usedSetback||0)+(rows[i]?.usedSetback||0);
   const remaining=length-required;
   if(remaining< -1e-7)problems.push(`Tramo ${i+1}: longitud ${length.toFixed(2)} mm inferior a retranqueos ${required.toFixed(2)} mm.`);
   return remaining<0&&remaining> -1e-7?0:remaining;
  });
  if(flat<=0||!Number.isFinite(flat))problems.push('El desarrollo resultante no es geométricamente válido.');
  let cursor=0;
  const flatSegments=[],flatBends=[];
  for(let i=0;i<straight.length;i++){
   const start=cursor,end=start+straight[i];
   flatSegments.push({segment:i+1,start,end,length:straight[i]});
   cursor=end;
   if(i<rows.length){
    const row=rows[i],bendStart=cursor,bendEnd=bendStart+row.allowance;
    row.flatStart=bendStart;row.flatEnd=bendEnd;row.flatCenter=(bendStart+bendEnd)/2;
    flatBends.push({bend:i+1,start:bendStart,end:bendEnd,center:row.flatCenter,allowance:row.allowance,angle:row.angle,radius:row.radius,kFactor:row.kFactor,neutralRadius:row.neutralRadius});
    cursor=bendEnd;
   }
  }
  if(Math.abs(cursor-flat)>Math.max(1e-7,Math.abs(flat)*1e-10))throw new Error('Error interno: el desarrollo no coincide con la suma de rectas y arcos.');
  const flatValid=problems.length===0;
  const warnings=[];
  const vRatio=die.opening/e;
  if(vRatio<6||vRatio>10)warnings.push(`V/e = ${vRatio.toFixed(2)}: fuera del rango orientativo 6–10 para plegado al aire. Referencia habitual V≈8×e.`);
  if(rows.some(row=>row.radius<punch.nose))warnings.push('Radio supuesto de uno o más pliegues inferior a punta de punzón; revisar geometría y condiciones reales.');
  if(rows.some(row=>row.localRadius||row.localK))warnings.push('Se aplican radios/factores K específicos por pliegue: deben confirmarse con ensayos independientes.');
  if(rows.some(row=>row.angle>0&&row.radius<.2*e))warnings.push('Hay pliegues con Ri inferior a 0,2×espesor: revisar plegado real y límite del material.');
  if(rows.some(r=>r.angle>0&&r.inside<punch.angle))warnings.push('Uno o más ángulos interiores son inferiores al ángulo nominal del punzón seleccionado.');
  if(rows.some(r=>r.angle>0&&r.inside<die.angle))warnings.push('Uno o más ángulos interiores son inferiores al ángulo nominal de la matriz seleccionada.');
  if(rows.some(r=>r.angle>150))warnings.push('Pliegue muy cerrado: la hipótesis geométrica simplificada puede perder validez.');
  if(rows.some(r=>r.angle>=170))warnings.push('Giro extremo (≥170°): la intersección virtual de caras es inestable y se requiere CAD de radios reales.');
  {
   const air=airBendRadius(die.opening).radius;
   if(setup.radius<air*.6||setup.radius>air*1.6)
    warnings.push('Radio interior supuesto '+setup.radius.toFixed(2)+' mm distinto del radio de plegado al aire estimado (≈'+air.toFixed(2)+' mm = 0,16·V'+die.opening+'); ajustar Ri o comprobar con una pieza de ensayo.');
   const sk=suggestK(setup.radius,e);
   if(Math.abs(setup.kFactor-sk.kFactor)>.06)
    warnings.push('K='+setup.kFactor.toFixed(2)+' se aleja del valor orientativo '+sk.kFactor.toFixed(2)+' para Ri/e='+sk.ratio.toFixed(2)+'; calibrar con un ensayo (calibrateK).');
  }
  warnings.push(basis==='outer'
   ? 'Cotas EXTERIORES: cada tramo llega a la intersección teórica de las caras exteriores; BD=2·OSSB−BA.'
   :basis==='inner'
   ? 'Cotas INTERIORES: cada tramo llega a la intersección teórica de las caras interiores; BD=2·ISSB−BA.'
   :'Tramos RECTOS HASTA TANGENCIA: se suman los arcos BA a los tramos rectos; deducción = −BA.');
  warnings.push('Datos de punzones y matrices genéricos, sin dimensiones certificadas de fabricante.');
  warnings.push('Resultado orientativo. Confirmar K, radio real, referencias dimensionales y primeras piezas antes de fabricar.');
  return {rows,nominal,allowance,deduction,flat:flatValid?flat:null,problems,warnings,vRatio,die,punch,setup,
   dimensionBasis:basis,straight,flatSegments:flatValid?flatSegments:[],flatBends:flatValid?flatBends:[],
   neutralRadius:R+K*e,hasBendOverrides:rows.some(row=>row.localRadius||row.localK),measurementReference:basis==='outer'?'cotas exteriores':basis==='inner'?'cotas interiores':'rectas hasta tangencia'};
 }
 function calibrateK(profile,setupInput,measuredFlat){
  const setup=validateSetup(setupInput),measured=Number(measuredFlat);
  if(!Number.isFinite(measured)||measured<=0||measured>1000000)throw new Error('Introduce un desarrollo de ensayo medido, positivo y en mm.');
  const current=estimate(profile,setup);
  if(current.rows.some(row=>row.localK))throw new Error('Hay factores K individuales; desactívalos antes de calibrar un único K general.');
  if(current.flat===null)throw new Error('No se puede calibrar un perfil con geometría no desarrollable.');
  const radians=current.rows.reduce((sum,row)=>sum+row.theta,0);
  if(radians<1e-9)throw new Error('Para calibrar K se necesita al menos un pliegue no nulo.');
  const derivative=profile.thickness*radians;
  const factor=setup.kFactor+(measured-current.flat)/derivative;
  if(!Number.isFinite(factor)||factor<.2||factor>.6)
   throw new Error('El ensayo implica K fuera de 0,20–0,60. Revisar cotas, radio, material y referencia dimensional antes de ajustar.');
  const corrected=estimate(profile,{...setup,kFactor:factor});
  if(corrected.flat===null)throw new Error('El factor calibrado no produce una geometría desarrollable.');
  return {kFactor:factor,measuredFlat:measured,previousFlat:current.flat,correctedFlat:corrected.flat,
   correction:measured-current.flat,basis:setup.dimensionBasis,
   note:'Ajuste matemático de un K común según un ensayo; NO garantiza otros ángulos, piezas, útiles o materiales.'};
 }
 function sensitivity(profile,setupInput,{kMin=.3,kMax=.5}={}){
  const setup=validateSetup(setupInput);
  if(!Number.isFinite(kMin)||!Number.isFinite(kMax)||kMin<.2||kMax>.6||kMin>kMax)
   throw new Error('Intervalo de K no válido.');
  const low=estimate(profile,{...setup,kFactor:kMin}),high=estimate(profile,{...setup,kFactor:kMax});
  return {kMin,kMax,flatMin:low.flat,flatMax:high.flat,spread:low.flat===null||high.flat===null?null:high.flat-low.flat,
   note:profile.bendOverrides?.some(x=>x?.kFactor!=null)?'Sólo cambia K general; los K individuales permanecen fijos.':'K general para todos los pliegues sin valor local.'};
 }
 return {PUNCHES,DIES,DEFAULT_SETUP,validateSetup,backgaugeTarget,estimate,calibrateK,sensitivity,suggestK,airBendRadius};
});
