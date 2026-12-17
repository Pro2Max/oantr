import {el,link,button,icon,CLASSES,sectionHeading,dossier,normalize,storage,notify,validURL,copyText,download,githubURL,scrollToElement} from './core.js';
import {CONFIG} from './config.js';

export const classLetters={'А':'A','Б':'B','В':'V','Г':'G','Д':'D'};
export function parseNumber(value,classification){
  const normal=normalize(value).toUpperCase();
  if(!normal)return {id:classLetters[classification]+'000',number:classification+'000',empty:true};
  const match=normal.match(/^([ABVGD])(\d{3,6})$/);if(!match)return null;
  const letter=Object.keys(classLetters).find(k=>classLetters[k]===match[1]);
  return {id:normal,number:letter+match[2],classification:letter};
}
export function field(name,title,{type='text',required=false,max=200,help='',options=[],value='',rows=5}={}){
  const id='field-'+name;
  const input=type==='textarea'?el('textarea',{id,name,rows,maxlength:max,required},value):type==='select'?el('select',{id,name,required},options.map(o=>el('option',{value:typeof o==='string'?o:o.value},typeof o==='string'?o:o.label))):el('input',{type,id,name,maxlength:max,required,value,autocomplete:'off'});
  if(type==='select'&&value)input.value=value;
  const helpID=id+'-help',counterID=id+'-counter';
  const counter=el('span',{id:counterID,class:'field-count mono'},String(input.value.length)+' / '+max);
  const box=el('div',{class:'field'+(type==='textarea'?' field-wide':'')},el('label',{for:id},title,required?el('span',{class:'required','aria-hidden':'true'},' *'):el('span',{class:'optional'},' · необязательно')),input);
  if(type!=='select')input.addEventListener('input',()=>counter.textContent=input.value.length+' / '+max);
  if(help||type==='textarea')box.append(el('div',{class:'field-help'},help&&el('span',{id:helpID},help),type==='textarea'&&counter));
  if(help)input.setAttribute('aria-describedby',helpID);
  if(type==='textarea')input.setAttribute('aria-describedby',[help&&helpID,counterID].filter(Boolean).join(' '));
  return {box,input};
}
export function submission(main,objects){
  main.append(sectionHeading('Открытый приём материалов','Предложить аномалию','Добавьте собственную историю во вселенную ОАНТР. Сначала подготовьте досье, затем передайте его автору проекта через GitHub Issues.'));
  const notices=el('aside',{class:'submission-notice'},icon('file'),el('div',{},el('strong',{},'Перед отправкой'),el('p',{},'Для окончательной отправки потребуется аккаунт GitHub. Заявки публичны и рассматриваются автором проекта. Отправка не гарантирует публикацию. Не указывайте личные данные — достаточно псевдонима.')));
  const form=el('form',{class:'submission-form',novalidate:true});
  const fields={};
  function add(name,title,opts){const f=field(name,title,opts);fields[name]=f.input;return f.box;}
  const group1=el('fieldset',{},el('legend',{},el('span',{class:'mono'},'01'),'Основные сведения'),el('div',{class:'form-grid'},
    add('author','Псевдоним автора',{required:true,max:80,help:'Публичное имя. Не используйте настоящее имя.'}),
    add('name','Название объекта',{required:true,max:150}),
    add('number','Предлагаемый номер',{max:12,help:'Например, Г123 или G123. Буква должна совпадать с классом.'}),
    add('class','Класс опасности',{type:'select',required:true,options:[{value:'',label:'Выберите класс'},...CLASSES.map(c=>({value:c.id,label:c.id+' — '+c.name}))]}),
    add('type','Тип аномалии',{required:true,max:100,help:'Например: предмет, пространство, явление.'})));
  const duplicate=el('p',{class:'number-warning',role:'status','aria-live':'polite',hidden:true});group1.append(duplicate);
  const group2=el('fieldset',{},el('legend',{},el('span',{class:'mono'},'02'),'Содержание досье'),
    add('description','Подробное описание',{type:'textarea',required:true,max:20000,help:'Внешний вид, известные сведения и границы наблюдений.'}),
    add('properties','Аномальные свойства',{type:'textarea',required:true,max:12000,help:'Отделяйте установленные свойства от предположений.'}),
    add('safety','Предлагаемые меры безопасности',{type:'textarea',required:true,max:10000}),
    add('history','История обнаружения',{type:'textarea',max:10000}),
    add('extra','Дополнительная информация',{type:'textarea',max:10000}),
    add('media','Ссылка на иллюстрацию или медиаматериалы',{type:'url',max:2000,help:'Только полный адрес с протоколом https:// или http://. Ссылка будет публичной.'}));
  fields.media.closest('.field').classList.add('field-wide');
  const consent=el('input',{id:'consent',name:'consent',type:'checkbox',required:true});fields.consent=consent;
  const errors=el('div',{class:'form-errors',role:'alert',tabindex:'-1',hidden:true});
  const status=el('p',{class:'draft-status',role:'status','aria-live':'polite'},'Черновик сохраняется в этом браузере.');
  const previewBody=el('div',{class:'preview-body'});
  const preview=el('section',{class:'preview-panel',hidden:true,'aria-label':'Предварительный просмотр'},el('div',{class:'section-bar'},el('h2',{},'Предварительный просмотр'),button('Закрыть',()=>{preview.hidden=true;previewButton.focus();},'button secondary','close')),el('p',{class:'micro'},'Макет будущего досье. Объект ещё не включён в реестр.'),previewBody);
  const previewButton=button('Предварительный просмотр',()=>{previewBody.replaceChildren(dossier(toObject(),{preview:true}));preview.hidden=false;scrollToElement(preview);},'button secondary','file');
  let saved=storage.get('submission-draft',null);
  if(saved&&typeof saved==='object'){
    Object.entries(fields).forEach(([k,f])=>{if(f.type==='checkbox')f.checked=saved[k]===true;else if(typeof saved[k]==='string')f.value=saved[k].slice(0,f.maxLength>0?f.maxLength:100);});
    status.textContent='Черновик восстановлен. Он остаётся в этом браузере до очистки.';
  }
  const clear=button('Очистить черновик',()=>{if(!window.confirm('Удалить сохранённый черновик и очистить форму?'))return;form.reset();Object.values(fields).forEach(f=>{if(f.type==='checkbox')f.checked=false;else f.value='';});storage.remove('submission-draft');saved=null;preview.hidden=true;handoff.hidden=true;errors.hidden=true;status.textContent='Черновик очищен.';update();});
  form.append(group1,group2,el('label',{class:'checkbox-line consent-line'},consent,el('span',{},'Подтверждаю авторство предложенного материала и согласие на его публичное размещение в заявке и возможную публикацию во вселенной ОАНТР.')),errors,el('div',{class:'form-actions'},el('button',{class:'button',type:'submit'},'Подготовить заявку'),previewButton),el('div',{class:'draft-bar'},status,clear));
  const handoff=el('section',{class:'handoff-panel',hidden:true,tabindex:'-1'});
  main.append(notices,form,preview,handoff);
  function values(){return Object.fromEntries(Object.entries(fields).map(([k,f])=>[k,f.type==='checkbox'?f.checked:f.value.trim()]));}
  function paragraphs(value){return value.split(/\n\s*\n/).map(s=>s.trim()).filter(Boolean);}
  function toObject(){const v=values(),n=parseNumber(v.number,v.class||'Г');const sections=[['description','Описание'],['properties','Установленные свойства'],['safety','Меры безопасности'],['history','История обнаружения'],['extra','Дополнительная информация'],['media','Медиаматериалы автора']].filter(([k])=>v[k]).map(([k,title])=>({id:k,title,paragraphs:paragraphs(v[k])}));return {id:n?.id||'G000',number:n?.number||'Номер не указан',name:v.name||'Название объекта',class:v.class||'Г',type:v.type||'Тип не указан',author:v.author,summary:v.description.split(/\n/)[0]?.slice(0,300)||'Описание будет добавлено автором заявки.',sections,media:[]};}
  function update(){
    const n=parseNumber(fields.number.value,fields.class.value||'Г');const match=fields.number.value&&n&&objects.find(o=>normalize(o.id)===normalize(n.id));duplicate.hidden=!match;duplicate.textContent=match?'Номер '+match.number+' уже занят объектом «'+match.name+'». Предложите другой номер или оставьте поле пустым.':'';
    Object.values(fields).forEach(f=>{const count=document.getElementById(f.id+'-counter');if(count)count.textContent=f.value.length+' / '+f.maxLength;});
    if(!preview.hidden)previewBody.replaceChildren(dossier(toObject(),{preview:true}));
  }
  function save(){const ok=storage.set('submission-draft',values());status.textContent=ok?'Черновик сохранён в этом браузере.':'Браузер не разрешает сохранение. Скачайте заявку в Markdown перед закрытием страницы.';handoff.hidden=true;update();}
  form.addEventListener('input',save);form.addEventListener('change',save);update();
  form.addEventListener('submit',e=>{
    e.preventDefault();const v=values(),messages=[];
    Object.entries(fields).forEach(([k,f])=>{const invalid=f.required&&(f.type==='checkbox'?!f.checked:!f.value.trim());f.setAttribute('aria-invalid',String(invalid));if(invalid)messages.push({text:k==='consent'?'Подтвердите авторство и согласие на публикацию.':'Заполните поле «'+f.closest('.field').querySelector('label').textContent.replace(/ \*$/,'')+'».',target:f});});
    const n=parseNumber(v.number,v.class||'Г');
    if(!n)messages.push({text:'Укажите номер в формате Г123 / G123 или оставьте поле пустым.',target:fields.number});
    else if(v.number&&v.class&&n.classification!==v.class)messages.push({text:'Буква номера должна соответствовать выбранному классу опасности.',target:fields.number});
    if(v.media&&!validURL(v.media))messages.push({text:'Ссылка на медиаматериалы должна начинаться с https:// или http://.',target:fields.media});
    for(const f of Object.values(fields))if(f.maxLength>0&&f.value.length>f.maxLength)messages.push({text:'Превышен допустимый объём поля.',target:f});
    if(messages.length){errors.replaceChildren(el('strong',{},'Проверьте заявку'),el('ul',{},messages.map(m=>el('li',{},button(m.text,()=>m.target.focus(),'error-link')))));messages.forEach(m=>m.target.setAttribute('aria-invalid','true'));errors.hidden=false;errors.focus();return;}
    errors.hidden=true;
    const obj=toObject();
    const title='[ЗАЯВКА] '+obj.number+' — '+v.name;
    const sections=[['Автор',v.author],['Название объекта',v.name],['Предлагаемый номер',v.number?obj.number:'Не предложен; '+obj.number+' используется как обозначение заявки'],['Предлагаемый класс опасности',v.class],['Тип аномалии',v.type],['Описание',v.description],['Аномальные свойства',v.properties],['Предлагаемые меры безопасности',v.safety],['История обнаружения',v.history],['Дополнительная информация',v.extra],['Иллюстрации и медиаматериалы',v.media]];
    const markdown='# Заявка на добавление аномалии\n\n'+sections.filter(([,text])=>text).map(([heading,text])=>'## '+heading+'\n\n'+text).join('\n\n')+'\n\n---\n\n- [x] Подтверждаю авторство и согласие на публичное размещение материала.\n- [x] Понимаю, что заявку рассматривает автор проекта и публикация не гарантируется.\n';
    const url=new URL(githubURL());url.searchParams.set('title',title);url.searchParams.set('body',markdown);
    const long=url.href.length>CONFIG.issueURLLimit;if(long)url.searchParams.delete('body');
    const text=long?'Заявка слишком длинная для безопасной передачи через URL. Нажмите «Скопировать Markdown» или скачайте файл. Затем откройте GitHub и вставьте весь текст в поле описания Issue перед окончательной отправкой.':'Название и текст будут подставлены на странице GitHub. Проверьте их и нажмите кнопку создания Issue там. Если GitHub не подставит текст, скопируйте Markdown и вставьте его в описание вручную.';
    handoff.replaceChildren(el('p',{class:'eyebrow'},'Следующий шаг / GitHub'),el('h2',{},'Заявка подготовлена'),el('p',{},text),el('p',{class:'warning-note'},'Заявка ещё не отправлена. Черновик сохранён; переход на GitHub его не удаляет.'),el('div',{class:'button-row'},el('a',{href:url.href,target:'_blank',rel:'noopener noreferrer',class:'button',id:'github-continue'},'Продолжить в GitHub'),button('Скопировать Markdown',async()=>notify(await copyText(markdown)?'Текст скопирован. Вставьте его в описание Issue на GitHub.':'Копирование недоступно. Скачайте Markdown и перенесите текст в GitHub.'),'button secondary','copy'),button('Скачать Markdown',()=>download('oantr-application-'+obj.id+'.md',markdown,'text/markdown'),'button secondary','download')),el('details',{},el('summary',{},'Посмотреть текст Markdown'),el('pre',{class:'markdown-preview'},markdown)));
    handoff.hidden=false;handoff.focus();scrollToElement(handoff);
  });
}
