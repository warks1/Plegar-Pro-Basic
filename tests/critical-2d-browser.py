"""Regresión: los visores 2D NO pueden quedarse en blanco en móvil/PC."""
from pathlib import Path
import re, json, shutil
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
raw=(ROOT/'index.html').read_text(encoding='utf-8')
scripts=re.findall(r'<script src="([^"]+)" defer></script>',raw)
html=re.sub(r'<script src="[^"]+" defer></script>','',raw)
links=re.findall(r'<link rel="stylesheet" href="([^"]+)">',html)
html=re.sub(r'<link rel="stylesheet"[^>]*>','',html)
css='\n'.join((ROOT/path).read_text(encoding='utf-8') for path in links)
with sync_playwright() as pw:
 browser=pw.chromium.launch(headless=True,args=['--no-sandbox','--disable-dev-shm-usage'],**({'channel':'chrome'} if shutil.which('google-chrome') else {}))
 for w,h in [(390,844),(1280,860)]:
  context=browser.new_context(viewport={'width':w,'height':h})
  page=context.new_page()
  errors=[]
  page.on('pageerror',lambda error: errors.append(str(error)))
  page.set_content(html,wait_until='domcontentloaded')
  page.add_style_tag(content=css)
  page.evaluate("""() => {const map=new Map();Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k),clear:()=>map.clear()}});}""")
  page.evaluate("document.getElementById('startup-splash')?.remove()")
  for path in scripts:
   if path!='splash.js':page.evaluate((ROOT/path).read_text(encoding='utf-8'))
  page.evaluate("PlegarApp.switchScreen('Programación 2D')")
  editor=page.evaluate("""() => {const el=document.querySelector('#ed-svg'),r=el.getBoundingClientRect();return {polyline:el.querySelectorAll('polyline').length,markup:el.innerHTML.length,width:r.width,height:r.height,visible:!!(r.width&&r.height),error:document.querySelector('#editor-status')?.textContent,inline:!!document.querySelector('#ed-forming .f2d-svg')}}""")
  assert page.locator('#ed-tool-drawings svg.catalog-section').count()>=2,'No se muestran secciones de utillaje 2D/3D'
  assert 'pata de cabra' in page.locator('#ed-tool-drawings').inner_text().lower(),'Falta nombre de pata de cabra'
  page.evaluate("PlegarApp.switchScreen('Simulación 2D')")
  simulation=page.evaluate("""() => {const el=document.querySelector('.f2-camera-content'),stage=document.querySelector('.f2-stage'),svg=el?.querySelector('svg'),r=stage?.getBoundingClientRect();return {svg:!!svg,svgLength:svg?.outerHTML.length||0,width:r?.width||0,height:r?.height||0,datum:document.querySelector('.f2-data-values')?.textContent||'',controls:document.querySelectorAll('[data-f2-action]').length}}""")
  print('AUDITORÍA VISOR 2D',w,json.dumps({'editor':editor,'sim':simulation,'errors':errors[-10:]},ensure_ascii=False),flush=True)
  assert editor['visible'] and editor['polyline']>=2 and editor['markup']>100, 'Editor sin dibujo'
  assert simulation['svg'] and simulation['width']>50 and simulation['height']>50 and simulation['datum'], 'Simulación 2D en blanco'
  page.locator('[data-f2-action="analyze-sequence"]').click()
  audit=page.locator('.f2-sequence-analysis')
  assert audit.is_visible() and 'AUDITORÍA DE SECUENCIA' in audit.inner_text(), 'No aparece la auditoría de secuencia'
  assert 'NO EVALUADA' in audit.inner_text(), 'La auditoría oculta las transferencias físicas pendientes'
  assert 'No usar para CNC' in audit.inner_text(), 'La auditoría no advierte el límite de uso'
  # El punzón elegido cambia tanto el perfil físico dibujado como el programa guardado.
  assert page.locator('[data-f2-punch] option').count()>=50
  # La orientación negativa se abre ahora como giro firmado ABAJO.
  # Para comprobar el contorno del punzón, cambiar explícitamente a golpe nominal en V.
  if page.locator('.f2-camera-content svg[data-f2-signed="true"]').count():
   page.locator('[data-f2-action="signed-view"]').click()
  initial_punch=page.locator('.f2d-svg [data-component="punzon"]').get_attribute('d')
  page.locator('[data-f2-punch]').select_option('wila-p-15.700')
  assert page.evaluate('PlegarEditor2D.getData().setup.punch')=='wila-p-15.700'
  assert 'PATA DE CABRA' in page.locator('.f2-tool-preview').inner_text()
  assert page.locator('.f2-tool-preview svg.catalog-section').count()==1
  assert page.locator('[data-f2-source]').get_attribute('href').endswith('.jpg')
  goose=page.locator('.f2d-svg [data-component="punzon"]').get_attribute('d')
  assert goose!=initial_punch,'Cambiar el modelo de punzón debe cambiar también la silueta'
  page.locator('[data-f2-punch]').select_option('wila-p-15.620')
  assert 'PUNZÓN RECTO' in page.locator('.f2-tool-preview').inner_text()
  assert page.locator('.f2d-svg [data-component="punzon"]').get_attribute('d')!=goose
  page.locator('[data-f2-die]').select_option('wila-d-25.407')
  assert page.evaluate('PlegarEditor2D.getData().setup.die')=='wila-d-25.407'
  assert not errors,errors[-5:]
  before=page.locator('.f2d-svg [data-component="punzon"]').get_attribute('d')
  page.locator('.f2-range').evaluate("(el)=>{el.value='60';el.dispatchEvent(new Event('input',{bubbles:true}));}")
  after=page.locator('.f2d-svg [data-component="punzon"]').get_attribute('d')
  assert before!=after,'El punzón no se mueve al avanzar la simulación 2D'
  page.locator('[data-f2-action="reset"]').click()
  page.locator('[data-f2-action="play"]').click()
  assert 'Pausar' in page.locator('[data-f2-action="play"]').inner_text(),'El reproductor 2D no se inicia'
  page.locator('[data-f2-action="play"]').click()
  assert not errors,errors[-5:]
  # Mismo catálogo y misma malla 3D: no es suficiente cambiar una etiqueta.
  page.evaluate("PlegarApp.switchScreen('Simulación 3D')")
  assert page.locator('.p3-mecos-tools [data-p3-tool="punch"] option').count()>=50
  def solid_punch():
   return page.locator('.p3-svg polygon[data-group="punch"]').evaluate_all("(els)=>els.map(el=>el.getAttribute('points'))")
  # La vista firmada de un B negativo muestra SOLO la chapa: para
  # validar el utillaje hay que entrar en la vista de golpe nominal sobre V.
  if page.locator('.p3-svg[data-p3-signed="true"]').count():
   page.locator('[data-p3="signed-view"]').click()
  initial=solid_punch()
  assert len(initial)>5,'No hay sólido de punzón 3D'
  page.locator('[data-p3-tool="punch"]').select_option('wila-p-15.700')
  assert page.evaluate('PlegarEditor2D.getData().setup.punch')=='wila-p-15.700'
  assert 'PATA DE CABRA' in page.locator('.p3-mecos-info').inner_text()
  assert page.locator('[data-p3-tool-source]').get_attribute('href').endswith('.jpg')
  goose=solid_punch()
  assert goose!=initial,'Al elegir pata de cabra debe cambiar el sólido 3D real'
  page.locator('[data-p3-tool="punch"]').select_option('wila-p-15.620')
  assert 'PUNZÓN RECTO' in page.locator('.p3-mecos-info').inner_text()
  assert solid_punch()!=goose
  page.locator('[data-p3-tool="die"]').select_option('wila-d-25.407')
  assert page.evaluate('PlegarEditor2D.getData().setup.die')=='wila-d-25.407'
  assert page.locator('.p3-svg polygon[data-group="die"]').count()>0
  assert not errors,errors[-5:]
  # Error del vídeo: B2 -90 NO puede aparecer como un giro positivo hacia arriba.
  current=page.evaluate("PlegarEditor2D.getData()")
  page.evaluate("""() => {const p=PlegarEditor2D.getData();PlegarEditor2D.loadProfile({...p,name:'Prueba B2 negativo',segments:[40,50,60],angles:[0,-90],sequence:[1,2]});}""")
  page.evaluate("PlegarApp.switchScreen('Simulación 2D')")
  page.locator('[data-f2-action="next"]').click()
  # El cambio X va antes del plano firmado: la chapa no debe aparecer retirada.
  page.locator('.f2-range').evaluate("(el)=>{el.value='20';el.dispatchEvent(new Event('input',{bubbles:true}));}")
  assert page.locator('.f2-camera-content svg[data-f2-signed="true"]').count()==1,'B2 -90 se dibujó como +90 en la V'
  assert 'ABAJO' in page.locator('.f2-camera-content svg').get_attribute('aria-label')
  assert 'B2' in page.locator('.f2-camera-content svg').get_attribute('aria-label')
  page.locator('.f2-range').evaluate("(el)=>{el.value='60';el.dispatchEvent(new Event('input',{bubbles:true}));}")
  assert '−' in page.locator('.f2d-signed').text_content(),'El ángulo firmado no cambia durante la reproducción'
  page.locator('[data-f2-action="signed-view"]').click()
  assert page.locator('.f2-camera-content svg[data-f2-signed="true"]').count()==0,'Debe permitir contrastar vista de golpe sobre V'
  page.locator('[data-f2-action="signed-view"]').click()
  assert page.locator('.f2-camera-content svg[data-f2-signed="true"]').count()==1
  # B2 -90 en 3D: el sólido de la PIEZA debe bajar, no reutilizar el golpe +90.
  page.evaluate("PlegarApp.switchScreen('Simulación 3D')")
  page.locator('[data-p3-step="1"]').click()
  # El plano firmado aparece tras terminar la preparación del tope X.
  page.locator('.p3-progress').evaluate("(el)=>{el.value='20';el.dispatchEvent(new Event('input',{bubbles:true}));}")
  assert page.locator('.p3-svg[data-p3-signed="true"]').count()==1,'Simulación 3D no muestra giro firmado para B2 -90'
  assert 'ABAJO' in page.locator('.p3-svg').get_attribute('aria-label')
  initial=page.locator('.p3-svg polygon[data-group="sheet"]').evaluate_all("(els)=>els.map(el=>el.getAttribute('points'))")
  page.locator('.p3-progress').evaluate("(el)=>{el.value='75';el.dispatchEvent(new Event('input',{bubbles:true}));}")
  after=page.locator('.p3-svg polygon[data-group="sheet"]').evaluate_all("(els)=>els.map(el=>el.getAttribute('points'))")
  assert initial!=after,'El sólido 3D de la chapa no cambia durante B2 -90'
  page.locator('[data-p3="signed-view"]').click()
  assert page.locator('.p3-svg[data-p3-signed="true"]').count()==0,'No se puede alternar con la máquina V'
  assert page.locator('.p3-svg polygon[data-group="punch"]').count()>0
  page.locator('[data-p3="signed-view"]').click()
  assert page.locator('.p3-svg[data-p3-signed="true"]').count()==1
  assert not errors,errors[-6:]
  # La foto del catálogo debe dar acceso a un visor 3D orbital REAL, no un boceto estático.
  page.evaluate("PlegarApp.switchScreen('Utillaje')")
  assert page.locator('[data-tool3d-picker] option').count()>100
  page.locator('[data-tool3d-picker]').select_option('wila-p-15.700')
  page.locator('[data-tool3d-quick]').click()
  assert page.locator('.tool3d-dialog').count()==1
  debug=page.evaluate("""() => ({stage:document.querySelector('.tool3d-stage')?.innerHTML?.slice(0,450),dialog:document.querySelector('.tool3d-dialog')?.textContent?.slice(0,200)})""")
  direct=page.evaluate("""() => {
    const tool=PlegarToolLibrary.PUNCHES.find(t=>t.code==='15.700');
    try { const v=PlegarToolViewer3D;return {direct:v.graphic(v.model(tool)).slice(0,90),toast:document.querySelector('[role="status"]')?.textContent}; }
    catch(e){return {error:String(e),stack:String(e.stack),toast:[...document.querySelectorAll('[role="status"]')].map(x=>x.textContent).slice(-6)};}
   }""")
  print('DIAGNOSTICO VISOR 3D',debug,'DIRECTO',direct,'ERRORES',errors[-8:],flush=True)
  if page.locator('.tool3d-graphic polygon').count()<=10:
   apiError=page.evaluate("""() => { const tool=PlegarToolLibrary.PUNCHES.find(t=>t.code==='15.700');try {PlegarToolViewer3D.open(tool);return 'SIN ERROR';}catch(e){return String(e.stack||e);} }""")
   print('ERROR AL ABRIR MODAL 3D',apiError,flush=True)
  assert page.locator('.tool3d-graphic polygon').count()>10,'La ventana 3D no ha dibujado las caras del sólido'
  first=page.locator('.tool3d-graphic polygon').first.get_attribute('points')
  page.locator('[data-tool3d="flip"]').click()
  flipped=page.locator('.tool3d-graphic polygon').first.get_attribute('points')
  assert flipped!=first,'Voltear 180° no mueve el sólido 3D'
  page.locator('[data-tool3d="right"]').click()
  rotated=page.locator('.tool3d-graphic polygon').first.get_attribute('points')
  assert rotated!=flipped,'Rotar no cambia el sólido 3D'
  page.locator('[data-tool3d="close"]').click()
  assert page.locator('.tool3d-dialog').count()==0
  # Exportación CAD v127f: cada referencia tiene SVG/DXF/JSON con supuestos visibles.
  assert page.locator('[data-tool-cad-quick]').is_visible()
  page.locator('[data-tool-cad-quick]').click()
  assert page.locator('.toolcad-dialog').count()==1
  assert page.locator('.toolcad-preview svg').count()==1
  assert 'PENDIENTE DE VERIFICACIÓN' in page.locator('.toolcad-warning').inner_text()
  assert 'NO CNC' in page.locator('.toolcad-preview').inner_text()
  assert page.locator('[data-cad-format]').count()==3
  generated=page.evaluate("""() => {
   const item=PlegarToolLibrary.get('punch','wila-p-15.700');
   const rec=PlegarToolCAD.build(item);
   return {id:rec.id,verified:rec.verified,approved:rec.approvedForCNC,
    assumed:rec.assumedCount,dxflen:PlegarToolCAD.dxf(rec).length,
    svglen:PlegarToolCAD.svg(rec).length,json:JSON.parse(PlegarToolCADUI.contents(rec,'json').body).id};
  }""")
  assert generated['id']=='wila-p-15.700'
  assert generated['json']==generated['id']
  assert generated['verified']==False and generated['approved']==False
  assert generated['assumed']>0 and generated['dxflen']>500 and generated['svglen']>300
  page.locator('[data-cad-close]').click()
  assert page.locator('.toolcad-dialog').count()==0
  assert not errors,errors[-6:]
  # El tope NUNCA debe verse atravesando la chapa durante la preparación X:
  # la pieza se dibuja fuera de máquina, sin inventar una retirada física.
  page.evaluate("""() => {
   const p=PlegarEditor2D.getData();
   PlegarEditor2D.loadProfile({...p,name:'Omega tope móvil',
    segments:[60,85,120,85,60],angles:[90,90,90,90],sequence:[1,2,4,3],
    setup:{...p.setup,backgaugePositionMode:'manual',backgaugeX:120,
     backgaugeByBend:[70,95,120,145]}});
  }""")
  page.evaluate("PlegarApp.switchScreen('Simulación 2D')")
  page.locator('[data-f2-action="next"]').click()
  assert page.locator('.f2d-svg [data-component="topes"]').count()==1
  assert page.locator('.f2d-svg [data-component="chapa"]').count()==0,'El tope X atraviesa la chapa dibujada durante su recorrido'
  assert 'CHAPA RETIRADA' in page.locator('.f2d-svg').text_content()
  assert 'NO EVALUABLE' in page.locator('.f2-nominal').inner_text()
  page.locator('.f2-range').evaluate("(el)=>{el.value='12';el.dispatchEvent(new Event('input',{bubbles:true}));}")
  assert page.locator('.f2d-svg [data-component="chapa"]').count()==1,'La chapa debe reaparecer al terminar la preparación'
  page.evaluate("PlegarApp.switchScreen('Simulación 3D')")
  page.locator('[data-p3-step="1"]').click()
  assert page.locator('.p3-svg[data-p3-sheet-presented="false"]').count()==1
  assert page.locator('.p3-svg polygon[data-group="sheet"]').count()==0,'El modelo 3D no debe dejar la chapa delante del tope móvil'
  assert page.locator('.p3-svg polygon[data-group="gauge"]').count()>0
  page.locator('.p3-progress').evaluate("(el)=>{el.value='12';el.dispatchEvent(new Event('input',{bubbles:true}));}")
  assert page.locator('.p3-svg[data-p3-sheet-presented="true"]').count()==1
  assert page.locator('.p3-svg polygon[data-group="sheet"]').count()>0
  assert not errors,errors[-6:]
  # Elegir Tope 1 o 2 por B, sin asociarlo incorrectamente a la posición del paso.
  page.evaluate("PlegarApp.switchScreen('Programación 2D')")
  page.locator('[data-ed-bend-stop="1"]').select_option('support')
  page.locator('[data-ed-bend-stop="3"]').select_option('stop')
  assert page.evaluate("PlegarEditor2D.getData().setup.backgaugeModeByBend[1]")=='support'
  assert page.evaluate("PlegarEditor2D.getData().setup.backgaugeModeByBend[3]")=='stop'
  typed=page.evaluate("""() => {
   const p=PlegarEditor2D.getData(),original=PlegarFormingGeometry.scene(p,p.sequence.indexOf(2),0);
   const general={...p,setup:{...p.setup,backgaugeModeByBend:[]}};
   const fallback=PlegarFormingGeometry.scene(general,general.sequence.indexOf(2),0);
   return {chosen:original.stop.mode,fallback:fallback.stop.mode,
    real:JSON.stringify(PlegarMachineV85.geometry(original).finger),
    generic:JSON.stringify(PlegarMachineV85.geometry(fallback).finger)};
  }""")
  assert typed['chosen']=='support' and typed['fallback']=='stop'
  assert typed['real']!=typed['generic'],'El tipo por B debe modificar geometría del dedo real en el visor'
  page.evaluate("PlegarEditor2D.setSequence([4,1,3,2])")
  assert page.evaluate("PlegarFormingGeometry.scene(PlegarEditor2D.getData(),3,0).stop.mode")=='support'
  assert not errors,errors[-6:]
  context.close()
 browser.close()
