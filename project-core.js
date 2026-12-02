/* Núcleo de proyectos locales: validación, migración y copias portables. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.PlegarProjectCore=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const MAX_PROJECTS=500,MAX_BACKUP_CHARS=2*1024*1024;
 const plain=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
 const text=(value,label,max,optional=false)=>{
  if(value===undefined||value===null){if(optional)return '';throw Error(label+' obligatorio.');}
  if(typeof value!=='string')throw Error(label+' debe ser texto.');
  const result=value.trim().slice(0,max);
  if(!result&&!optional)throw Error(label+' obligatorio.');
  return result;
 };
 function hash(value){
  let h=2166136261;
  for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,16777619);}
  return (h>>>0).toString(36);
 }
 function validateProject(source,index=0){
  if(!plain(source))throw Error('Proyecto inválido en posición '+(index+1)+'.');
  const name=text(source.name,'El nombre del proyecto',55);
  const time=source.time??source.createdAt??new Date(0).toISOString();
  if(typeof time!=='string'||!Number.isFinite(Date.parse(time)))throw Error('La fecha del proyecto '+name+' no es válida.');
  const normalizedTime=new Date(time).toISOString();
  const sampleId=text(source.sampleId,'La referencia de ejemplo',80,true);
  const id=source.id===undefined||source.id===null||source.id===''?
   'prj-'+hash([sampleId,normalizedTime,name,index].join('|')):text(source.id,'El identificador del proyecto',80);
  const client=text(source.client,'El cliente',80,true);
  const detail=text(source.detail,'La descripción',200,true);
  const kind=source.kind??(sampleId?'example':'project');
  if(!['example','project','draft'].includes(kind))throw Error('Tipo de proyecto desconocido: '+kind+'.');
  let profile=null;
  if(source.profile!==undefined&&source.profile!==null){
   if(!plain(source.profile))throw Error('El perfil vinculado de '+name+' no es válido.');
   profile=JSON.parse(JSON.stringify(source.profile));
  }
  const width=source.width===undefined||source.width===null?null:source.width;
  if(width!==null&&(!Number.isFinite(width)||width<1||width>5000))throw Error('El ancho del proyecto '+name+' debe estar entre 1 y 5000 mm.');
  if(profile&&width===null)throw Error('El proyecto '+name+' tiene un perfil vinculado sin ancho.');
  return {...source,id,name,client,detail,time:normalizedTime,kind,sampleId:sampleId||undefined,profile,width};
 }
 function validateList(input){
  if(!Array.isArray(input))throw Error('La copia de proyectos debe contener una lista.');
  if(input.length>MAX_PROJECTS)throw Error('La lista supera el máximo de '+MAX_PROJECTS+' proyectos.');
  const list=input.map(validateProject),ids=new Set();
  for(const item of list){if(ids.has(item.id))throw Error('Hay identificadores de proyecto duplicados: '+item.id+'.');ids.add(item.id);}
  return list;
 }
 function exportJSON(input){
  return JSON.stringify({format:'plegar-projects',version:1,exportedAt:new Date().toISOString(),projects:validateList(input)},null,2);
 }
 function importJSON(raw){
  if(typeof raw!=='string'||!raw.trim())throw Error('El archivo de proyectos está vacío.');
  if(raw.length>MAX_BACKUP_CHARS)throw Error('La copia supera el límite de 2 MB.');
  let data;try{data=JSON.parse(raw);}catch{throw Error('El archivo no contiene JSON válido.');}
  if(Array.isArray(data))return validateList(data); // compatibilidad con copias locales anteriores
  if(!plain(data)||data.format!=='plegar-projects'||data.version!==1||!Array.isArray(data.projects))
   throw Error('Formato de copia de proyectos no compatible.');
  return validateList(data.projects);
 }
 return {MAX_PROJECTS,MAX_BACKUP_CHARS,validateProject,validateList,exportJSON,importJSON};
});
