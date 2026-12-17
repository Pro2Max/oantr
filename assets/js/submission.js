import {el,button,icon,CLASSES,sectionHeading,dossier,normalize,storage,notify,validURL,copyText,download,githubURL,scrollToElement} from './core.js';
import {CONFIG} from './config.js';
import {field,parseNumber} from './form-fields.js';
import {Attachments,createZip,downloadBlob,formatSize} from './attachments.js';
import {DocumentComposer,richMarkdown,renderRich} from './rich-text.js';

export async function submission(main,objects){
  main.append(sectionHeading('Открытый приём материалов','Предложить аномалию','Подготовьте досье в редакторе: оформите текст, добавьте изображения и аудиозаписи. Затем передайте заявку автору проекта через GitHub Issues.'));
  const notice=el('aside',{class:'submission-notice'},icon('file'),el('div',{},el('strong',{},'Перед отправкой'),el('p',{},'Для окончательной отправки потребуется аккаунт GitHub. Заявки публичны и рассматриваются автором проекта. Отправка не гарантирует публикацию. Используйте псевдоним и не указывайте личные данные.')));
  const form=el('form',{class:'submission-form',novalidate:true}),fields={};
  const add=(key,title,opts)=>{const f=field(key,title,opts);fields[key]=f.input;return f.box;};
  const group1=el('fieldset',{},el('legend',{},el('span',{class:'mono'},'01'),'Паспорт объекта'),el('div',{class:'form-grid'},
    add('author','Псевдоним автора',{required:true,max:80,help:'Публичное имя. Не используйте настоящее имя.'}),
    add('name','Название объекта',{required:true,max:150}),
    add('number','Предлагаемый номер',{max:12,help:'Например, Г123 / G123. Буква должна совпадать с классом.'}),
    add('class','Класс опасности',{type:'select',required:true,options:[{value:'',label:'Выберите класс'},...CLASSES.map(c=>({value:c.id,label:c.id+' — '+c.name}))]}),
    add('type','Тип аномалии',{required:true,max:100,help:'Например: предмет, пространство, явление.'})));
  const duplicate=el('p',{class:'number-warning',role:'status','aria-live':'polite',hidden:true});group1.append(duplicate);
  const composerHost=el('div');
  const group2=el('fieldset',{class:'document-fieldset'},el('legend',{},el('span',{class:'mono'},'02'),'Документ заявки'),el('p',{class:'composer-intro'},'Пишите как в текстовом редакторе: выделите фрагмент и примените оформление. Картинку или запись можно вставить в любой раздел с панели, перетащить из папки или вставить из буфера обмена.'),composerHost);
  composerHost.append(
    add('description','Подробное описание',{type:'textarea',required:true,max:20000,help:'Внешний вид, известные сведения и границы наблюдений.'}),
    add('properties','Аномальные свойства',{type:'textarea',required:true,max:12000,help:'Отделяйте установленные свойства от предположений.'}),
    add('safety','Предлагаемые меры безопасности',{type:'textarea',required:true,max:10000}),
    add('history','История обнаружения',{type:'textarea',max:10000}),
    add('extra','Дополнительная информация',{type:'textarea',max:10000}));
  const extraLink=add('media','Дополнительная ссылка на медиаматериалы',{type:'url',max:2000,help:'Необязательно. HTTP/HTTPS. Для вставки медиа прямо в документ используйте панель редактора.'});
  const consent=el('input',{id:'consent',name:'consent',type:'checkbox',required:true});fields.consent=consent;
  const errors=el('div',{class:'form-errors',role:'alert',tabindex:'-1',hidden:true}),status=el('p',{class:'draft-status',role:'status','aria-live':'polite'},'Подготовка локального черновика…');
  const previewBody=el('div',{class:'preview-body'}),preview=el('section',{class:'preview-panel',hidden:true,'aria-label':'Предварительный просмотр'});
  const previewButton=button('Предварительный просмотр',()=>{renderPreview();preview.hidden=false;scrollToElement(preview);},'button secondary','file');
  preview.append(el('div',{class:'section-bar'},el('h2',{},'Предварительный просмотр'),button('Закрыть',()=>{preview.hidden=true;previewButton.focus();},'button secondary','close')),el('p',{class:'micro'},'Макет будущего досье. Форматирование и положение медиаматериалов сохранены. Объект ещё не опубликован.'),previewBody);
  const handoff=el('section',{class:'handoff-panel',hidden:true,tabindex:'-1'});
  let composer=null,saving=false;
  const saved=storage.get('submission-draft',null);
  if(saved&&typeof saved==='object')Object.entries(fields).forEach(([k,f])=>{if(f.type==='checkbox')f.checked=saved[k]===true;else if(typeof saved[k]==='string')f.value=saved[k].slice(0,f.maxLength>0?f.maxLength:100);});
  const attachments=new Attachments(()=>save());
  const clear=button('Очистить черновик',async()=>{
    if(!window.confirm('Удалить текст, форматирование и вложения сохранённого черновика?'))return;
    clear.disabled=true;clear.setAttribute('aria-busy','true');
    composer.reset();form.reset();Object.values(fields).forEach(f=>{if(f.type==='checkbox')f.checked=false;else f.value='';});
    await attachments.clear();storage.remove('submission-draft');preview.hidden=true;handoff.hidden=true;errors.hidden=true;status.textContent='Черновик и вложения очищены.';update();clear.disabled=false;clear.removeAttribute('aria-busy');
  });
  const archiveButton=button('Скачать с файлами',async()=>exportArchive(),'button secondary','download');
  form.append(group1,group2,extraLink,el('div',{class:'attachment-transfer-info'},icon('download'),el('p',{},'Файлы сохраняются на вашем устройстве в браузере. GitHub не получает их автоматически. Перед отправкой можно скачать заявку с вложениями одним ZIP-архивом.')),el('label',{class:'checkbox-line consent-line'},consent,el('span',{},'Подтверждаю авторство предложенного материала и согласие на его публичное размещение в заявке и возможную публикацию во вселенной ОАНТР.')),errors,el('div',{class:'form-actions'},el('button',{class:'button',type:'submit'},'Подготовить заявку'),previewButton,archiveButton),el('div',{class:'draft-bar'},status,clear));
  main.append(notice,form,preview,handoff);
  await attachments.open();await attachments.restore(Array.isArray(saved?.attachments)?saved.attachments:[]);
  composer=new DocumentComposer({fields,host:composerHost,attachments,initial:saved?.rich&&typeof saved.rich==='object'?saved.rich:{},onchange:save});
  form.dataset.ready='true';
  status.textContent=saved?'Черновик восстановлен: текст, оформление и доступные вложения.':'Черновик сохраняется в этом браузере: текст, оформление и вложения.';
  if(attachments.hasUnsaved())status.textContent='Некоторые файлы недоступны после восстановления. Добавьте их заново или используйте сохранённый ZIP.';
  function values(){return Object.fromEntries(Object.entries(fields).map(([k,f])=>[k,f.type==='checkbox'?f.checked:f.value.trim()]));}
  function rich(){return composer?.export()||{};}
  function referenced(){const ids=new Set(),walk=(node,depth=0)=>{if(!node||depth>24)return;if(node.type==='media')ids.add(node.id);if(Array.isArray(node.content))node.content.forEach(n=>walk(n,depth+1));};Object.values(rich()).forEach(nodes=>nodes.forEach(n=>walk(n)));return [...ids].map(id=>attachments.get(id)).filter(Boolean);}
  function toObject(){
    const v=values(),n=parseNumber(v.number,v.class||'Г'),content=rich();
    const sections=[['description','Описание'],['properties','Установленные свойства'],['safety','Меры безопасности'],['history','История обнаружения'],['extra','Дополнительная информация']].filter(([k])=>v[k]||content[k]?.some(node=>node.type==='media')).map(([key,title])=>({id:key,title,rich:content[key]||[]}));
    if(v.media)sections.push({id:'media-link',title:'Дополнительные материалы',paragraphs:[v.media]});
    return {id:n?.id||'G000',number:n?.number||'Номер не указан',name:v.name||'Название объекта',class:v.class||'Г',type:v.type||'Тип не указан',author:v.author,summary:v.description.split('\n')[0]?.slice(0,300)||'Описание будет добавлено автором заявки.',sections,media:[]};
  }
  function renderPreview(){previewBody.replaceChildren(dossier(toObject(),{preview:true,richRenderer:nodes=>{const holder=el('div',{class:'rich-content'});holder.append(renderRichPreview(nodes));return holder;}}));}
  // Один whitelist-рендерер используется в редакторе, предпросмотре и выгрузке.
  function renderRichPreview(nodes){return renderRich(nodes,{attachments});}
  function update(){
    const n=parseNumber(fields.number.value,fields.class.value||'Г'),match=fields.number.value&&n&&objects.find(o=>normalize(o.id)===normalize(n.id));duplicate.hidden=!match;duplicate.textContent=match?'Номер '+match.number+' уже занят объектом «'+match.name+'». Предложите другой номер или оставьте поле пустым.':'';
    if(!preview.hidden)renderPreview();
  }
  function save(){
    if(!composer||saving)return;saving=true;
    const state={...values(),version:2,rich:rich(),attachments:attachments.metadata()};
    const ok=storage.set('submission-draft',state),used=referenced();
    status.textContent=!ok?'Браузер не разрешает сохранение. Скачайте ZIP перед закрытием страницы.':attachments.hasUnsaved()?'Текст и оформление сохранены. Часть файлов доступна только в этой вкладке — скачайте ZIP.':'Черновик сохранён: текст, оформление'+(used.length?' и '+used.length+' влож. ('+formatSize(used.reduce((n,e)=>n+(e.size||0),0))+')':'.');
    handoff.hidden=true;update();saving=false;
  }
  form.addEventListener('input',event=>{if(!event.target.closest('.document-composer'))save();});form.addEventListener('change',event=>{if(!event.target.closest('.document-composer'))save();});update();
  function markdown({portable=false}={}){
    const v=values(),obj=toObject(),content=rich();
    const meta=[['Автор',v.author],['Название объекта',v.name],['Предлагаемый номер',v.number?obj.number:'Не предложен; '+obj.number+' — обозначение заявки'],['Предлагаемый класс опасности',v.class],['Тип аномалии',v.type]];
    let body='# Заявка на добавление аномалии\n\n'+meta.filter(([,t])=>t).map(([h,t])=>'## '+h+'\n\n'+t).join('\n\n');
    for(const [key,title] of [['description','Описание'],['properties','Аномальные свойства'],['safety','Предлагаемые меры безопасности'],['history','История обнаружения'],['extra','Дополнительная информация']]){const text=richMarkdown(content[key]||[],attachments,{portable});if(text)body+='\n\n## '+title+'\n\n'+text;}
    if(v.media)body+='\n\n## Дополнительная ссылка\n\n'+v.media;
    if(!portable&&referenced().some(e=>!e.remote))body+='\n\n## Вложения\n\nЛокальные файлы ещё не загружены на GitHub. Прикрепите изображения к описанию Issue, аудио — к комментарию после создания Issue; либо приложите ZIP с заявкой и файлами.\n\n'+referenced().filter(e=>!e.remote).map(e=>'- '+e.name+' ('+formatSize(e.size||0)+')').join('\n');
    return body+'\n\n---\n\n- [x] Подтверждаю авторство и согласие на публичное размещение материала.\n- [x] Понимаю, что заявку рассматривает автор проекта и публикация не гарантируется.\n';
  }
  async function exportArchive(){
    const used=referenced();if(used.some(e=>e.missing)){notify('Не все файлы доступны. Добавьте отсутствующие вложения заново перед скачиванием.');return;}
    archiveButton.disabled=true;archiveButton.setAttribute('aria-busy','true');
    try{
      const state={...values(),version:2,rich:rich(),attachments:used.map(({file,url,...e})=>({...e,...(e.remote?{url}:{path:'attachments/'+e.id+'-'+e.name})}))};
      const files=[{name:'application.md',data:markdown({portable:true})},{name:'github-issue.md',data:markdown()},{name:'draft.json',data:JSON.stringify(state,null,2)+'\n'},{name:'README.txt',data:'Заявка ОАНТР\n\napplication.md — документ с относительными ссылками на вложения.\ngithub-issue.md — текст для вставки в GitHub Issues.\ndraft.json — текст и форматирование в открытом JSON-формате.\nattachments/ — оригинальные выбранные файлы.\n\nНа GitHub создайте заявку и прикрепите изображения. Аудиофайлы можно приложить в комментарии после создания Issue, либо приложить ZIP целиком. Ничего не отправлено автоматически.\n'}];
      used.filter(e=>!e.remote&&e.file).forEach(e=>files.push({name:'attachments/'+e.id+'-'+e.name,data:e.file}));
      downloadBlob('oantr-application-'+toObject().id+'.zip',await createZip(files));notify('ZIP скачан. В нём находятся текст заявки, оформление и оригиналы вложений.');
    }catch{notify('Не удалось собрать архив. Попробуйте уменьшить объём вложений.');}finally{archiveButton.disabled=false;archiveButton.removeAttribute('aria-busy');}
  }
  form.addEventListener('submit',event=>{
    event.preventDefault();composer.sync(false);const v=values(),messages=[];
    for(const [key,f] of Object.entries(fields)){
      const invalid=f.required&&(f.type==='checkbox'?!f.checked:!f.value.trim());f.setAttribute('aria-invalid',String(invalid));const target=composer.editors.get(key)||f;target.setAttribute('aria-invalid',String(invalid));
      if(invalid)messages.push({key,text:key==='consent'?'Подтвердите авторство и согласие на публикацию.':'Заполните поле «'+(target.getAttribute('aria-label')||f.closest('.field')?.querySelector('label')?.textContent.replace(/ \*$/,''))+'».'});
      if(f.maxLength>0&&f.value.length>f.maxLength)messages.push({key,text:'Превышен допустимый объём поля «'+(target.getAttribute('aria-label')||f.name)+'».'});
    }
    const n=parseNumber(v.number,v.class||'Г');if(!n)messages.push({key:'number',text:'Укажите номер в формате Г123 / G123 или оставьте поле пустым.'});else if(v.number&&v.class&&n.classification!==v.class)messages.push({key:'number',text:'Буква номера должна соответствовать выбранному классу опасности.'});
    if(v.media&&!validURL(v.media))messages.push({key:'media',text:'Ссылка на медиаматериалы должна начинаться с https:// или http://.'});
    if(referenced().some(e=>e.missing))messages.push({key:'description',text:'Один из вложенных файлов недоступен. Добавьте файл заново или удалите его из документа.'});
    if(messages.length){errors.replaceChildren(el('strong',{},'Проверьте заявку'),el('ul',{},messages.map(m=>el('li',{},button(m.text,()=>composer.focusField(m.key),'error-link')))));errors.hidden=false;errors.focus();return;}
    errors.hidden=true;save();const obj=toObject(),body=markdown(),title='[ЗАЯВКА] '+obj.number+' — '+v.name,url=new URL(githubURL());url.searchParams.set('title',title);url.searchParams.set('body',body);
    const long=url.href.length>CONFIG.issueURLLimit;if(long)url.searchParams.delete('body');
    const text=long?'Заявка слишком длинная для безопасной передачи через URL. Нажмите «Скопировать Markdown» или скачайте файл. Затем откройте GitHub и вставьте весь текст в поле описания Issue перед окончательной отправкой.':'Название и текст будут подставлены на странице GitHub. Проверьте их перед окончательной отправкой. Если текст не подставится, скопируйте Markdown и вставьте его в описание вручную.';
    handoff.replaceChildren(el('p',{class:'eyebrow'},'Следующий шаг / GitHub'),el('h2',{},'Заявка подготовлена'),el('p',{},text),referenced().some(e=>!e.remote)&&el('div',{class:'attachment-transfer-info'},icon('warning'),el('div',{},el('strong',{},'Осталось прикрепить файлы'),el('p',{},'Изображения добавьте в описание Issue на GitHub. Аудио можно прикрепить в комментарии после создания Issue; также можно приложить ZIP целиком. Файлы с вашего устройства через URL не передаются.'),el('ul',{},referenced().filter(e=>!e.remote).map(e=>el('li',{},e.name+' · '+formatSize(e.size||0)))))),el('p',{class:'warning-note'},'Заявка ещё не отправлена. Черновик и файлы остаются в браузере.'),el('p',{class:'micro'},'GitHub отображает поддерживаемое им форматирование Markdown. Полный макет и все вложения сохраняются в ZIP.'),el('div',{class:'button-row'},el('a',{href:url.href,target:'_blank',rel:'noopener noreferrer',class:'button',id:'github-continue'},'Продолжить в GitHub'),button('Скопировать Markdown',async()=>notify(await copyText(body)?'Текст скопирован. Вставьте его в описание Issue на GitHub.':'Копирование недоступно. Скачайте Markdown и перенесите текст вручную.'),'button secondary','copy'),button('Скачать Markdown',()=>download('oantr-application-'+obj.id+'.md',body,'text/markdown'),'button secondary','download'),button('Скачать ZIP с файлами',exportArchive,'button secondary','download')),el('details',{},el('summary',{},'Посмотреть текст Markdown'),el('pre',{class:'markdown-preview'},body)));
    handoff.hidden=false;handoff.focus();scrollToElement(handoff);
  });
}
