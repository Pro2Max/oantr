import { CONFIG } from './config.js';

export const CLASSES = [
  {id:'А',key:'a',name:'Минимальная',description:'Безопасные или практически безопасные аномалии.'},
  {id:'Б',key:'b',name:'Низкая',description:'Ограниченная угроза при определённых обстоятельствах.'},
  {id:'В',key:'v',name:'Средняя',description:'Серьёзный вред или гибель отдельных людей.'},
  {id:'Г',key:'g',name:'Высокая',description:'Многочисленные жертвы и масштабные происшествия.'},
  {id:'Д',key:'d',name:'Критическая',description:'Угроза существованию государства или человечества.'}
];
export const $ = (s, root=document) => root.querySelector(s);
export const $$ = (s, root=document) => [...root.querySelectorAll(s)];
export function el(tag, attrs={}, ...children) {
  const n=document.createElement(tag);
  for(const [key,value] of Object.entries(attrs)) {
    if(value===undefined || value===null || value===false) continue;
    if(key==='class') n.className=value;
    else if(key==='text') n.textContent=value;
    else if(key.startsWith('on')) n.addEventListener(key.slice(2),value);
    else n.setAttribute(key,value===true?'':value);
  }
  const append=c => { if(Array.isArray(c)) c.forEach(append); else if(c!==null && c!==undefined && c!==false) n.append(c instanceof Node?c:document.createTextNode(String(c))); };
  children.forEach(append); return n;
}
const paths={search:'m21 21-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',menu:'M3 6h18M3 12h18M3 18h18',close:'m5 5 14 14M19 5 5 19',sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',star:'m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z',shuffle:'m17 3 4 4-4 4M3 17c7 0 7-10 18-10M17 13l4 4-4 4M3 7c3 0 5 2 7 5m4 4c2 1 4 1 7 1',copy:'M9 9h12v12H9ZM15 5V3H3v12h2',print:'M6 8V3h12v5M6 17H3V9h18v8h-3M6 14h12v7H6Z',warning:'m12 3 10 18H2ZM12 9v5m0 3v1',lock:'M5 10h14v12H5ZM8 10V6a4 4 0 0 1 8 0v4m-4 5v3',audio:'M4 10v4m4-8v12m4-16v20m4-16v12m4-8v4',play:'m8 4 12 8-12 8Z',pause:'M7 4h3v16H7ZM14 4h3v16h-3Z',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',file:'M5 2h9l5 5v15H5ZM14 2v6h5M8 12h8m-8 4h8',grid:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',list:'M3 5h18M3 12h18M3 19h18',chevron:'m9 5 7 7-7 7',check:'m4 12 5 5L20 6',volume:'m3 9 5 0 5-5v16l-5-5H3ZM17 7a7 7 0 0 1 0 10'};
export function icon(name) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.6','stroke-linecap':'square','stroke-linejoin':'miter','aria-hidden':'true',class:'icon'})) svg.setAttribute(k,v);
  const p=document.createElementNS(svg.namespaceURI,'path'); p.setAttribute('d',paths[name]||paths.file); svg.append(p); return svg;
}
export const link=(href,text,cls='')=>el('a',{href,class:cls},text);
export const button=(text,fn,cls='button secondary',ico)=>el('button',{type:'button',class:cls,onclick:fn},ico&&icon(ico),text);
export const objectURL=id=>'object.html?id='+encodeURIComponent(id);
export const normalize=v=>String(v||'').toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/[аa]/g,'a').replace(/[бb]/g,'b').replace(/[вv]/g,'v').replace(/[гg]/g,'g').replace(/[дd]/g,'d').replace(/[\s‐‑–—-]/g,'');
export function validURL(value) {try{const u=new URL(value); return ['https:','http:'].includes(u.protocol)?u.href:null;}catch{return null;}}
export function mediaURL(value) {if(typeof value!=='string'||!/^assets\/(audio|images)\/[a-zA-Z0-9_./-]+$/.test(value)||value.includes('..'))return null; return value;}
export const storage={get(key,fallback){try{return JSON.parse(localStorage.getItem('oantr-'+key))??fallback;}catch{return fallback;}},set(key,value){try{localStorage.setItem('oantr-'+key,JSON.stringify(value));return true;}catch{return false;}},remove(key){try{localStorage.removeItem('oantr-'+key);return true;}catch{return false;}}};
export function notify(message){const box=$('#toast'); box.textContent=message; box.classList.add('show');clearTimeout(notify.timer);notify.timer=setTimeout(()=>box.classList.remove('show'),5500);}
export async function copyText(value){try{await navigator.clipboard.writeText(value);return true;}catch{const box=el('textarea',{'aria-label':'Текст для копирования',class:'clipboard-fallback'},value);document.body.append(box);box.select();let ok=false;try{ok=document.execCommand('copy');}catch{}box.remove();return ok;}}
export function download(name,value,type='application/json'){const url=URL.createObjectURL(new Blob([value],{type:type+';charset=utf-8'}));const a=link(url,'');a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);}
export const scrollToElement=node=>node.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
export function badge(id){const c=CLASSES.find(c=>c.id===id);return el('span',{class:'badge class-'+(c?.key||'a')},el('b',{},id),c?.name||'Класс не указан');}
let dataset;
export async function loadData(){
  if(dataset)return dataset;
  const read=async path=>{const r=await fetch(path);if(!r.ok)throw new Error('Не удалось загрузить '+path);return r.json();};
  const index=await read('data/objects.json');
  if(!Array.isArray(index.objects))throw new Error('Неверная структура индекса.');
  const objects=await Promise.all(index.objects.map(async row=>{
    if(!/^[A-Za-z0-9_-]+\.json$/.test(row.file))throw new Error('Недопустимое имя файла досье.');
    const o=await read('data/objects/'+row.file);
    if(!o.id||o.id!==row.id||!CLASSES.some(c=>c.id===o.class)||!Array.isArray(o.sections))throw new Error('Неверные данные досье '+row.id);
    return {...o,addedAt:row.addedAt,order:row.order||0};
  }));
  dataset={index,objects};return dataset;
}
export function favoriteButton(o){const b=button('',()=>{const ids=storage.get('favorites',[]);const next=ids.includes(o.id)?ids.filter(id=>id!==o.id):[...ids,o.id];if(!storage.set('favorites',next)){notify('Браузер не разрешает сохранять избранное.');return;}refresh();window.dispatchEvent(new Event('favoriteschange'));},'icon-button favorite','star');
  function refresh(){const active=storage.get('favorites',[]).includes(o.id);b.setAttribute('aria-label',(active?'Удалить из избранного: ':'В избранное: ')+o.number);b.setAttribute('aria-pressed',String(active));b.title=active?'В избранном':'Добавить в избранное';}refresh();window.addEventListener('favoriteschange',refresh);return b;
}
export function objectCard(o){return el('article',{class:'object-card'},el('div',{class:'card-meta'},el('span',{class:'mono'},o.number),favoriteButton(o)),badge(o.class),el('h3',{},link(objectURL(o.id),o.name)),el('p',{},o.summary),el('div',{class:'card-bottom'},el('span',{class:'micro'},o.type),link(objectURL(o.id),'Открыть досье','text-link')));}
export function sectionHeading(kicker,title,text){return el('div',{class:'page-heading'},el('p',{class:'eyebrow'},kicker),el('h1',{},title),text&&el('p',{class:'lead'},text));}
export function blockedMedia(){return el('div',{class:'blocked-media'},icon('lock'),el('strong',{},'ВИЗУАЛЬНЫЙ МАТЕРИАЛ ЗАБЛОКИРОВАН'),el('p',{},'Просмотр запрещён в целях обеспечения безопасности персонала'),el('small',{},'Декоративный элемент художественного проекта. Изображение отсутствует.'));}
export function dossier(o,{preview=false,richRenderer}={}){
  const article=el('article',{class:'dossier'+(preview?' dossier-preview':'')});
  article.append(el('header',{class:'document-header'},el('div',{class:'document-top'},el('span',{class:'eyebrow'},preview?'Предварительный просмотр · не опубликовано':'ОАНТР / Архивное досье'),el('span',{class:'stamp'},'СЕКРЕТНО')),el('p',{class:'document-number mono'},'ОБЪЕКТ / '+o.number),el('h1',{},o.name),el('div',{class:'document-meta'},badge(o.class),el('span',{},o.type)),el('p',{class:'document-summary'},o.summary)));
  const sections=Array.isArray(o.sections)?o.sections:[];
  for(const [i,s] of sections.entries()) {
    const id=(preview?'preview-':'')+'section-'+i;
    const section=el('section',{id,class:'document-section'+(s.emphasis==='notice'?' document-notice':'')},el('h2',{},el('span',{class:'section-index mono'},String(i+1).padStart(2,'0')),s.title));
    if(Array.isArray(s.rich)&&richRenderer)section.append(richRenderer(s.rich));
    else if(Array.isArray(s.paragraphs))s.paragraphs.forEach(p=>section.append(el('p',{},p)));
    if(Array.isArray(s.items)&&s.items.length)section.append(el('ul',{class:'document-list'},s.items.map(p=>el('li',{},p))));
    article.append(section);
  }
  if(o.media?.length){const m=el('section',{id:preview?'preview-media':'media',class:'document-section'},el('h2',{},el('span',{class:'section-index mono'},String(sections.length+1).padStart(2,'0')),'Медиаматериалы'));
    o.media.forEach(item=>{
      if(item.kind==='blocked') m.append(blockedMedia());
      if(item.kind==='audio'&&mediaURL(item.src))m.append(el('div',{class:'audio-archive','data-audio':item.src},el('h3',{},item.title),el('p',{class:'warning-note'},icon('warning'),'Внимание: громкие и неприятные звуки. Перед прослушиванием уменьшите громкость.'),el('audio',{controls:true,preload:'metadata',src:mediaURL(item.src),'aria-label':item.title}),el('p',{class:'micro'},item.description)));
      if(item.kind==='image'&&mediaURL(item.src))m.append(el('figure',{},el('img',{src:mediaURL(item.src),alt:item.description||item.title,loading:'lazy'}),el('figcaption',{},item.title)));
    });article.append(m);
  }
  if(o.author)article.append(el('p',{class:'micro document-credit'},'Автор: '+o.author));
  return article;
}
export function githubURL(){return 'https://github.com/'+encodeURIComponent(CONFIG.owner)+'/'+encodeURIComponent(CONFIG.repository)+'/issues/new';}
