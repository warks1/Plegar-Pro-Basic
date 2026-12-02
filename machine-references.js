/* Ficha de referencia para la Bystronic EP II 31-100 (2006).
 * Procedencia: anuncio de equipo usado, NO documentación del fabricante.
 * La coincidencia año/tonelaje/longitud NO identifica automáticamente la máquina del usuario.
 * No trasladar dimensiones exteriores o cinemáticas al volumen de colisión de mesa/trancha.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;else root.PlegarMachineReferences=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const reference=Object.freeze({
  id:'bystronic-ep-ii-31-100-2006',manufacturer:'Bystronic',model:'EP II 31-100',year:2006,
  matchingStatus:'CANDIDATO: confirmar placa de modelo y número de serie',
  bendingLengthMm:3100,forceTonnes:100,betweenUprightsMm:2550,throatDepthMm:400,
  tableTopHeightFromFloorMm:925,ramStrokeMm:200,motorPowerKw:11,connectedPowerKw:15,machineWeightKg:9000,
  // La unidad del anuncio incorpora X/R y coronación; la configuración de otra unidad puede variar.
  listedEquipment:Object.freeze({backgaugeAxes:['X','R'],hydraulicCrowning:true,infraredSafety:true,upperToolingIncluded:true,lowerToolingIncluded:false}),
  footprintMm:{length:5200,width:2100,height:2900},
  control:'Cybelec DNC 8805',
  geometry:{
   // Coordenadas locales relativas a la V; NO equivalen a longitud total / altura al suelo.
   tableLeft:null,tableRight:null,ramWidth:null,ramBottomOffset:null,
   tableSectionWidth:null,ramSectionDepth:null
  },
  source:{
   type:'Anuncio de maquinaria usada; ficha NO oficial',name:'Kitmondo / Exapro, anuncio P250930038',
   url:'https://www.kitmondo.com/es/bystronic-ep-ii-31-100-p250930038/',checkedOn:'2026-10-23'
  }
 });
 function validateMachineRef(x){
  if(!x||x.id!==reference.id)throw new Error('Ficha de máquina desconocida.');
  if(x.geometry.tableLeft!==null||x.geometry.tableRight!==null||
     x.geometry.ramWidth!==null||x.geometry.ramBottomOffset!==null)
    throw new Error('No utilizar dimensiones de mesa/trancha no medidas.');
  return x;
 }
 function inputRows(setup={}){
  // Sólo se muestran medidas aportadas al programa; nunca se precargan desde la ficha de venta.
  const fields=[
   ['dieHeight','Altura H de matriz','Desde apoyo inferior de matriz hasta hombros de la V',5,400],
   ['tableLeft','Mesa hacia X−','Desde el eje de la V hasta el borde del volumen de mesa en el perfil (lado X−)',20,2000],
   ['tableRight','Mesa hacia X+','Desde el eje de la V hasta el borde del volumen de mesa en el perfil (lado X+)',20,2000],
   ['ramWidth','Anchura local de trancha','Anchura de la parte inferior de trancha que pueda interferir con la chapa',20,2000],
   ['ramBottomOffset','Separación punta-trancha','Distancia vertical desde punta de punzón a cara inferior de trancha',10,500]
  ];
  return fields.filter(([id])=>setup.machineId!=='trumpf-v85'||['dieHeight','ramBottomOffset'].includes(id)).map(([id,label,detail,min,max])=>{
   const val=setup?.[id],value=val===null||val===undefined||val===''?'':Number(val);
   const printable=value===''||!Number.isFinite(value)?'':String(value);
   return '<label class="machine-measurement-field"><span>'+label+' (mm)</span>'+
    '<small>'+detail+'</small>'+
    '<input type="number" step="0.1" inputmode="decimal" min="'+min+'" max="'+max+'" '+
    'data-machine-measure="'+id+'" value="'+printable+'" placeholder="Sin medir" aria-label="'+label+' (mm)"></label>';
  }).join('');
 }
 function escapeHtml(value){
  return String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 }
 function fingerLayoutEditor(setup={}){
  const fingers=Array.isArray(setup.backgaugeFingers)?setup.backgaugeFingers:[];
  const rows=(fingers.length?fingers:[{id:'',zMm:'',widthZmm:'',depthXmm:'',retractTravelMm:''}]).map(f=>
   '<div class="finger-layout-row" data-finger-row>'+
    '<label>ID<input data-finger-id maxlength="24" value="'+escapeHtml(f.id)+'" placeholder="F1"></label>'+
    '<label>Centro X (mm)<input type="number" step="0.1" data-finger-x-center value="'+(f.xCenterMm??'')+'" placeholder="Sin medir"></label>'+
    '<label>Centro Z (mm)<input type="number" step="0.1" data-finger-z value="'+(f.zMm??'')+'" placeholder="Sin medir"></label>'+
    '<label>Anchura Z (mm)<input type="number" step="0.1" min="1" data-finger-width value="'+(f.widthZmm??'')+'" placeholder="Sin medir"></label>'+
    '<label>Fondo X (mm)<input type="number" step="0.1" min="1" data-finger-depth value="'+(f.depthXmm??'')+'" placeholder="Sin medir"></label>'+
    '<label>Retracción máx. (mm)<input type="number" step="0.1" min="0" data-finger-retract value="'+(f.retractTravelMm??'')+'" placeholder="Desconocida"></label>'+
    '<button type="button" data-finger-remove>Quitar dedo</button>'+
   '</div>').join('');
  return '<section class="machine-measurement-editor finger-layout-editor"><h3>Dedos individuales del tope trasero</h3>'+
   '<p>Introduce las cotas medidas de cada dedo. Centro X es el datum de su envolvente en el eje X; si no se mide, se conserva el contorno nominal genérico. Z es el centro axial y anchura Z su medida axial. Fondo X se aplica a la envolvente 3D solo cuando existe Centro X medido. La retracción máxima es capacidad disponible, no la retracción necesaria.</p>'+
   '<div class="finger-layout-fields" data-finger-rows>'+rows+'</div>'+
   '<label>Borde de chapa Z en máquina (mm)<input type="number" step="0.1" data-sheet-z-origin value="'+(setup.sheetZOriginMm??'')+'" placeholder="Sin medir"></label>'+
   '<label>Origen de las medidas<input type="text" data-finger-source maxlength="120" value="'+escapeHtml(setup.fingerLayoutSource||'')+'" placeholder="Ej.: medición manual en máquina"></label>'+
   '<div class="finger-layout-actions"><button type="button" data-finger-add>Añadir dedo</button> <button type="button" data-finger-save>Guardar geometría de dedos</button></div>'+
   '<p data-finger-status role="status">Apoyo real, contacto Z y retracción siguen sin evaluarse hasta disponer de la pieza y su movimiento 3D.</p></section>';
 }
 function html(setup={}){
  const r=validateMachineRef(reference);
  const V=typeof module==='object'&&module.exports?require('./machine-v85.js'):window.PlegarMachineV85;
  if(setup.machineId==='trumpf-v85')return V.html().replace('value="'+(setup.backgaugeMode||'stop')+'"','value="'+(setup.backgaugeMode||'stop')+'" selected')+'<section class="machine-measurement-editor"><h3>Ajustar montaje del programa</h3><p>La distancia punta-trancha vacía usa altura nominal de punzón + 30 mm. Confirmar el plano de inserción. Los alcances rectangulares no sustituyen el perfil V85.</p><div class="machine-measurement-fields">'+inputRows(setup)+'</div><button type="button" data-machine-save>Guardar medidas en el programa activo</button></section>'+fingerLayoutEditor(setup);
  return '<section class="machine-reference" aria-label="Datos de plegadora Bystronic de 2006">'+
   '<h2>Bystronic EP II 31-100 · Año 2006</h2>'+
   '<figure class="machine-photo-reference"><img src="assets/bystronic-frontal-referencia.svg" loading="lazy" alt="Vista frontal esquemática basada en la fotografía enviada: laterales rojos, trancha superior, amarres, mesa y topes; sin cotas ni CAD comprobado">'+
   '<figcaption>Vista frontal dibujada a partir de la fotografía de referencia. No equivale a plano oficial de máquina ni identifica por sí sola una EP II concreta.</figcaption></figure>'+
   '<p class="machine-reference-warning">REFERENCIA DE MODELO CANDIDATO, NO IDENTIFICACIÓN DE TU MÁQUINA. Confirmar placa. Los datos proceden de un anuncio, no de planos de fabricante.</p>'+
   '<div class="machine-reference-grid">'+
   [['Fuerza','100 toneladas'],['Longitud de plegado','3.100 mm'],['Distancia entre columnas','2.550 mm'],
    ['Profundidad garganta','400 mm'],['Altura superior de mesa al suelo','925 mm'],
    ['Carrera vertical de la trancha','200 mm'],['Control de la unidad anunciada','Cybelec DNC 8805'],
    ['Motor de la unidad anunciada','11 kW'],['Potencia total conectada','15 kW'],
    ['Peso aproximado','9.000 kg'],['Tope trasero anunciado','2 ejes · X + R'],
    ['Coronación','Hidráulica · según anuncio'],['Protección anunciada','Infrarrojos'],
    ['Dimensiones exteriores','5.200 × 2.100 × 2.900 mm']].map(([k,v])=>'<div><small>'+k+'</small><strong>'+v+'</strong></div>').join('')+
   '</div>'+
   '<h3>Sección y envolventes de colisión: pendientes</h3>'+
   '<p><b>Mesa:</b> anchura de sección transversal, extensión real delante/detrás de la V y altura de soporte de matriz no localizadas en la ficha.</p>'+
   '<p><b>Trancha:</b> anchura/espesor inferior, perfil real y distancia desde punta del punzón a la cara inferior de la trancha no publicados. Los <strong>200 mm son carrera</strong>, no anchura ni altura de la trancha.</p>'+
   '<p>Los 925 mm NO son la altura de matriz y los 400 mm NO son el ancho de mesa ni de trancha. No se aplican como cotas de colisión.</p>'+
   '<div class="machine-measurement-editor" role="group" aria-label="Introducir medidas reales de máquina y utillaje">'+
   '<h3>Medidas locales para simular colisiones (introducción manual)</h3>'+
   '<p>Introduce únicamente cotas medidas en tu máquina o copiadas de un plano oficial de la unidad. Estas cifras pertenecen al programa activo y se muestran en Programación 2D y Simulación 3D. Deja vacíos los campos desconocidos.</p>'+
   '<div class="machine-measurement-fields">'+inputRows(setup)+'</div>'+
   '<button type="button" data-machine-save>Guardar medidas en el programa activo</button>'+
   '<p class="machine-reference-warning">Estos datos permiten un cribado geométrico nominal, pero NO prueban que una trayectoria sea segura. No utilizar altura de mesa 925 mm ni carrera 200 mm para rellenar esta sección.</p>'+
   '</div>'+
   '<div class="machine-reference-comparisons"><h3>Otras fuentes consultadas · NO intercambiar modelos</h3>'+
   '<p><strong>Bystronic Xpert Pro 100/3100 (ficha oficial moderna):</strong> mesa de 74 mm, carrera 250 mm, altura libre 640 mm y distancia entre montantes 2.750 mm. '+
   'Estos valores pertenecen a otra generación y <strong>NO se cargan</strong> en la EP II de 2006. '+
   '<a target="_blank" rel="noopener noreferrer" href="https://www.bystronic.com/sites/default/files/2026-03/tp007-BE-Techdaten-Xpert%20Pro_en_GB_0.pdf">Fuente Bystronic oficial ↗</a></p>'+
   '<p><strong>Bystronic-Beyeler PR 100×3100 (2004):</strong> apertura de 450 mm, carrera de 315 mm y 2.750 mm entre montantes. '+
   'Es otro modelo, no una cota de la EP II. '+
   '<a target="_blank" rel="noopener noreferrer" href="https://www.mastergroup.it/en/scheda_tecnica.php?idProdotto=2517">Ficha del modelo PR ↗</a></p>'+
   '<p>Exapro y Kitmondo comparten el identificador P250930038: son copias del mismo anuncio, no mediciones independientes.</p>'+
   '<p>Para obtener las cotas de sección correctas de TU unidad, consulta el manual y los planos identificados por número de serie en '+
   '<a target="_blank" rel="noopener noreferrer" href="https://www.bystronic.com/che/en/mybystronic">myBystronic · documentación técnica oficial</a>, '+
   'o solicita al servicio técnico los planos acotados de mesa, trancha y sistema de amarre. No se descargan automáticamente datos privados del fabricante.</p></div>'+
   '<p><a href="'+r.source.url+'" target="_blank" rel="noopener noreferrer">Consultar fuente del anuncio de 2006 ↗</a> · Revisado el '+r.source.checkedOn+'.</p>'+
   '<p class="machine-reference-warning">No utilizar esta ficha para autorizar pliegues, calcular trayectorias CNC ni garantizar ausencia de choques. Faltan planos y cotas calibradas de tu unidad.</p>'+
   '</section>';
 }
 return {reference,validateMachineRef,html,inputRows};
});
