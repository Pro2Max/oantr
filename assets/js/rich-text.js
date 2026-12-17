import {el,button,icon,validURL,notify,scrollToElement} from './core.js';
import {formatSize} from './attachments.js';

const TAGS={p:'paragraph',div:'paragraph',h1:'heading2',h2:'heading2',h3:'heading3',blockquote:'quote',ul:'ul',ol:'ol',li:'li',strong:'strong',b:'strong',em:'em',i:'em',u:'underline',ins:'underline',s:'strike',strike:'strike',del:'strike',a:'link',br:'break',table:'table',thead:'table-head',tbody:'table-body',tr:'row',td:'cell',th:'header-cell'};
const NODES={paragraph:'p',heading2:'h3',heading3:'h4',quote:'blockquote',ul:'ul',ol:'ol',li:'li',strong:'strong',em:'em',underline:'u',strike:'s',link:'a',break:'br',table:'table','table-head':'thead','table-body':'tbody',row:'tr',cell:'td','header-cell':'th'};
const EDITOR_TAGS={...NODES,heading2:'h2',heading3:'h3'};
const BLOCKED=new Set(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','SVG','MATH','TEMPLATE','NOSCRIPT','INPUT','BUTTON','TEXTAREA','SELECT','IMG','AUDIO','VIDEO']);
const BLOCKS=new Set(['paragraph','heading2','heading3','quote','ul','ol','li','table','row','cell','header-cell']);

export function readRich(root,attachments){
  function read(node,depth=0){
    if(depth>24)return [];
    if(node.nodeType===Node.TEXT_NODE)return node.textContent?[{type:'text',text:node.textContent}]:[];
    if(node.nodeType!==Node.ELEMENT_NODE)return [];
    const id=node.getAttribute('data-attachment-id');
    if(id&&attachments?.get(id))return [{type:'media',id}];
    if(BLOCKED.has(node.tagName))return [];
    let content=[...node.childNodes].flatMap(n=>read(n,depth+1));
    let type=TAGS[node.tagName.toLowerCase()];
    if(node.tagName==='SPAN'){
      const marks=[];if(node.style.fontWeight==='bold'||Number(node.style.fontWeight)>=600)marks.push('strong');if(node.style.fontStyle==='italic')marks.push('em');if(node.style.textDecoration.includes('underline'))marks.push('underline');if(node.style.textDecoration.includes('line-through'))marks.push('strike');
      for(const mark of marks)content=[{type:mark,content}];
    }
    if(!type)return content;
    if(type==='link'){const href=validURL(node.getAttribute('href'));return href?[{type,href,content}]:content;}
    const align=['left','center','right','justify'].includes(node.style.textAlign)?node.style.textAlign:null;
    return [{type,...(type==='break'?{}:{content}),...(align&&BLOCKS.has(type)?{align}:{})}];
  }
  return [...root.childNodes].flatMap(node=>read(node));
}
export function richPlain(nodes){
  const text=(node,depth=0)=>{
    if(!node||depth>24)return '';
    if(node.type==='text')return typeof node.text==='string'?node.text:'';
    if(node.type==='break')return '\n';
    if(node.type==='media')return '';
    const value=(Array.isArray(node.content)?node.content:[]).map(n=>text(n,depth+1)).join('');
    return value+(BLOCKS.has(node.type)?'\n\n':'');
  };
  return (Array.isArray(nodes)?nodes:[]).map(n=>text(n)).join('').replace(/\n{3,}/g,'\n\n').trim();
}
export const plainRich=text=>String(text||'').split(/\n\s*\n/).filter(Boolean).map(text=>({type:'paragraph',content:text.split('\n').flatMap((line,i)=>[...(i?[{type:'break'}]:[]),{type:'text',text:line}])}));
export function renderRich(nodes,{attachments,editing=false}={}){
  const fragment=document.createDocumentFragment();let budget=20000;
  const render=(node,depth=0)=>{
    if(!node||typeof node!=='object'||depth>24||--budget<0)return null;
    if(node.type==='text')return document.createTextNode(typeof node.text==='string'?node.text:'');
    if(node.type==='media'){
      if(!attachments?.get(node.id))return el('p',{class:'attachment-missing'},'Вложение недоступно. Добавьте файл заново.');
      const figure=attachments.render(node.id);
      if(editing){const e=attachments.get(node.id);figure.append(el('div',{class:'media-edit-controls'},el('input',{type:'text',value:e.caption||'',placeholder:'Подпись к материалу',maxlength:500,'aria-label':'Подпись: '+e.name,'data-media-caption':node.id}),el('button',{type:'button',class:'button secondary','data-remove-media':node.id,'aria-label':'Удалить вложение '+e.name},icon('close'),'Удалить')));}
      return figure;
    }
    const tag=(editing?EDITOR_TAGS:NODES)[node.type];if(!tag)return null;
    const attributes={};if(['left','center','right','justify'].includes(node.align))attributes.style='text-align:'+node.align;
    if(node.type==='link'){const href=validURL(node.href);if(href){attributes.href=href;attributes.target='_blank';attributes.rel='noopener noreferrer';}}
    const child=el(tag,attributes);for(const n of (Array.isArray(node.content)?node.content:[]).slice(0,20000)){const next=render(n,depth+1);if(next)child.append(next);}return child;
  };
  for(const node of (Array.isArray(nodes)?nodes:[]).slice(0,20000)){const child=render(node);if(child)fragment.append(child);}return fragment;
}
const escapeMarkdown=text=>String(text).replace(/([\\`*_{}\[\]<>])/g,'\\$1');
export function richMarkdown(nodes,attachments,{portable=false}={}){
  function convert(node,depth=0){
    if(!node||depth>24)return '';
    if(node.type==='text')return escapeMarkdown(node.text||'');
    if(node.type==='break')return '  \n';
    const content=(Array.isArray(node.content)?node.content:[]).map(n=>convert(n,depth+1)).join('');
    switch(node.type){
      case 'strong':return '**'+content+'**';case 'em':return '*'+content+'*';case 'underline':return '<ins>'+content+'</ins>';case 'strike':return '~~'+content+'~~';
      case 'link':{const href=validURL(node.href);return href?'['+content+']('+href.replace(/\(/g,'%28').replace(/\)/g,'%29')+')':content;}
      case 'paragraph':return content+'\n\n';case 'heading2':return '### '+content+'\n\n';case 'heading3':return '#### '+content+'\n\n';
      case 'quote':return content.trim().split('\n').map(s=>'> '+s).join('\n')+'\n\n';
      case 'ul':case 'ol':return (node.content||[]).map((item,i)=>(node.type==='ol'?(i+1)+'. ':'- ')+convert(item,depth+1).trim().replace(/\n/g,'\n  ')).join('\n')+'\n\n';
      case 'li':return content;
      case 'table':{const rows=[];const collect=n=>{if(n.type==='row')rows.push(n);else(n.content||[]).forEach(collect);};collect(node);if(!rows.length)return '';const lines=rows.map(row=>'| '+(row.content||[]).map(cell=>richPlain([cell]).replace(/\|/g,'\\|').replace(/\n/g,' ')).join(' | ')+' |');lines.splice(1,0,'| '+(rows[0].content||[]).map(()=>'---').join(' | ')+' |');return lines.join('\n')+'\n\n';}
      case 'media':{const e=attachments?.get(node.id);if(!e)return '> Вложение недоступно.\n\n';const label=escapeMarkdown(e.caption||e.name);if(e.remote)return (e.kind==='image'?'!['+label+']('+e.url.replace(/\(/g,'%28').replace(/\)/g,'%29')+')':'['+label+']('+e.url.replace(/\(/g,'%28').replace(/\)/g,'%29')+')')+'\n\n';const name=e.id+'-'+e.name;if(portable)return (e.kind==='image'?'!['+label+']':'['+label+']')+'(attachments/'+encodeURIComponent(name)+')\n\n';return '**'+(e.kind==='image'?'Изображение':'Аудиозапись')+': '+label+'**\n\n> Локальный файл: `'+e.name.replace(/`/g,'')+'`. Прикрепите его на GitHub или приложите ZIP заявки. Файл ещё не загружен.\n\n';}
      default:return content;
    }
  }
  return (Array.isArray(nodes)?nodes:[]).map(n=>convert(n)).join('').replace(/\n{3,}/g,'\n\n').trim();
}

export class DocumentComposer {
  constructor({fields,host,attachments,initial={},onchange}){
    this.fields=fields;this.host=host;this.attachments=attachments;this.onchange=onchange;this.editors=new Map();this.active=null;this.range=null;this.buttons=[];
    this.ribbon=el('div',{class:'composer-ribbon',role:'region','aria-label':'Панель редактора документа'});
    const tabs=el('div',{class:'ribbon-title'},el('strong',{},icon('file'),'Редактор досье'),el('span',{},'Форматирование · вставка · черновик'));
    const tools=el('div',{class:'ribbon-tools',role:'toolbar','aria-label':'Форматирование текста'});
    this.style=el('select',{'aria-label':'Стиль абзаца'},[['p','Обычный текст'],['h2','Подзаголовок'],['h3','Малый заголовок'],['blockquote','Цитата']].map(([v,t])=>el('option',{value:v},t)));
    this.style.addEventListener('change',()=>this.command('formatBlock',this.style.value));
    const group=items=>el('div',{class:'ribbon-group'},items);
    const command=(label,cmd,display,shortcut)=>{
      const b=button(display||label,()=>this.command(cmd),'ribbon-button');b.setAttribute('aria-label',label);b.title=label+(shortcut?' ('+shortcut+')':'');b.dataset.command=cmd;
      if(['bold','italic','underline','strikeThrough','insertUnorderedList','insertOrderedList','justifyLeft','justifyCenter','justifyRight'].includes(cmd))b.setAttribute('aria-pressed','false');
      this.buttons.push(b);return b;
    };
    tools.append(group([this.style]),group([command('Полужирный','bold',el('b',{},'Ж'),'Ctrl+B'),command('Курсив','italic',el('i',{},'К'),'Ctrl+I'),command('Подчёркнутый','underline',el('u',{},'Ч'),'Ctrl+U'),command('Зачёркнутый','strikeThrough',el('s',{},'abc'))]),group([command('Маркированный список','insertUnorderedList',icon('list')),command('Нумерованный список','insertOrderedList','1.'),command('По левому краю','justifyLeft',this.alignIcon('left')),command('По центру','justifyCenter',this.alignIcon('center')),command('По правому краю','justifyRight',this.alignIcon('right'))]),group([command('Отменить','undo','↶','Ctrl+Z'),command('Повторить','redo','↷','Ctrl+Y'),command('Очистить форматирование','removeFormat','Tx')]));
    const insert=el('div',{class:'ribbon-insert'},button('Изображение',()=>this.openMedia('image'),'button secondary','grid'),button('Аудиозапись',()=>this.openMedia('audio'),'button secondary','audio'),button('Ссылка',()=>this.openLink(),'button secondary'),button('Таблица',()=>this.insertTable(),'button secondary','grid'));
    const paper=el('div',{class:'composer-paper'});const navigation=el('nav',{class:'composer-outline','aria-label':'Разделы заявки'},el('p',{class:'eyebrow'},'Разделы документа'));
    let i=0;
    for(const [key,field] of Object.entries(fields)){
      if(field.tagName!=='TEXTAREA')continue;
      const original=field.closest('.field'),label=original.querySelector('label').textContent.replace(/ \*$/,'').replace(/ · необязательно$/,'');
      const editor=el('div',{id:'rich-'+key,class:'rich-input',contenteditable:'true',role:'textbox','aria-multiline':'true','aria-label':label,'aria-required':String(field.required),'data-field':key,'data-placeholder':key==='description'?'Опишите внешний вид и известные сведения об объекте…':'Введите текст. Можно добавлять списки, изображения и аудио.',spellcheck:'true'});
      editor.append(renderRich(initial[key]||plainRich(field.value),{attachments,editing:true}));
      field.hidden=true;field.setAttribute('aria-hidden','true');field.tabIndex=-1;
      const help=original.querySelector('.field-help');if(help)editor.setAttribute('aria-describedby',help.querySelector('[id]')?.id||field.id+'-counter');
      const section=el('section',{class:'composer-section',id:'composer-section-'+key},el('div',{class:'composer-section-heading'},el('span',{class:'mono'},String(++i).padStart(2,'0')),el('h3',{},label,field.required&&el('span',{class:'required'},' *'))),editor,field);
      if(help)section.append(help);paper.append(section);
      navigation.append(el('a',{href:'#composer-section-'+key,onclick:e=>{e.preventDefault();editor.focus();scrollToElement(section);}},label));
      this.editors.set(key,editor);
      editor.addEventListener('focus',()=>{this.active=editor;this.updateToolbar();});
      editor.addEventListener('input',e=>{if(e.target.closest('[data-media-caption]'))return;this.sync();});
      editor.addEventListener('paste',e=>this.paste(e));
      editor.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();editor.classList.add('drag-target');}});
      editor.addEventListener('dragleave',()=>editor.classList.remove('drag-target'));
      editor.addEventListener('drop',async e=>{e.preventDefault();editor.classList.remove('drag-target');this.active=editor;this.range=null;editor.focus();if(e.dataTransfer.files.length)await this.addFiles(e.dataTransfer.files);else this.insertText(e.dataTransfer.getData('text/plain'));});
      editor.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==='k'){e.preventDefault();this.openLink();}});
    }
    this.active=this.editors.values().next().value;
    this.status=el('div',{class:'composer-status',role:'status'},el('span',{class:'word-count'},'Слов: 0'),el('span',{},'Изображения до 10 МБ · аудио до 20 МБ'));
    const center=el('div',{class:'composer-workspace'},paper,this.status);
    this.root=el('div',{class:'document-composer'},this.ribbon,el('div',{class:'composer-layout'},navigation,center));
    this.ribbon.append(tabs,tools,insert);
    host.replaceChildren(this.root);
    // Кнопки не отнимают выделение при работе мышью; с клавиатуры диапазон восстанавливается.
    this.ribbon.addEventListener('mousedown',e=>{if(e.target.closest('button'))e.preventDefault();});
    document.addEventListener('selectionchange',()=>{const s=getSelection();if(s.rangeCount&&this.active?.contains(s.anchorNode)){this.range=s.getRangeAt(0).cloneRange();this.updateToolbar();}});
    paper.addEventListener('click',e=>{const remove=e.target.closest('[data-remove-media]');if(remove){const figure=remove.closest('[data-attachment-id]');if(!figure)return;this.active=figure.closest('.rich-input');this.active.focus();const r=document.createRange();r.selectNode(figure);this.range=r;this.focus();if(!document.execCommand('delete'))figure.remove();this.sync();}});
    paper.addEventListener('input',e=>{const input=e.target.closest('[data-media-caption]');if(input){const entry=attachments.get(input.dataset.mediaCaption);if(entry){entry.caption=input.value;const figure=input.closest('.rich-media');figure.querySelector('figcaption').firstChild.textContent=entry.caption||entry.name;const image=figure.querySelector('img');if(image)image.alt=entry.caption||entry.name;this.onchange?.();}}});
    paper.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault();});
    paper.addEventListener('error',e=>{const figure=e.target.closest?.('.rich-media');if(figure&&!figure.querySelector('.media-load-error'))figure.append(el('p',{class:'media-load-error'},'Медиа не загрузилось. Проверьте файл или адрес.'));},true);
    this.sync(false);
  }
  alignIcon(alignment){const symbol=icon('list');const p=symbol.querySelector('path');p.setAttribute('d',alignment==='left'?'M3 5h18M3 10h12M3 15h18M3 20h12':alignment==='center'?'M3 5h18M6 10h12M3 15h18M6 20h12':'M3 5h18M9 10h12M3 15h18M9 20h12');return symbol;}
  focus(){if(!this.active)return;this.active.focus();const s=getSelection();if(this.range&&this.active.contains(this.range.commonAncestorContainer)){s.removeAllRanges();s.addRange(this.range);}else{const r=document.createRange();r.selectNodeContents(this.active);r.collapse(false);s.removeAllRanges();s.addRange(r);this.range=r;}}
  sync(change=true){let words=0;for(const [key,editor] of this.editors){const text=richPlain(readRich(editor,this.attachments));this.fields[key].value=text;editor.classList.toggle('is-empty',!text&&!editor.querySelector('[data-attachment-id]'));const count=document.getElementById(this.fields[key].id+'-counter');if(count)count.textContent=text.length+' / '+this.fields[key].maxLength;const over=text.length>this.fields[key].maxLength;editor.classList.toggle('over-limit',over);editor.setAttribute('aria-invalid',String(over));words+=text.split(/\s+/).filter(Boolean).length;}this.status.querySelector('.word-count').textContent='Слов: '+words;if(change)this.onchange?.();}
  updateToolbar(){for(const b of this.buttons){if(b.hasAttribute('aria-pressed'))try{b.setAttribute('aria-pressed',String(document.queryCommandState(b.dataset.command)));}catch{}}try{const block=document.queryCommandValue('formatBlock').toLowerCase();this.style.value=['p','h2','h3','blockquote'].includes(block)?block:'p';}catch{}}
  command(name,value=null){this.focus();try{const supported=document.queryCommandSupported(name);if(!supported){notify('Эта команда не поддерживается браузером. Основной текст и вставка медиа доступны.');return;}document.execCommand(name,false,value);this.sync();this.updateToolbar();}catch{notify('Не удалось применить команду.');}}
  insert(nodes){this.focus();const holder=el('div');holder.append(...nodes);const serialized=[...holder.childNodes].map(n=>new XMLSerializer().serializeToString(n)).join('');
    // Здесь вставляется только DOM, созданный whitelist-рендерером, а не исходный HTML посетителя.
    if(!document.execCommand('insertHTML',false,serialized)){const range=getSelection().rangeCount?getSelection().getRangeAt(0):null;if(range){range.deleteContents();const fragment=document.createDocumentFragment();fragment.append(...holder.childNodes);range.insertNode(fragment);}}
    this.sync();
  }
  insertText(text){this.insert([...renderRich(plainRich(text),{attachments:this.attachments,editing:true}).childNodes]);}
  async paste(event){
    event.preventDefault();const files=[...event.clipboardData.files];if(files.length){await this.addFiles(files);return;}
    const html=event.clipboardData.getData('text/html');
    if(html){const parsed=new DOMParser().parseFromString(html,'text/html'),nodes=readRich(parsed.body,this.attachments);this.insert([...renderRich(nodes,{attachments:this.attachments,editing:true}).childNodes]);}
    else this.insertText(event.clipboardData.getData('text/plain'));
  }
  async addFiles(files){const errors=[],target=this.active;let savedRange=this.range?.cloneRange();for(const file of files){try{const [entry]=await this.attachments.addFiles([file]);this.active=target;this.range=savedRange;const figure=renderRich([{type:'media',id:entry.id}],{attachments:this.attachments,editing:true});this.insert([...figure.childNodes,el('p',{},el('br'))]);savedRange=getSelection().rangeCount?getSelection().getRangeAt(0).cloneRange():null;}catch(error){errors.push(error.message);}}if(errors.length)notify([...new Set(errors)].slice(0,3).join(' '));this.sync();}
  dialog(title){const d=el('dialog',{class:'composer-dialog','aria-label':title});d.append(el('div',{class:'section-bar'},el('h2',{},title),button('Закрыть',()=>d.close(),'button secondary','close')));document.body.append(d);d.addEventListener('close',()=>{d.remove();this.focus();},{once:true});d.showModal();return d;}
  openMedia(kind){
    const dialog=this.dialog(kind==='image'?'Вставить изображение':'Вставить аудиозапись');
    const input=el('input',{type:'file',multiple:true,accept:kind==='image'?'.png,.jpg,.jpeg,.webp,.gif':'.mp3,.wav,.ogg,.m4a','aria-label':kind==='image'?'Выбрать изображения':'Выбрать аудиофайлы'});
    const status=el('p',{class:'micro',role:'status'});const group=el('div',{class:'media-file-picker'},icon(kind==='image'?'grid':'audio'),el('strong',{},'Файлы с устройства'),el('p',{},kind==='image'?'PNG, JPG, WebP, GIF — до 10 МБ на файл.':'MP3, WAV, OGG, M4A — до 20 МБ на файл.'),input,status);
    input.addEventListener('change',async()=>{if(!input.files.length)return;const files=[...input.files];dialog.close();await this.addFiles(files);});
    const url=el('input',{type:'url',placeholder:'https://…','aria-label':'Адрес медиаматериала'}),caption=el('input',{type:'text',maxlength:150,placeholder:'Название или подпись','aria-label':'Название медиаматериала'}),error=el('p',{class:'dialog-error',role:'alert'});
    dialog.append(group,el('div',{class:'media-url-picker'},el('h3',{},'Или по публичной ссылке'),el('p',{class:'micro'},'Ссылка должна вести непосредственно к изображению или аудиофайлу. Для аудио автовоспроизведение отключено.'),el('label',{},'Адрес файла',url),el('label',{},'Название',caption),error,button('Вставить по ссылке',()=>{try{const entry=this.attachments.addURL(kind,url.value,caption.value);entry.caption=caption.value;dialog.close();this.insert([...renderRich([{type:'media',id:entry.id}],{attachments:this.attachments,editing:true}).childNodes,el('p',{},el('br'))]);}catch(e){error.textContent=e.message;}},'button')),el('p',{class:'media-transfer-note'},'Локальные файлы сохраняются в браузере. При отправке заявки прикрепите их на GitHub; можно скачать все материалы одним ZIP-архивом.'));
  }
  openLink(){const dialog=this.dialog('Вставить ссылку'),url=el('input',{type:'url',placeholder:'https://…','aria-label':'Адрес ссылки'}),label=el('input',{type:'text',maxlength:1000,value:getSelection()?.toString()||'',placeholder:'Текст ссылки','aria-label':'Текст ссылки'}),error=el('p',{role:'alert',class:'dialog-error'});dialog.append(el('label',{},'Адрес',url),el('label',{},'Текст',label),error,button('Вставить ссылку',()=>{const safe=validURL(url.value);if(!safe){error.textContent='Разрешены только ссылки http:// и https://.';return;}dialog.close();this.insert([el('a',{href:safe,target:'_blank',rel:'noopener noreferrer'},label.value||safe)]);},'button'));url.focus();}
  insertTable(){const dialog=this.dialog('Вставить таблицу'),rows=el('input',{type:'number',min:1,max:10,value:3,'aria-label':'Количество строк'}),cols=el('input',{type:'number',min:1,max:6,value:2,'aria-label':'Количество столбцов'}),error=el('p',{role:'alert',class:'dialog-error'});dialog.append(el('div',{class:'form-grid'},el('label',{},'Строки (1–10)',rows),el('label',{},'Столбцы (1–6)',cols)),error,button('Вставить таблицу',()=>{const r=Number(rows.value),c=Number(cols.value);if(!Number.isInteger(r)||!Number.isInteger(c)||r<1||r>10||c<1||c>6){error.textContent='Укажите от 1 до 10 строк и от 1 до 6 столбцов.';return;}const table=el('table',{},el('tbody',{},Array.from({length:r},(_,i)=>el('tr',{},Array.from({length:c},()=>el(i?'td':'th',{},el('br')))))));dialog.close();this.insert([table,el('p',{},el('br'))]);},'button'));}
  export(){return Object.fromEntries([...this.editors].map(([key,editor])=>[key,readRich(editor,this.attachments)]));}
  reset(){for(const editor of this.editors.values())editor.replaceChildren();this.range=null;this.sync(false);}
  focusField(key){const editor=this.editors.get(key);if(editor){this.active=editor;editor.focus();scrollToElement(editor);}else this.fields[key]?.focus();}
}
