const test=require('node:test');const assert=require('node:assert/strict');const C=require('../plans-core');
test('Planos: solo PDF y el formato original estan disponibles',()=>{assert(C.availableFormats('pieza.sldprt').find(f=>f.ext==='sldprt').available);assert(!C.availableFormats('pieza.sldprt').find(f=>f.ext==='step').available);assert(C.availableFormats('foto.jpg').find(f=>f.ext==='pdf').available)});
test('Planos: PDF contiene JPEG y tabla xref',async()=>{const b=await C.pdfWithJpeg(Uint8Array.of(255,216,255,217),120,100).arrayBuffer();const s=Buffer.from(b).toString('latin1');assert(s.startsWith('%PDF-1.4'));assert(s.includes('/Subtype /Image'));assert(s.includes('startxref'));});
test('Planos: ZIP incluye los archivos originales',async()=>{const b=await C.makeZip([{name:'pieza.dxf',data:new Blob(['original'])}]);assert.equal(new Uint8Array(await b.arrayBuffer())[0],80);});


test('Planos: la copia ZIP completa se puede leer y restaura metadatos, originales y carpetas',async()=>{
 const manifest={type:'plegar-pro-planos-backup',version:1,archiveId:'backup-1',
  folders:[{id:'folder-1',name:'Cliente Alfa'}],
  documents:[{id:'plan-1',folderId:'folder-1',name:'Soporte.pdf',originalName:'Soporte.dxf',
   pdfFile:'PDF_plan-1.bin',originalFile:'ORIGINAL_plan-1.bin',created:'2026-12-02T10:00:00.000Z',
   thumbnail:null,svg2d:'<svg></svg>',svg3d:null,profile:{name:'Soporte',angles:[90]},width:750,
   sourcePlanId:'source-1',sourceId:'src-1',importFolder:'Cliente Alfa',pdfKind:'dxf',
   note:'Plano de prueba',bytes:12,mime:'application/dxf'}]};
 const zip=await C.makeZip([
  {name:'PDF_plan-1.bin',data:new Blob(['%PDF-1.4\\n'])},
  {name:'ORIGINAL_plan-1.bin',data:new Blob(['0\\nSECTION\\n'])},
  {name:'PlegarPro-Backup.json',data:new Blob([JSON.stringify(manifest)])}
 ]);
 const restored=C.readPlanBackup(new Uint8Array(await zip.arrayBuffer()));
 assert.equal(restored.archiveId,'backup-1');
 assert.deepEqual(restored.folders,[{id:'folder-1',name:'Cliente Alfa'}]);
 assert.equal(restored.documents.length,1);
 assert.equal(restored.documents[0].name,'Soporte.pdf');
 assert.equal(restored.documents[0].width,750);
 assert.equal(restored.documents[0].profile.name,'Soporte');
 assert.equal(new TextDecoder().decode(restored.documents[0].original),'0\\nSECTION\\n');
});
test('Planos: rechaza rutas peligrosas y archivos PDF ausentes en copias ZIP',async()=>{
 const manifest={type:'plegar-pro-planos-backup',version:1,archiveId:'backup-2',
  folders:[{id:'f',name:'Cliente'}],
  documents:[{id:'p',folderId:'f',name:'P.pdf',originalName:'P.dxf',
   pdfFile:'../escape.pdf',originalFile:'ORIGINAL_p.bin'}]};
 const zip=await C.makeZip([{name:'PlegarPro-Backup.json',data:new Blob([JSON.stringify(manifest)])},
  {name:'ORIGINAL_p.bin',data:new Blob(['dxf'])}]);
 const bytes=new Uint8Array(await zip.arrayBuffer());
 assert.throws(()=>C.readPlanBackup(bytes),/Documento o referencia de carpeta no válida/);
});

test('Planos: ZIP admite 301 entradas para respaldar 150 planos y su manifiesto',async()=>{const files=Array.from({length:301},(_,i)=>({name:'file-'+i+'.bin',data:new Blob(['x'])}));const zip=await C.makeZip(files);const parsed=C.readStoredZip(new Uint8Array(await zip.arrayBuffer()));assert.equal(parsed.size,301);});

test('Planos: rechaza identificadores desmesurados en manifiestos ZIP',async()=>{
 const manifest={type:'plegar-pro-planos-backup',version:1,archiveId:'x'.repeat(129),
  folders:[{id:'f',name:'Cliente'}],documents:[{id:'p',folderId:'f',name:'P.pdf',originalName:'P.dxf',pdfFile:'PDF_p.bin',originalFile:'ORIGINAL_p.bin'}]};
 const zip=await C.makeZip([{name:'PlegarPro-Backup.json',data:new Blob([JSON.stringify(manifest)])}]);
 const bytes=new Uint8Array(await zip.arrayBuffer());
 assert.throws(()=>C.readPlanBackup(bytes),/Estructura de copia Plegar Pro no válida/);
});

test('Planos: copia admite hasta 150 carpetas aunque solo contenga un plano',async()=>{
 const manifest={type:'plegar-pro-planos-backup',version:1,archiveId:'backup-folders',
  folders:Array.from({length:150},(_,i)=>({id:'f'+i,name:'Cliente '+i})),
  documents:[{id:'p',folderId:'f0',name:'P.pdf',originalName:'P.dxf',pdfFile:'PDF_p.bin',originalFile:'ORIGINAL_p.bin'}]};
 const zip=await C.makeZip([{name:'PDF_p.bin',data:new Blob(['%PDF-1.4'])},
  {name:'ORIGINAL_p.bin',data:new Blob(['dxf'])},{name:'PlegarPro-Backup.json',data:new Blob([JSON.stringify(manifest)])}]);
 const backup=C.readPlanBackup(new Uint8Array(await zip.arrayBuffer()));
 assert.equal(backup.folders.length,150);
});
