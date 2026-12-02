"""Plegar Pro Plus: verifica que la presentación aprobada no se sustituye por TITANIUM."""
from pathlib import Path
import re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text(encoding='utf-8')
assert 'titanium-splash.js' not in html
assert 'titanium-splash.css' not in html
assert 'splash.js' in html and 'splash.css' in html
assert 'Plegar Pro Plus' in html
html=re.sub(r'<script src="[^"]+" defer></script>','',html)
html=re.sub(r'<link rel="stylesheet"[^>]+>','',html)
css=(root/'styles.css').read_text(encoding='utf-8')+'\n'+(root/'splash.css').read_text(encoding='utf-8')
script=(root/'splash.js').read_text(encoding='utf-8')
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 page=browser.new_page(viewport={'width':390,'height':844})
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content(html,wait_until='load')
 page.add_style_tag(content=css)
 page.evaluate(script)
 assert page.locator('#startup-splash').is_visible()
 assert page.locator('.pp-splash-hero').get_attribute('src')=='assets/splash-composicion-pc.webp'
 assert page.locator('source[media*="portrait"]').get_attribute('srcset')=='assets/splash-composicion-movil.webp'
 assert page.locator('#startup-meter').is_visible()
 assert page.locator('.ti-machine').count()==0
 assert 'PLEGADOX' not in page.locator('#startup-splash').inner_text().upper()
 assert not errors,errors
 print('OK: se conserva la pantalla aprobada de Plegar Pro Plus; TITANIUM no la reemplaza')
 page.close()
 browser.close()
