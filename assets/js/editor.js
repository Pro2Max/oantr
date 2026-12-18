import {el,link,button,sectionHeading,CLASSES,dossier,download,notify,mediaURL,normalize,scrollToElement} from './core.js';
import {field,parseNumber} from './form-fields.js';

export function editor(main,objects,index){
  main.append(sectionHeading('Локальный инструмент / Без доступа к репозиторию','Редактор досье','Заполните документ, проверьте макет и скачайте файлы. Редактор только создаёт локальные JSON-файлы; публикацию выполняет владелец проекта.'),el('p',{class:'note-panel'},'Для добавления понадобятся два файла: досье в data/objects/ и обновлённый data/objects.json. Для изменения существующего досье выберите его ниже. Ничего не записывается в репозиторий автоматически.'));
  const fields={};const form=el('form',{class:'editor-form',novalidate:true});
  const existing=el('select',{'aria-label':'Открыть существующее досье'},el('option',{value:''},'Новое досье'),objects.map(o=>el('option',{value:o.id},o.number+' — '+o.name)));
  const importInput=el('input',{type:'file',accept:'.json,application/json','aria-label':'Импортировать локальный JSON'});
  const sectionsBox=el('div',{class:'editor-sections'});let sections=[];let originalID='';let originalMedia=[];
  function f(name,title,options){const v=field('editor-'+name,title,options);fields[name]=v.input;return v.box;}
  const mediaBox=el('div',{class:'editor-media'});let mediaRows=[];
  function addSection(value={title:'',paragraphs:[],items:[]}){
    const title=field('section-title-'+crypto.randomUUID(),'Название раздела',{required:true,value:value.title,max:180});
    const paragraphs=field('section-text-'+crypto.randomUUID(),'Текст раздела',{type:'textarea',value:(value.paragraphs||[]).join('\n\n'),max:40000,help:'Разделяйте абзацы пустой строкой. Поле можно оставить пустым, если ниже есть список.'});
    const items=field('section-list-'+crypto.randomUUID(),'Список свойств или наблюдений',{type:'textarea',value:(value.items||[]).join('\n'),max:30000,help:'Один пункт на строку.'});
    const data={title:title.input,paragraphs:paragraphs.input,items:items.input,id:value.id||'section-'+(sections.length+1),emphasis:value.emphasis==='notice'?'notice':null};
    const block=el('fieldset',{class:'editor-section'},el('legend',{},'Раздел документа'),title.box,paragraphs.box,items.box,el('div',{class:'button-row'},button('Выше',()=>{const i=sections.indexOf(data);if(i>0){const previous=sections[i-1];sectionsBox.insertBefore(block,previous.block);[sections[i-1],sections[i]]=[data,previous];}}),button('Ниже',()=>{const i=sections.indexOf(data);if(i<sections.length-1){const next=sections[i+1];sectionsBox.insertBefore(next.block,block);[sections[i],sections[i+1]]=[next,data];}}),button('Удалить раздел',()=>{if(confirm('Удалить этот раздел из редактируемого документа?')){sections=sections.filter(s=>s!==data);block.remove();}})));
    data.block=block;sections.push(data);sectionsBox.append(block);
  }
  function addMedia(value={kind:'audio',title:'',src:'',description:''}){
    const kind=field('media-kind-'+crypto.randomUUID(),'Вид материала',{type:'select',required:true,value:value.kind,options:[{value:'audio',label:'Аудиозапись'},{value:'image',label:'Изображение'},{value:'blocked',label:'Заблокированное изображение'}]});
    const title=field('media-title-'+crypto.randomUUID(),'Заголовок',{required:true,value:value.title,max:200});
    const src=field('media-src-'+crypto.randomUUID(),'Путь к файлу',{value:value.src||'',max:300,help:'assets/audio/record.wav или assets/images/photo.jpg. Латиница, без пробелов.'});
    const desc=field('media-desc-'+crypto.randomUUID(),'Описание / альтернативный текст',{value:value.description||'',max:1000});
    const data={kind:kind.input,title:title.input,src:src.input,description:desc.input};const block=el('fieldset',{},el('legend',{},'Медиаматериал'),kind.box,title.box,src.box,desc.box,button('Удалить материал',()=>{mediaRows=mediaRows.filter(m=>m!==data);block.remove();}));data.block=block;mediaRows.push(data);mediaBox.append(block);
  }
  const errors=el('div',{class:'form-errors',role:'alert',tabindex:'-1',hidden:true});
  const preview=el('section',{class:'preview-panel',hidden:true},el('h2',{},'Предварительный просмотр'));const previewBody=el('div');preview.append(previewBody);
  const exportBox=el('section',{class:'handoff-panel',hidden:true});
  form.append(el('div',{class:'editor-load'},el('label',{},'Открыть из реестра',existing),el('label',{},'Или импортировать JSON-файл',importInput)),el('fieldset',{},el('legend',{},'Паспорт объекта'),el('div',{class:'form-grid'},f('number','Номер объекта',{required:true,help:'Кириллица или латиница: А108 / A108.',max:12}),f('name','Название',{required:true,max:150}),f('class','Класс опасности',{type:'select',required:true,options:CLASSES.map(c=>({value:c.id,label:c.id+' — '+c.name}))}),f('type','Тип аномалии',{required:true,max:100}),f('author','Автор материала',{max:80})),f('summary','Краткое описание для реестра',{type:'textarea',required:true,max:600,rows:3})),el('h2',{},'Разделы досье'),sectionsBox,button('Добавить раздел',()=>addSection()),el('h2',{},'Медиаматериалы'),mediaBox,button('Добавить медиаматериал',()=>addMedia()),errors,el('div',{class:'form-actions'},el('button',{class:'button',type:'submit'},'Проверить и подготовить файлы'),button('Предварительный просмотр',()=>{previewBody.replaceChildren(dossier(build(),{preview:true}));preview.hidden=false;scrollToElement(preview);},'button secondary','file')));
  main.append(form,preview,exportBox);addSection({id:'description',title:'Описание',paragraphs:[],items:[]});addSection({id:'properties',title:'Установленные свойства',paragraphs:[],items:[]});
  function build(){const n=parseNumber(fields.number.value,fields.class.value);return {id:n?.id||'A000',number:n?.number||'А000',name:fields.name.value.trim()||'Название объекта',class:fields.class.value,type:fields.type.value.trim()||'Тип не указан',summary:fields.summary.value.trim(),...(fields.author.value.trim()?{author:fields.author.value.trim()}:{}),sections:sections.map((s,i)=>({id:'section-'+(i+1),title:s.title.value.trim(),...(s.emphasis?{emphasis:s.emphasis}:{}),paragraphs:s.paragraphs.value.split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean),items:s.items.value.split('\n').map(p=>p.trim()).filter(Boolean)})),media:mediaRows.map(m=>({kind:m.kind.value,title:m.title.value.trim(),description:m.description.value.trim(),...(m.kind.value==='blocked'?{}:{src:m.src.value.trim()})}))};}
  function populate(o){originalID=o.id||'';originalMedia=o.media||[];for(const key of ['number','name','class','type','summary','author'])fields[key].value=typeof o[key]==='string'?o[key]:'';sections=[];sectionsBox.replaceChildren();(o.sections||[]).forEach(addSection);mediaRows=[];mediaBox.replaceChildren();originalMedia.forEach(addMedia);preview.hidden=true;exportBox.hidden=true;errors.hidden=true;}
  existing.addEventListener('change',()=>{const o=objects.find(o=>o.id===existing.value);populate(o||{number:'',name:'',class:'А',type:'',summary:'',sections:[{title:'Описание'},{title:'Установленные свойства'}],media:[]});});
  importInput.addEventListener('change',async()=>{try{const file=importInput.files[0];if(!file)return;if(file.size>1024*1024)throw new Error();const o=JSON.parse(await file.text());if(!o.id||!o.number||!o.name||!Array.isArray(o.sections)||!CLASSES.some(c=>c.id===o.class)||o.sections.some(s=>typeof s.title!=='string'||(s.paragraphs&&!Array.isArray(s.paragraphs))||(s.items&&!Array.isArray(s.items)))||(o.media&&!Array.isArray(o.media)))throw new Error();populate(o);existing.value=objects.some(x=>x.id===o.id)?o.id:'';notify('Досье импортировано. Проверьте поля перед экспортом.');}catch{notify('Не удалось импортировать JSON. Проверьте формат досье и размер файла (до 1 МБ).');}});
  form.addEventListener('input',()=>{exportBox.hidden=true;});form.addEventListener('change',()=>{exportBox.hidden=true;});
  form.addEventListener('submit',event=>{
    event.preventDefault();const o=build(),messages=[];const n=parseNumber(fields.number.value,fields.class.value);
    if(!fields.number.value.trim()||!n)messages.push('Укажите номер вида А108 / A108 (от 3 до 6 цифр).');
    if(n&&n.classification!==fields.class.value)messages.push('Буква номера и класс опасности должны совпадать.');
    for(const [key,title] of [['name','название'],['type','тип'],['summary','краткое описание']])if(!fields[key].value.trim())messages.push('Заполните '+title+'.');
    if(objects.some(x=>normalize(x.id)===normalize(o.id)&&x.id!==originalID))messages.push('Этот номер уже занят другим объектом.');
    if(!o.sections.length||o.sections.some(s=>!s.title||(!s.paragraphs.length&&!s.items.length)))messages.push('Добавьте хотя бы один раздел. В каждом разделе нужны заголовок и текст или список.');
    o.media.forEach(m=>{if(!m.title)messages.push('Укажите заголовок медиаматериала.');if(m.kind!=='blocked'&&!mediaURL(m.src))messages.push('Недопустимый путь к медиаматериалу: используйте assets/audio/ или assets/images/ без пробелов и переходов к родительскому каталогу.');});
    if(!form.checkValidity())messages.push('Проверьте обязательные поля и допустимую длину текста.');
    if(messages.length){errors.replaceChildren(el('strong',{},'Нужно исправить'),el('ul',{},messages.map(m=>el('li',{},m))));errors.hidden=false;errors.focus();return;}
    errors.hidden=true;
    const next=JSON.parse(JSON.stringify(index)),row=next.objects.find(r=>r.id===originalID);const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Moscow'});
    if(row){row.id=o.id;row.file=o.id+'.json';}else next.objects.push({id:o.id,file:o.id+'.json',addedAt:today,order:Math.max(0,...next.objects.map(x=>x.order||0))+1});
    previewBody.replaceChildren(dossier(o,{preview:true}));preview.hidden=false;
    exportBox.replaceChildren(el('h2',{},'Документ готов к сохранению'),el('p',{},'Скачайте оба файла. Поместите '+o.id+'.json в data/objects/, а objects.json — в data/. При переименовании досье удалите прежний файл вручную после проверки. Файлы медиаматериалов скопируйте отдельно по указанным путям.'),el('p',{class:'micro'},'Индекс подготовлен по текущему реестру. Добавляя несколько объектов подряд, каждый раз обновляйте файлы на диске и перезагружайте редактор, чтобы сохранить предыдущие изменения.'),el('div',{class:'button-row'},button('Скачать '+o.id+'.json',()=>download(o.id+'.json',JSON.stringify(o,null,2)+'\n'),'button','download'),button('Скачать objects.json',()=>download('objects.json',JSON.stringify(next,null,2)+'\n'),'button secondary','download')),link('registry.html','Проверить реестр после замены файлов','text-link'));
    exportBox.hidden=false;scrollToElement(exportBox);
  });
}
