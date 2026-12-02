"""Comprueba la pantalla aprobada de Plegar Pro Plus en móvil, tablet y escritorio."""
from pathlib import Path
import re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text(encoding='utf-8')
html=re.sub(r'<script src="[^"]+" defer></script>','',html)
html=re.sub(r'<link rel="stylesheet"[^>]+>','',html)
css=(root/'styles.css').read_text(encoding='utf-8')+'\n'+(root/'splash.css').read_text(encoding='utf-8')
script=(root/'splash.js').read_text(encoding='utf-8')
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,height in [(1440,900),(1920,1080),(820,1180),(1024,768),(390,844),(320,568),(375,812),(844,390),(667,375)]:
  page=browser.new_page(viewport={'width':width,'height':height})
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.set_content(html,wait_until='load')
  page.add_style_tag(content=css)
  page.evaluate(script)
  assert page.locator('#startup-splash').is_visible(),(width,height,'splash')
  assert page.locator('.pp-splash-art').count()==1
  assert page.locator('.pp-splash-hero').count()==1
  assert page.locator('#startup-meter').is_visible()
  assert page.locator('#startup-value').is_visible()
  for selector in ['.pp-splash-shell','.pp-splash-art','.pp-splash-copy','.pp-splash-progress-row']:
   box=page.locator(selector).bounding_box()
   assert box and box['width']>10 and box['height']>5,(width,height,selector,box)
   assert box['x']>=-2 and box['x']+box['width']<=width+3,(width,height,selector,box)
  splash=page.locator('#startup-splash').bounding_box()
  assert splash and abs(splash['x'])<=1 and abs(splash['y'])<=1,(width,height,splash)
  assert abs(splash['width']-width)<=2 and abs(splash['height']-height)<=2,(width,height,splash)
  assert not errors,(width,height,errors)
  print(f'OK pantalla aprobada {width}x{height}')
  page.close()
 browser.close()
