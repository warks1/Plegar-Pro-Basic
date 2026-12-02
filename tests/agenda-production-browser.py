from pathlib import Path
from playwright.sync_api import sync_playwright
import json
import shutil

ROOT=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=["--no-sandbox","--disable-dev-shm-usage"],**({"channel":"chrome"} if shutil.which("google-chrome") else {}))
    page=browser.new_page(viewport={"width":1280,"height":900})
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.set_content('<main id="agenda"></main><main id="production"></main>')
    page.evaluate("""() => {const store=new Map();window.__storageFailWrites=false;Object.defineProperty(window,"localStorage",{configurable:true,value:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>{if(window.__storageFailWrites)throw new Error("cuota simulada");store.set(k,String(v))},removeItem:k=>store.delete(k)}})}""")
    for asset in ("agenda-core.js","curve-core.js","tooling-optimizer.js","workshop-modules.js","production-view.js"):
        page.add_script_tag(path=str(ROOT/asset))

    page.evaluate("window.PlegarWorkshop.agenda(document.querySelector('#agenda'),[{name:'Proyecto A'}])")
    assert page.locator("#agenda .workshop-status[role=status][aria-live=polite]").count()==1
    assert page.locator("#agenda [data-agenda-form] input, #agenda [data-agenda-form] select, #agenda [data-agenda-form] textarea").evaluate_all("els=>els.every(el=>!!el.closest('label'))")
    form=page.locator("[data-agenda-form]")
    form.locator("[name=title]").fill("Trabajo Alfa")
    form.locator("[name=date]").fill("2028-05-10")
    form.locator("[name=time]").fill("08:00")
    form.locator("[name=duration]").fill("90")
    form.locator("[name=project]").fill("Proyecto A")
    form.locator("[name=operator]").fill("Ana")
    form.locator("button[type=submit]").click()
    count=page.locator("[data-tasks] .workshop-task").count()
    assert count==1, f"Alta inicial fallida: count={count}; status={page.locator('.workshop-status').inner_text()}; errors={errors}; values={form.locator('input').evaluate_all('els=>els.map(e=>[e.name,e.value,e.validity.valid])')}"
    page.locator("[data-new]").click()

    form.locator("[name=title]").fill("Trabajo Beta")
    form.locator("[name=date]").fill("2028-05-10")
    form.locator("[name=time]").fill("09:00")
    form.locator("[name=operator]").fill("Ana")
    form.locator("button[type=submit]").click()
    assert "Coincide en horario con: Trabajo Alfa" in page.locator(".workshop-status").inner_text()
    page.locator("[data-new]").click()

    form.locator("[name=title]").fill("Trabajo sin asignar")
    form.locator("[name=date]").fill("2028-05-10")
    form.locator("[name=time]").fill("08:30")
    form.locator("[name=operator]").fill("")
    form.locator("button[type=submit]").click()
    assert "Coincide en horario" not in page.locator(".workshop-status").inner_text()

    filters=page.locator("[data-filters]")
    filters.locator("[name=q]").fill("beta")
    assert page.locator("[data-tasks] .workshop-task").count()==1
    assert "Trabajo Beta" in page.locator("[data-tasks]").inner_text()
    filters.locator("[name=q]").fill("")

    beta=page.locator("[data-tasks] .workshop-task").filter(has_text="Trabajo Beta")
    beta.locator("[data-edit]").click()
    form.locator("[name=title]").fill("Trabajo Beta editado")
    form.locator("button[type=submit]").click()
    assert "Trabajo Beta editado" in page.locator("[data-tasks]").inner_text()

    edited=page.locator("[data-tasks] .workshop-task").filter(has_text="Trabajo Beta editado")
    edited.locator("[data-toggle]").click()
    assert "Terminado" in page.locator("[data-tasks]").inner_text()
    edited=page.locator("[data-tasks] .workshop-task").filter(has_text="Trabajo Beta editado")
    edited.locator("[data-delete]").click()
    assert page.locator("[data-tasks]").inner_text().find("Trabajo Beta editado")<0
    page.locator("[data-undo]").click()
    assert "Trabajo Beta editado" in page.locator("[data-tasks]").inner_text()

    with page.expect_download() as download:
        page.locator("[data-export]").click()
    backup_path=ROOT/"agenda-browser-backup.json"
    download.value.save_as(backup_path)
    backup=json.loads(backup_path.read_text())
    assert backup["format"]=="plegar-agenda" and len(backup["tasks"])==3

    page.evaluate("localStorage.setItem('plegar-agenda-v1','{corrupto')")
    page.evaluate("window.PlegarWorkshop.agenda(document.querySelector('#agenda'),[])")
    page.locator("[data-import]").set_input_files(str(backup_path))
    page.wait_for_function("document.querySelector('#agenda .workshop-status').textContent.includes('Agenda recuperada')")
    assert page.locator("[data-tasks] .workshop-task").count()==3
    backup_path.unlink()

    page.evaluate("window.PlegarProduction.mount(document.querySelector('#production'))")
    assert page.locator("#production [data-production-summary][aria-live=polite]").count()==1
    assert page.locator("#production [data-tooling-result][aria-live=polite]").count()==1
    assert page.locator("[data-production-list] .workshop-task").count()==3
    page.locator("[data-production-search]").fill("beta editado")
    assert page.locator("[data-production-list] .workshop-task").count()==1
    page.locator("[data-production-search]").fill("")
    beta=page.locator("[data-production-list] .workshop-task").filter(has_text="Trabajo Beta editado").locator("[data-production-id]")
    beta.select_option("working")
    stored=json.loads(page.evaluate("localStorage.getItem('plegar-agenda-v1')"))
    assert next(t for t in stored["tasks"] if t["title"]=="Trabajo Beta editado")["status"]=="working"

    rows=page.locator("[data-tooling-row]")
    rows.nth(0).locator("[data-tooling-name]").fill("Lote A")
    rows.nth(0).locator("[data-tooling-quantity]").fill("4")
    rows.nth(0).locator("[data-tooling-punch]").fill("P1")
    rows.nth(0).locator("[data-tooling-die]").fill("V16")
    page.locator("[data-tooling-add]").click()
    rows=page.locator("[data-tooling-row]")
    rows.nth(1).locator("[data-tooling-name]").fill("Lote B")
    rows.nth(1).locator("[data-tooling-quantity]").fill("2")
    rows.nth(1).locator("[data-tooling-punch]").fill("P1")
    rows.nth(1).locator("[data-tooling-die]").fill("V16")
    page.locator("[data-tooling-add]").click()
    rows=page.locator("[data-tooling-row]")
    rows.nth(2).locator("[data-tooling-name]").fill("Lote C")
    rows.nth(2).locator("[data-tooling-quantity]").fill("1")
    rows.nth(2).locator("[data-tooling-punch]").fill("P2")
    rows.nth(2).locator("[data-tooling-die]").fill("V24")
    page.locator("[data-tooling-current-punch]").fill("P1")
    page.locator("[data-tooling-current-die]").fill("V16")
    page.locator("[data-tooling-seconds]").fill("35")
    page.locator("[data-tooling-form] button[type=submit]").click()
    result=page.locator("[data-tooling-result]").inner_text()
    assert "2 preparaciones distintas" in result
    assert "35 s según medición" in result
    assert "Lote A × 4" in result and "Lote B × 2" in result and "Lote C × 1" in result
    page.locator("[data-tooling-current-die]").fill("")
    page.locator("[data-tooling-form] button[type=submit]").click()
    assert "Indica tanto el punzón como la matriz actuales" in page.locator("[data-tooling-result]").inner_text()
    page.locator("[data-tooling-remove]").nth(2).click()
    assert page.locator("[data-tooling-row]").count()==2

    page.evaluate("window.PlegarWorkshop.agenda(document.querySelector('#agenda'),[])")
    page.evaluate("window.__storageFailWrites=true")
    page.locator("#agenda [data-new]").click()
    quota_form=page.locator("#agenda [data-agenda-form]")
    quota_form.locator("[name=title]").fill("No debe guardarse")
    quota_form.locator("[name=date]").fill("2028-05-10")
    quota_form.locator("[name=time]").fill("11:00")
    quota_form.locator("[name=duration]").fill("30")
    quota_form.locator("button[type=submit]").click()
    assert "No se ha guardado: cuota simulada" in page.locator("#agenda .workshop-status").inner_text()
    assert page.locator("#agenda [data-tasks] .workshop-task").count()==3
    page.evaluate("window.__storageFailWrites=false")

    page.evaluate("localStorage.setItem('plegar-agenda-v1','{corrupto')")
    page.locator("[data-production-refresh]").click()
    assert page.locator("[data-production-list] [data-production-id]").count()==0
    assert page.locator("#production .workshop-status").inner_text().startswith("No se ha podido leer Agenda")
    assert errors==[],errors
    browser.close()
