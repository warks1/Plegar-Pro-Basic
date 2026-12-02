/* Plegar Pro Plus · Seguimiento de producción basado en los trabajos reales de Agenda.
   Guardado local, sin comunicación CNC ni órdenes ficticias. */
(function(root,factory){
 const api=factory(typeof module==='object'&&module.exports?require('./agenda-core.js'):root.PlegarAgendaCore);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PlegarProduction=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(Agenda){
 'use strict';
 const KEY='plegar-agenda-v1', statuses=Agenda.STATUSES,keys=Object.keys(statuses);
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let host=null,clean=null;
 function destroy(){if(clean)clean();clean=null;if(host)host.classList.remove('module-workshop');host=null;}
 function mount(target){
  destroy();host=target;
  host.classList.remove('module-editor','module-forming','module-piece3d');
  host.classList.add('module-workshop');
  host.innerHTML='<p class="workshop-status" role="status" aria-live="polite"></p><section><h3>Órdenes de trabajo · estado de fabricación</h3><p>Seguimiento de trabajos guardados en Agenda. No transmite datos a ninguna máquina ni genera CNC.</p><div class="workshop-actions"><button type="button" data-screen="Agenda">Abrir Agenda / crear trabajo</button><button type="button" data-production-refresh>Actualizar</button></div><div class="workshop-fields"><label>Estado<select data-production-filter><option value="all">Todos</option>'+keys.map(k=>'<option value="'+k+'">'+esc(statuses[k])+'</option>').join('')+'</select></label><label>Buscar trabajo, operario o proyecto<input type="search" data-production-search placeholder="Buscar…"></label></div><div data-production-summary aria-live="polite"></div><div data-production-list></div></section><section class="tooling-batch-section"><h3>Preparación de útiles por lote</h3><p>Agrupa órdenes que comparten exactamente punzón y matriz para reducir preparaciones. No altera la secuencia de plegado ni valida compatibilidad física.</p><form data-tooling-form><div class="workshop-fields"><label>Punzón actualmente montado<input data-tooling-current-punch placeholder="ID exacto (opcional)"></label><label>Matriz actualmente montada<input data-tooling-current-die placeholder="ID exacto (opcional)"></label><label>Tiempo medido por cambio (s)<input type="number" min="0" step="any" data-tooling-seconds placeholder="Sin medir"></label></div><div data-tooling-rows><div class="workshop-fields" data-tooling-row><label>Trabajo<input data-tooling-name placeholder="Nombre del trabajo"></label><label>Cantidad<input type="number" min="1" step="1" value="1" data-tooling-quantity></label><label>Punzón · ID exacto<input data-tooling-punch required></label><label>Matriz · ID exacto<input data-tooling-die required></label><div class="wide workshop-actions"><button type="button" data-tooling-remove>Quitar fila</button></div></div></div><div class="workshop-actions"><button type="button" data-tooling-add>Añadir trabajo</button><button type="submit">Calcular preparación</button></div></form><div data-tooling-result aria-live="polite"></div></section>';
  const say=(message,error=false)=>{const el=host.querySelector('.workshop-status');el.textContent=message;el.classList.toggle('error',error);};
  let rows=[],safe=false;
  function load(){
   try{const raw=localStorage.getItem(KEY);rows=raw?Agenda.importJSON(raw):[];say('');return true;}
   catch(e){rows=[];say('No se ha podido leer Agenda; no se sobrescribirán datos: '+e.message,true);return false;}
  }
  function render(){
   const counts=Object.fromEntries(keys.map(k=>[k,rows.filter(t=>t.status===k).length]));
   host.querySelector('[data-production-summary]').innerHTML='<p><strong>'+rows.length+' trabajos reales</strong> · '+keys.map(k=>esc(statuses[k])+': '+counts[k]).join(' · ')+'</p>';
   const filter=host.querySelector('[data-production-filter]').value;
   const q=host.querySelector('[data-production-search]').value.trim().toLocaleLowerCase('es');
   const found=Agenda.order(rows.filter(t=>(filter==='all'||filter===t.status)&&(!q||[t.title,t.project,t.operator,t.notes].some(x=>x.toLocaleLowerCase('es').includes(q)))));
   host.querySelector('[data-production-list]').innerHTML=found.map(t=>'<article class="workshop-task"><strong>'+esc(t.title)+'</strong><p>'+esc(t.date)+' · '+esc(t.time)+' · '+t.duration+' minutos</p><p>Proyecto: '+esc(t.project||'Sin vincular')+' · Operario: '+esc(t.operator||'Sin asignar')+'</p><p class="workshop-notes">'+esc(t.notes)+'</p><label>Estado<select data-production-id="'+esc(t.id)+'" '+(!safe?'disabled':'')+'>'+keys.map(k=>'<option value="'+k+'" '+(t.status===k?'selected':'')+'>'+esc(statuses[k])+'</option>').join('')+'</select></label></article>').join('')||'<p>No hay trabajos para este filtro. Crea uno en Agenda.</p>';
  }
  function onInput(e){if(e.target.matches('[data-production-search]'))render();}
  function onChange(e){
   if(e.target.matches('[data-production-filter]')){render();return;}
   const el=e.target.closest('[data-production-id]');if(!el)return;
   if(!safe){say('No se modificarán los datos de Agenda.',true);return;}
   const task=rows.find(t=>t.id===el.dataset.productionId);if(!task)return;
   try{const next=Agenda.upsert(rows,{...task,status:el.value});localStorage.setItem(KEY,Agenda.exportJSON(next));rows=next;say('Estado guardado: '+task.title);render();}
   catch(error){say('No se pudo guardar: '+error.message,true);render();}
  }
  function onClick(e){
   if(e.target.closest('[data-production-refresh]')){safe=load();render();return;}
   if(e.target.closest('[data-tooling-add]')){
    const rows=host.querySelector('[data-tooling-rows]'),source=rows.querySelector('[data-tooling-row]'),copy=source.cloneNode(true);
    copy.querySelectorAll('input').forEach(input=>{if(input.hasAttribute('data-tooling-quantity'))input.value='1';else input.value='';});
    rows.appendChild(copy);return;
   }
   if(e.target.closest('[data-tooling-remove]')){
    const rows=host.querySelectorAll('[data-tooling-row]');
    if(rows.length>1)e.target.closest('[data-tooling-row]').remove();
    else rows[0].querySelectorAll('input').forEach(input=>{if(input.hasAttribute('data-tooling-quantity'))input.value='1';else input.value='';});
   }
  }
  function onToolingSubmit(e){
   if(!e.target.matches('[data-tooling-form]'))return;
   e.preventDefault();
   try{
    const jobs=[...host.querySelectorAll('[data-tooling-row]')].map((row,index)=>{
     const name=row.querySelector('[data-tooling-name]').value.trim();
     const punch=row.querySelector('[data-tooling-punch]').value.trim();
     const die=row.querySelector('[data-tooling-die]').value.trim();
     const quantity=Number(row.querySelector('[data-tooling-quantity]').value);
     if(!name&&!punch&&!die)return null;
     return {id:String(index+1),name,quantity,setup:{punch,die}};
    }).filter(Boolean);
    const cp=host.querySelector('[data-tooling-current-punch]').value.trim();
    const cd=host.querySelector('[data-tooling-current-die]').value.trim();
    if(Boolean(cp)!==Boolean(cd))throw Error('Indica tanto el punzón como la matriz actuales, o deja ambos vacíos.');
    const secondsText=host.querySelector('[data-tooling-seconds]').value;
    const options={};
    if(cp&&cd)options.currentSetup={punch:cp,die:cd};
    if(secondsText!=='')options.measuredToolChangeSeconds=Number(secondsText);
    const plan=window.PlegarToolingOptimizer.optimize(jobs,options);
    host.querySelector('[data-tooling-result]').innerHTML=window.PlegarToolingOptimizer.html(plan);
    say('Preparación agrupada calculada. Confirma los útiles reales antes de preparar la máquina.');
   }catch(error){host.querySelector('[data-tooling-result]').textContent=error.message;say(error.message,true);}
  }
  target.addEventListener('input',onInput);target.addEventListener('change',onChange);target.addEventListener('click',onClick);target.addEventListener('submit',onToolingSubmit);
  clean=()=>{target.removeEventListener('input',onInput);target.removeEventListener('change',onChange);target.removeEventListener('click',onClick);target.removeEventListener('submit',onToolingSubmit);};
  safe=load();render();
 }
 return {mount,destroy};
});