"""Regresión de Inicio: tres pestañas y alta local de proyectos; PC y smartphone."""
from pathlib import Path
import json, re, shutil
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
raw=(ROOT/'index.html').read_text(encoding='utf-8')
scripts=re.findall(r'<script src="([^"]+)" defer></script>',raw)
html=re.sub(r'<script src="[^"]+" defer></script>','',raw)
styles=re.findall(r'<link rel="stylesheet" href="([^"]+)">',html)
html=re.sub(r'<link rel="stylesheet"[^>]*>','',html)
css='\n'.join((ROOT/path).read_text(encoding='utf-8') for path in styles)

with sync_playwright() as pw:
 browser=pw.chromium.launch(headless=True,args=['--no-sandbox','--disable-dev-shm-usage'],
  **({'channel':'chrome'} if shutil.which('google-chrome') else {}))
 for w,h in [(390,844),(1280,860)]:
  context=browser.new_context(viewport={'width':w,'height':h})
  page=context.new_page()
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.set_content(html,wait_until='domcontentloaded')
  page.add_style_tag(content=css)
  page.evaluate("""() => {
    const map=new Map();
    Object.defineProperty(window,'localStorage',{configurable:true,value:{
      getItem:k=>map.has(k)?map.get(k):null,
      setItem:(k,v)=>map.set(k,String(v)),
      removeItem:k=>map.delete(k),
      clear:()=>map.clear()
    }});
  }""")
  page.evaluate("document.getElementById('startup-splash')?.remove()")
  # Simular navegador real: evitar que un shim de Node desvíe los módulos UMD
  # hacia module.exports en vez de exponer sus APIs globales.
  page.evaluate("window.module=undefined; window.exports=undefined; window.require=undefined;")
  for path in scripts:
   if path!='splash.js':
    page.evaluate((ROOT/path).read_text(encoding='utf-8'))
    if path=='manufacturer-tooling-data.js':
     assert page.evaluate("!!window.PlegarManufacturerToolData"),"El catálogo MECOS no quedó expuesto en el navegador"
    if path=='tool-library.js':
     assert page.evaluate("!!window.PlegarToolLibrary"),"La biblioteca de útiles no quedó expuesta en el navegador"

  for tab,screen in [('Desarrollo','Calculadora de plegado'),
                     ('Fuerza','Fuerza de plegado'),
                     ('Curva perfecta','Curva perfecta')]:
   page.evaluate("PlegarApp.switchScreen('Inicio')")
   button=page.locator(f'#calc-tabs [data-calc="{tab}"]')
   assert button.count()==1,tab
   button.click()
   assert page.locator('#module-title').inner_text()==screen, f'{tab}: no navega a {screen}'
   assert page.locator('#module-view').is_visible(),tab
   assert 'selected' in button.get_attribute('class'),f'{tab} no queda seleccionada'
   if tab=='Curva perfecta':
    disclosure=page.locator('[data-model-disclosure]').inner_text()
    assert 'MODELO POLIGONAL IDEALIZADO' in disclosure
    assert 'No simula deformación plástica' in disclosure
    flags=page.evaluate("""() => {const p=PlegarCurveCore.calculate({radius:100,thickness:2,angle:90,kFactor:.33,lead:50,tail:40,opening:16,width:500,direction:'up',mode:'count',hits:44});return [p.physicallyValidated,p.cncApproved,p.model]}""")
    assert flags==[False,False,'POLIGONAL_IDEALIZADO'],flags
   if tab=='Fuerza':
    assert page.locator('.force-calculator').is_visible()
    assert page.locator('.force-field input').count()==4
    assert page.locator('.force-results').get_attribute('data-valid')=='true'
    # Ejemplo trazable: Rm=360 MPa, e=2, L=1000 mm, V=16 mm -> 119.7 kN.
    for field,value in [('thickness','2'),('length','1000'),('opening','16'),('rm','360')]:
     page.locator(f'[data-force-input="{field}"]').fill(value)
    output=page.locator('[data-force-result]').inner_text()
    assert '119,70 kN' in output,output
    assert '12,21 t' in output,output
    assert '119,70 kN/m' in output,output
    assert '8,00 × e' in output,output
    page.locator('[data-force-input="rm"]').fill('')
    assert page.locator('[data-force-result]').get_attribute('data-valid')=='false','No mostrar tonelaje ficticio sin Rm'
    page.locator('[data-force-input="rm"]').fill('360')
    assert page.locator('[data-force-result]').get_attribute('data-valid')=='true'
    page.locator('[data-force-reset]').click()
    assert page.locator('[data-force-result]').get_attribute('data-valid')=='true'
   assert not errors,f'Pestaña {tab}: {errors[-5:]}'

  page.evaluate("PlegarApp.switchScreen('Proyectos')")
  count_before=page.evaluate('PlegarApp.getProjects().length')
  page.locator('#new-project').click()
  assert page.locator('#dialog').is_visible()
  page.locator('#new-project-name').fill('Soporte nuevo v130')
  page.locator('#new-project-client').fill('A. Molina')
  page.locator('#new-project-detail').fill('Soporte tendedero · inox 2 mm')

  # Simular cuota llena / acceso restringido al almacenamiento del navegador.
  page.evaluate("""() => {
    window.__savedStorageSet=localStorage.setItem;
    localStorage.setItem=(key,value)=>{
      if(key==='plegarpro-demo-projects')throw new Error('QuotaExceededError');
      return window.__savedStorageSet(key,value);
    };
  }""")
  page.locator('#confirm-project').click()
  assert page.evaluate('PlegarApp.getProjects().length')==count_before,'Un fallo de guardado mutó la lista local'
  assert page.locator('#dialog').is_visible(),'El diálogo debe permitir reintentar'
  assert 'No se ha guardado' in page.locator('#toast').inner_text()
  assert not errors,errors[-5:]

  page.evaluate("localStorage.setItem=window.__savedStorageSet")
  page.locator('#confirm-project').click()
  assert not page.locator('#dialog').is_visible()
  assert page.evaluate('PlegarApp.getProjects().length')==count_before+1
  result=page.evaluate("""() => {
    const p=PlegarApp.getProjects()[0];
    const stored=JSON.parse(localStorage.getItem('plegarpro-demo-projects'));
    return {p,stored,parse:Date.parse(p.time)};
  }""")
  assert result['p']['name']=='Soporte nuevo v130'
  assert re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z',result['p']['time']),result
  assert result['stored'][0]['time']==result['p']['time']
  assert result['parse']>0
  assert result['p']['client']=='A. Molina'
  assert result['p']['detail']=='Soporte tendedero · inox 2 mm'
  assert result['p']['id'].startswith('prj-')

  with page.expect_download() as project_download:
   page.locator('#export-projects').click()
  project_backup=json.loads(Path(project_download.value.path()).read_text(encoding='utf-8'))
  assert project_backup['format']=='plegar-projects' and project_backup['version']==1
  assert project_backup['projects'][0]['client']=='A. Molina'

  page.locator('[data-project-edit="0"]').click()
  page.locator('#edit-project-name').fill('Soporte renombrado')
  page.locator('#edit-project-client').fill('Cliente actualizado')
  page.locator('[data-project-edit-confirm="0"]').click()
  edited=page.evaluate("PlegarApp.getProjects()[0]")
  assert edited['name']=='Soporte renombrado' and edited['client']=='Cliente actualizado'
  page.locator('[data-project-delete="0"]').click()
  page.locator('[data-project-delete-confirm="0"]').click()
  assert page.evaluate('PlegarApp.getProjects().length')==count_before
  page.locator('#project-import-file').set_input_files({'name':'proyectos-respaldo.json','mimeType':'application/json','buffer':json.dumps(project_backup).encode()})
  page.wait_for_function("document.querySelector('#toast').textContent.includes('Copia de proyectos importada y validada')")
  restored=page.evaluate("PlegarApp.getProjects()[0]")
  assert restored['name']=='Soporte nuevo v130' and restored['client']=='A. Molina'

  # Proyectos: vincular el programa actual debe persistir también el ancho 3D del editor.
  page.evaluate("PlegarEditor2D.loadProfile(PlegarExamples3D.get('u').profile,{width:750})")
  page.evaluate("PlegarApp.switchScreen('Proyectos')")
  page.locator('[data-attach-project="0"]').click()
  linked=page.evaluate("JSON.parse(localStorage.getItem('plegarpro-demo-projects'))[0]")
  assert linked['name']=='Soporte nuevo v130' and linked['width']==750,linked
  assert linked['profile'] and len(linked['profile']['angles'])>0

  # Agenda: una copia válida debe recuperar explícitamente un almacenamiento corrupto.
  page.evaluate("localStorage.setItem('plegar-agenda-v1','{datos dañados')")
  page.evaluate("PlegarApp.switchScreen('Agenda')")
  assert 'No se ha podido abrir la agenda guardada' in page.locator('.workshop-status').inner_text()
  agenda_backup=page.evaluate("""() => PlegarAgendaCore.exportJSON([{
    id:'restore-1',title:'Trabajo recuperado',date:'2028-02-29',time:'09:00',
    duration:60,status:'pending',project:'Proyecto test',operator:'Ana',notes:'Copia válida'
  }])""")
  page.locator('[data-import]').set_input_files({'name':'agenda-respaldo.json','mimeType':'application/json','buffer':agenda_backup.encode()})
  page.wait_for_function("document.querySelector('.workshop-status')?.textContent.includes('Agenda recuperada desde la copia de seguridad')")
  agenda_saved=page.evaluate("JSON.parse(localStorage.getItem('plegar-agenda-v1'))")
  assert agenda_saved['tasks'][0]['title']=='Trabajo recuperado'

  # Producción consume la misma Agenda y persiste cambios de estado.
  page.evaluate("PlegarApp.switchScreen('Producción')")
  assert '1 trabajos reales' in page.locator('[data-production-summary]').inner_text()
  page.locator('[data-production-id=\"restore-1\"]').select_option('working')
  assert 'Estado guardado: Trabajo recuperado' in page.locator('.workshop-status').inner_text()
  assert page.evaluate("JSON.parse(localStorage.getItem('plegar-agenda-v1')).tasks[0].status")=='working'

  # Preparación por lotes: solo agrupa coincidencias exactas de punzón + matriz.
  rows=page.locator('[data-tooling-row]')
  rows.nth(0).locator('[data-tooling-name]').fill('Pieza A')
  rows.nth(0).locator('[data-tooling-punch]').fill('P1')
  rows.nth(0).locator('[data-tooling-die]').fill('V16')
  page.locator('[data-tooling-add]').click()
  rows=page.locator('[data-tooling-row]')
  rows.nth(1).locator('[data-tooling-name]').fill('Pieza B')
  rows.nth(1).locator('[data-tooling-punch]').fill('P1')
  rows.nth(1).locator('[data-tooling-die]').fill('V24')
  page.locator('[data-tooling-form] button[type=\"submit\"]').click()
  assert '2 preparaciones distintas' in page.locator('[data-tooling-result]').inner_text()
  assert 'no validación de compatibilidad' in page.locator('[data-tooling-result]').inner_text()

  # Curva perfecta: importar JSON validado permite recuperar una curva corrupta.
  page.evaluate("localStorage.setItem('plegar-curve-v1','{curva dañada')")
  page.evaluate("PlegarApp.switchScreen('Curva perfecta')")
  assert 'No se pudo recuperar la curva guardada' in page.locator('.workshop-status').inner_text()
  curve_backup=page.evaluate("""() => {
    const input={name:'Curva recuperada',radius:100,thickness:2,angle:90,kFactor:.33,
      lead:50,tail:50,opening:16,width:500,direction:'up',mode:'count',hits:44,
      pitchLimit:5,material:'Acero S235JR',punch:'',die:''};
    const plan=PlegarCurveCore.calculate(input);
    return JSON.stringify({format:'plegar-curve',version:1,input:PlegarCurveCore.inputOf(plan)});
  }""")
  page.locator('[data-import]').set_input_files({'name':'curva-respaldo.json','mimeType':'application/json','buffer':curve_backup.encode()})
  page.wait_for_function("document.querySelector('.workshop-status')?.textContent.includes('Curva validada. Pulsa Guardar para restaurar')")
  page.locator('[data-save]').click()
  assert 'Curva restaurada desde la copia de seguridad' in page.locator('.workshop-status').inner_text()
  saved_curve=page.evaluate("JSON.parse(localStorage.getItem('plegar-curve-v1'))")
  assert saved_curve["input"]["name"]=="Curva recuperada"
  assert saved_curve["model"]=="POLIGONAL_IDEALIZADO"
  assert saved_curve["physicallyValidated"] is False and saved_curve["cncApproved"] is False
  assert len(saved_curve["limitations"])>=3
  assert "No simula deformación plástica" in saved_curve["note"]
  page.locator('[data-curve-form] [name=material]').fill('=CMD()')
  page.locator('[data-curve-form] [name=punch]').fill('@SUM(A1:A2)')
  page.locator('[data-curve-form] [name=die]').fill('-1+2')
  with page.expect_download() as csv_download:
   page.locator('[data-csv]').click()
  csv_path=Path(csv_download.value.path())
  csv_text=csv_path.read_text(encoding='utf-8-sig')
  for field in ['Punzón','Matriz','Longitud de plegado mm','Paso entre golpes mm','Validación física','Autorización CNC','Avisos geométricos','Curva recuperada']:
   assert field in csv_text,field
  assert 'POLIGONAL_IDEALIZADO' in csv_text
  assert '"\'=CMD()"' in csv_text
  assert '"\'@SUM(A1:A2)"' in csv_text
  assert '"\'-1+2"' in csv_text

  assert not errors,errors[-5:]
  print(f'Calculadora, Proyectos, Agenda, Producción, lotes de útiles y Curva: OK {w}x{h}',flush=True)
  context.close()
 browser.close()
