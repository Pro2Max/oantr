import {$,$$,el,icon,link,button,CLASSES,storage,loadData,badge,objectCard,objectURL,sectionHeading,dossier,favoriteButton,normalize,copyText,notify,blockedMedia} from './core.js';
import {enhanceAudio} from './audio.js';
import {CONFIG} from './config.js';

const page=document.body.dataset.page;
const nav=[['index.html','Главная','home'],['registry.html','Реестр объектов','registry'],['classification.html','Классификация','classification'],['about.html','Об организации','about'],['media.html','Медиаматериалы','media'],['submit.html','Подать заявку','submit']];
function shell(){
  const top=el('div',{class:'utility-strip'},el('div',{class:'container utility-inner'},el('span',{},'Независимая вселенная документального хоррора'),el('span',{class:'mono'},'ОАНТР / ЭЛЕКТРОННЫЙ АРХИВ')));
  const logo=link('index.html',el('span',{class:'brand-copy'},el('strong',{},'ОАНТР'),el('span',{},'Обезвреживание аномалий',el('br'),'на территории РФ')),'brand');logo.prepend(el('img',{src:'assets/images/emblem.svg',alt:'Эмблема ОАНТР',width:49,height:59}));
  const theme=button('',()=>{const next=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=next;storage.set('theme',next);updateTheme();},'icon-button theme-toggle');
  function updateTheme(){const dark=document.documentElement.dataset.theme==='dark';theme.replaceChildren(icon(dark?'sun':'moon'));theme.setAttribute('aria-label',dark?'Включить светлую тему':'Включить тёмную тему');theme.title=theme.getAttribute('aria-label');}updateTheme();
  const menu=button('Меню',()=>setMenu(menu.getAttribute('aria-expanded')!=='true'),'menu-toggle','menu');menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-controls','main-nav');
  const navigation=el('nav',{id:'main-nav','aria-label':'Основная навигация'},nav.map(([href,text,id])=>el('a',{href,'aria-current':page===id?'page':null},text)));
  function setMenu(open){menu.setAttribute('aria-expanded',String(open));navigation.classList.toggle('open',open);}
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){setMenu(false);menu.focus();}});
  const header=el('header',{class:'site-header'},top,el('div',{class:'container masthead'},logo,el('div',{class:'masthead-caption'},'Обнаружить. Изучить.',el('br'),'Изолировать. Обезвредить.'),el('div',{class:'header-actions'},theme,menu)),el('div',{class:'nav-wrap'},el('div',{class:'container'},navigation)));
  $('#site-header').replaceWith(header);
  $('#site-footer').replaceWith(el('footer',{class:'site-footer'},el('div',{class:'container'},el('div',{class:'footer-top'},el('div',{class:'footer-brand'},el('img',{src:'assets/images/emblem.svg',alt:'',width:45,height:54}),el('div',{},el('strong',{},'ОАНТР'),el('p',{},'Архив аномального.'))),el('nav',{'aria-label':'Навигация в подвале'},nav.slice(1).map(([href,text])=>link(href,text)))),el('div',{class:'footer-bottom'},el('p',{},'ОАНТР — вымышленная организация. Сайт является художественным проектом и не представляет государственное ведомство.'),el('span',{class:'mono'},'РФ / АРХИВ ОАНТР')))));
}
shell();
const main=$('#main');
function breadcrumb(title){return el('nav',{class:'breadcrumbs','aria-label':'Хлебные крошки'},link('index.html','Архив'),el('span',{'aria-hidden':'true'},'/'),el('span',{'aria-current':'page'},title));}
function randomButton(objects){return button('Случайный объект',()=>{const current=new URLSearchParams(location.search).get('id');const choices=objects.filter(o=>o.id!==current);if(choices.length)location.href=objectURL(choices[Math.floor(Math.random()*choices.length)].id);},'button secondary','shuffle');}
function row(o,options={}){return el('div',{class:'archive-row'},link(objectURL(o.id),o.number,'row-number mono'),el('div',{class:'row-title'},el('h3',{},link(objectURL(o.id),o.name)),el('p',{},o.type)),badge(o.class),options.favorite===false?link(objectURL(o.id),icon('chevron'),'icon-button'):favoriteButton(o));}

function home(objects){
  const search=el('input',{id:'home-search',type:'search',name:'q',placeholder:'Номер, название или описание объекта',autocomplete:'off'});
  const hero=el('section',{class:'hero'},el('div',{class:'hero-copy'},el('p',{class:'eyebrow'},'Обезвреживание аномалий на территории РФ'),el('h1',{},'Единый реестр',el('br'),'аномальных объектов'),el('p',{class:'hero-description'},'Обнаружение, изучение, изоляция и обезвреживание объектов, существ и явлений, выходящих за пределы известной науки.'),el('form',{class:'hero-search',action:'registry.html',method:'get'},el('label',{for:'home-search',class:'sr-only'},'Поиск по реестру'),icon('search'),search,el('button',{type:'submit',class:'button'},'Найти')),el('div',{class:'hero-hints'},el('span',{},'Например:'),link('object.html?id=G089','Г089'),link('registry.html?q=Сухарики','Сухарики'),link('registry.html?q=хрущёвка','Бесконечная хрущёвка'))),el('aside',{class:'hero-art','aria-label':'Эмблема электронного архива'},el('div',{class:'art-grid'}),el('span',{class:'art-label mono'},'ОАНТР / РЕЕСТР'),el('div',{class:'emblem-orbit'},el('img',{src:'assets/images/emblem.svg',alt:'',width:147,height:177})),el('div',{class:'art-bottom'},el('span',{class:'micro'},'Федеральный контур',el('br'),'учёта аномалий'),el('span',{class:'barcode','aria-hidden':'true'}))));
  const stats=el('section',{class:'statistics','aria-label':'Статистика реестра'},el('div',{class:'stat stat-total'},el('strong',{class:'mono'},String(objects.length).padStart(2,'0')),el('span',{},'всего в реестре')),CLASSES.map(c=>el('div',{class:'stat'},el('strong',{class:'mono class-text-'+c.key},String(objects.filter(o=>o.class===c.id).length).padStart(2,'0')),el('span',{},'Класс '+c.id))),el('div',{class:'stat stat-dossiers'},el('strong',{class:'mono'},String(objects.length).padStart(2,'0')),el('span',{},'досье доступны')));
  const latest=[...objects].sort((a,b)=>b.addedAt.localeCompare(a.addedAt)||b.order-a.order);
  const recent=storage.get('recent',[]).map(id=>objects.find(o=>o.id===id)).filter(Boolean).slice(0,3);
  main.append(hero,stats,el('section',{class:'home-latest'},el('div',{class:'section-bar'},el('div',{},el('p',{class:'eyebrow'},'Материалы архива'),el('h2',{},'Последние поступления')),link('registry.html','Весь реестр','text-link')),el('div',{class:'archive-list'},latest.map(o=>row(o))),el('p',{class:'micro editorial-note'},'Порядок публикации материалов на сайте. Не является хронологией обнаружения объектов.')),
    el('section',{class:'classification-preview'},el('div',{class:'section-bar'},el('div',{},el('p',{class:'eyebrow'},'Шкала оценки'),el('h2',{},'Пять классов опасности')),link('classification.html','Как устроена классификация','text-link')),el('div',{class:'class-scale'},CLASSES.map(c=>link('classification.html#class-'+c.key,el('span',{},el('b',{},c.id),el('strong',{},c.name),el('small',{},'опасность')),'class-scale-item class-'+c.key)))),
    el('section',{class:'contribute-banner'},el('div',{},el('p',{class:'eyebrow'},'Расширить границы известного'),el('h2',{},'У каждой аномалии',el('br'),'может быть своё досье.'),el('p',{},'Предложите собственный объект для вселенной ОАНТР. Все заявки рассматривает автор проекта.')),link('submit.html','Подать заявку','button paper-button')),
    el('section',{class:'personal-section'},el('div',{class:'section-bar'},el('h2',{},'Личный архив'),randomButton(objects)),el('p',{class:'muted'},'Избранное и история просмотров сохраняются только в этом браузере.'),el('div',{class:'personal-grid'},el('div',{},el('h3',{},'Избранные объекты'),el('div',{id:'home-favorites'})),el('div',{},el('h3',{},'Недавно просмотрено'),recent.length?recent.map(o=>link(objectURL(o.id),o.number+' — '+o.name,'personal-link')):el('p',{class:'muted'},'Откройте досье — оно появится здесь.')))));
  const favorites=()=>{const ids=storage.get('favorites',[]);const selected=objects.filter(o=>ids.includes(o.id));$('#home-favorites').replaceChildren(...(selected.length?selected.map(o=>link(objectURL(o.id),o.number+' — '+o.name,'personal-link')):[el('p',{class:'muted'},'Отметьте объект звёздочкой в реестре.')]));};favorites();window.addEventListener('favoriteschange',favorites);
}

function registry(objects){
  main.append(breadcrumb('Реестр объектов'),sectionHeading('Каталог / Все материалы','Реестр объектов','Поиск по зарегистрированным объектам, их свойствам и архивным описаниям.'));
  const params=new URLSearchParams(location.search);
  const search=el('input',{id:'registry-search',type:'search',placeholder:'Номер, название или фрагмент описания',value:params.get('q')||''});
  const classes=el('select',{id:'class-filter'},el('option',{value:''},'Все классы'),CLASSES.map(c=>el('option',{value:c.id},c.id+' — '+c.name)));
  classes.value=params.get('class')||'';
  const types=el('select',{id:'type-filter'},el('option',{value:''},'Все типы'),[...new Set(objects.map(o=>o.type))].sort((a,b)=>a.localeCompare(b,'ru')).map(t=>el('option',{value:t},t)));types.value=params.get('type')||'';
  const sort=el('select',{id:'sort-filter'},[['number','По номеру'],['name','По названию'],['date','Сначала новые']].map(([value,text])=>el('option',{value},text)));sort.value=['number','name','date'].includes(params.get('sort'))?params.get('sort'):'number';
  const favorites=el('input',{type:'checkbox',id:'favorites-filter',checked:params.get('favorites')==='1'});
  let view=params.get('view')==='cards'?'cards':'table';
  const tableButton=button('Таблица',()=>{view='table';render();},'view-button','list');
  const cardsButton=button('Карточки',()=>{view='cards';render();},'view-button','grid');
  const count=el('p',{class:'results-count',role:'status','aria-live':'polite'});
  const result=el('div',{id:'registry-results'});
  const reset=button('Сбросить',()=>{search.value='';classes.value='';types.value='';sort.value='number';favorites.checked=false;render();});
  main.append(el('section',{class:'registry-tools','aria-label':'Поиск и фильтры'},el('div',{class:'search-field'},el('label',{for:'registry-search',class:'sr-only'},'Поиск по объектам'),icon('search'),search),el('div',{class:'filter-row'},el('label',{},el('span',{},'Класс опасности'),classes),el('label',{},el('span',{},'Тип аномалии'),types),el('label',{},el('span',{},'Сортировка'),sort),reset),el('label',{class:'checkbox-line'},favorites,'Только избранные')),el('div',{class:'results-toolbar'},count,el('div',{class:'view-switch','aria-label':'Вид реестра'},tableButton,cardsButton)),result,el('div',{class:'registry-bottom'},el('p',{class:'micro'},'В реестре представлены только опубликованные автором досье.'),randomButton(objects)));
  function render({history=true}={}){
    const q=normalize(search.value),favoritesIDs=storage.get('favorites',[]);
    const found=objects.filter(o=>(!classes.value||o.class===classes.value)&&(!types.value||o.type===types.value)&&(!favorites.checked||favoritesIDs.includes(o.id))&&(!q||normalize([o.number,o.id,o.name,o.type,o.summary,...o.sections.flatMap(s=>[s.title,...(s.paragraphs||[]),...(s.items||[])])].join(' ')).includes(q)));
    found.sort(sort.value==='name'?(a,b)=>a.name.localeCompare(b.name,'ru'):sort.value==='date'?(a,b)=>b.addedAt.localeCompare(a.addedAt)||b.order-a.order:(a,b)=>parseInt(a.id.slice(1))-parseInt(b.id.slice(1))||a.number.localeCompare(b.number,'ru'));
    count.textContent='Найдено объектов: '+found.length+' / '+objects.length;
    tableButton.setAttribute('aria-pressed',String(view==='table'));cardsButton.setAttribute('aria-pressed',String(view==='cards'));
    if(!found.length) result.replaceChildren(el('div',{class:'empty-state'},icon('search'),el('h2',{},'Объекты не найдены'),el('p',{},'Проверьте запрос или измените фильтры.'),button('Сбросить фильтры',()=>reset.click())));
    else if(view==='cards')result.replaceChildren(el('div',{class:'object-grid'},found.map(objectCard)));
    else result.replaceChildren(el('div',{class:'table-scroll'},el('table',{class:'registry-table'},el('caption',{class:'sr-only'},'Объекты реестра ОАНТР'),el('thead',{},el('tr',{},['Номер','Наименование объекта','Класс опасности','Тип','Избранное'].map(s=>el('th',{scope:'col'},s)))),el('tbody',{},found.map(o=>el('tr',{},el('td',{class:'mono'},link(objectURL(o.id),o.number)),el('td',{},link(objectURL(o.id),o.name,'table-title'),el('p',{},o.summary)),el('td',{},badge(o.class)),el('td',{},o.type),el('td',{},favoriteButton(o))))))));
    if(history){const p=new URLSearchParams();if(search.value)p.set('q',search.value);if(classes.value)p.set('class',classes.value);if(types.value)p.set('type',types.value);if(sort.value!=='number')p.set('sort',sort.value);if(favorites.checked)p.set('favorites','1');if(view==='cards')p.set('view','cards');window.history.replaceState(null,'',location.pathname+(p.size?'?'+p:''));}
  }
  [search,classes,types,sort,favorites].forEach(n=>n.addEventListener(n===search?'input':'change',()=>render()));window.addEventListener('favoriteschange',()=>render());render();
}

async function objectPage(objects){
  const id=normalize(new URLSearchParams(location.search).get('id'));const o=objects.find(o=>normalize(o.id)===id||normalize(o.number)===id);
  if(!o){main.append(breadcrumb('Досье не найдено'),sectionHeading('Запись отсутствует','Досье не найдено','Проверьте номер объекта или выберите опубликованный материал в реестре.'),link('registry.html','Открыть реестр','button'));return;}
  document.title=o.number+' — '+o.name+' | ОАНТР';
  const description=$('meta[name="description"]');description.content=o.summary;
  $('meta[property="og:title"]').content=document.title;$('meta[property="og:description"]').content=o.summary;
  const canonical=new URL('object.html',CONFIG.siteURL);canonical.searchParams.set('id',o.id);$('link[rel="canonical"]').href=canonical.href;$('meta[property="og:url"]').content=canonical.href;
  storage.set('recent',[o.id,...storage.get('recent',[]).filter(id=>id!==o.id)].slice(0,8));
  const toc=el('nav',{class:'toc','aria-label':'Оглавление досье'},el('p',{class:'eyebrow'},'Содержание'),o.sections.map((s,i)=>link('#section-'+i,String(i+1).padStart(2,'0')+' / '+s.title)),o.media?.length>0&&link('#media',String(o.sections.length+1).padStart(2,'0')+' / Медиаматериалы'));
  const index=[...objects].sort((a,b)=>parseInt(a.id.slice(1))-parseInt(b.id.slice(1))),position=index.indexOf(o);
  const documentBody=dossier(o);
  main.append(breadcrumb(o.number),el('div',{class:'dossier-toolbar'},link('registry.html','К реестру','text-link'),el('div',{class:'document-actions'},favoriteButton(o),button('Копировать ссылку',async()=>notify(await copyText(canonical.href)?'Ссылка на досье скопирована.':'Копирование недоступно. Скопируйте адрес из строки браузера.'),'button secondary','copy'),button('Печать',()=>window.print(),'button secondary','print'))),el('div',{class:'dossier-layout'},el('aside',{class:'dossier-sidebar'},toc,el('div',{class:'sidebar-note'},icon('file'),el('p',{},'Документ вселенной ОАНТР.'),el('span',{class:'micro'},'Художественный проект'))),documentBody),el('nav',{class:'object-pagination','aria-label':'Другие объекты'},position>0?link(objectURL(index[position-1].id),'Предыдущее досье · '+index[position-1].number,'button secondary'):link('registry.html','Все объекты','button secondary'),randomButton(objects),position<index.length-1?link(objectURL(index[position+1].id),'Следующее досье · '+index[position+1].number,'button secondary'):link('registry.html','Все объекты','button secondary')));
  await enhanceAudio(main);
}

function classification(objects){
  main.append(breadcrumb('Классификация'),sectionHeading('Нормативные материалы','Классификация опасности','Пять классов для оценки угрозы, которую объект представляет для человека и окружающего мира.'),el('div',{class:'classification-intro'},el('p',{},'Класс характеризует опасность аномалии. Он не описывает её происхождение, сложность изучения или степень необычности.'),el('p',{},'Приведённые ниже примеры относятся только к опубликованным материалам реестра. Отсутствие примера означает, что досье этого класса пока не опубликованы.')),
    el('div',{class:'classifications'},CLASSES.map(c=>{const examples=objects.filter(o=>o.class===c.id);return el('section',{id:'class-'+c.key,class:'classification-row class-'+c.key},el('div',{class:'class-letter'},c.id),el('div',{},el('p',{class:'eyebrow'},'Класс '+c.id),el('h2',{},c.name+' опасность'),el('p',{},c.description)),el('div',{class:'class-examples'},el('p',{class:'micro'},'В РЕЕСТРЕ: '+examples.length),examples.length?examples.map(o=>link(objectURL(o.id),o.number+' — '+o.name,'personal-link')):el('p',{class:'muted'},'Опубликованных досье нет.')));})),el('div',{class:'note-panel'},icon('file'),el('p',{},'Наблюдения, предположения исследователей и неизвестные обстоятельства разграничиваются в тексте каждого досье. Классификация не заменяет описание установленных свойств.')));
}

function about(){
  main.append(breadcrumb('Об организации'),sectionHeading('Ведомство / Основные сведения','За пределами известного. В пределах ответственности.','ОАНТР — Обезвреживание аномалий на территории РФ.'),el('div',{class:'about-layout'},el('article',{class:'prose'},el('h2',{},'Назначение'),el('p',{},'ОАНТР — вымышленная секретная российская государственная организация, занимающаяся обнаружением, изучением, изоляцией и обезвреживанием аномальных объектов, существ и явлений.'),el('p',{},'Электронный реестр объединяет доступные досье: описания аномалий, установленные свойства, материалы наблюдений и приложения. Неизвестные обстоятельства обозначаются как неизвестные, а предположения не выдаются за доказанные факты.'),el('h2',{},'Сотрудники и условия труда'),el('p',{},'Стать сотрудником ОАНТР крайне сложно. Кандидаты на все должности проходят строгий отбор.'),el('p',{},'Организация обеспечивает высокую заработную плату и комфортные условия труда независимо от должности. Эти условия распространяются в том числе на уборщиков и другой обслуживающий персонал.'),el('h2',{},'Участие в исследованиях'),el('p',{},'Участие людей в экспериментах осуществляется исключительно на добровольной основе. Специальной категории расходного персонала в организации не существует.'),el('h2',{},'О художественном проекте'),el('p',{},'Вселенная ОАНТР создана в жанре научного и документального хоррора. Описания объектов, ведомственные обозначения и материалы архива относятся к художественному вымыслу.'),el('p',{},'Этот сайт не связан с реальными государственными органами. Предложить собственную вымышленную аномалию можно через открытую форму заявки.'),link('submit.html','Предложить объект','button')),el('aside',{class:'about-aside'},el('div',{class:'about-emblem'},el('img',{src:'assets/images/emblem.svg',alt:'Эмблема ОАНТР',width:144,height:173}),el('strong',{},'ОАНТР'),el('span',{class:'mono'},'АРХИВ АНОМАЛЬНОГО')),el('blockquote',{},'Обнаружить.',el('br'),'Изучить.',el('br'),'Изолировать.',el('br'),'Обезвредить.'))));
}

async function media(objects){
  main.append(breadcrumb('Медиаматериалы'),sectionHeading('Приложения к досье','Медиаматериалы','Аудиозаписи и другие материалы, связанные с опубликованными объектами.'));
  const entries=objects.flatMap(o=>(o.media||[]).map(m=>({o,m})));
  if(!entries.length)main.append(el('p',{class:'empty-state'},'Медиаматериалы пока не опубликованы.'));
  for(const [i,{o,m}] of entries.entries()){const section=el('section',{class:'media-entry'},el('div',{class:'section-bar'},el('div',{},el('p',{class:'eyebrow'},o.number+' / '+o.name),el('h2',{},m.kind==='audio'?'Архивная аудиозапись':m.kind==='blocked'?'Визуальный материал':m.title)),link(objectURL(o.id)+'#media','К досье','text-link')));const rendered=dossier({...o,sections:[],media:[m]});const material=$('#media',rendered);material.id='media-entry-'+i;section.append(material);main.append(section);}await enhanceAudio(main);
}
function notFound(){main.append(el('section',{class:'not-found'},el('p',{class:'eyebrow'},'Архив / Ошибка адресации'),el('p',{class:'error-code mono'},'404'),el('h1',{},'Документ не найден'),el('p',{},'По этому адресу нет архивной записи. Возможно, ссылка содержит ошибку или материал был перемещён.'),el('div',{class:'button-row'},link('index.html','На главную','button'),link('registry.html','В реестр','button secondary')),el('span',{class:'stamp'},'ЗАПИСЬ ОТСУТСТВУЕТ')));}

async function start(){
  if(page==='404'){notFound();return;}
  if(page==='about'){main.append();about();return;}
  try{
    const {objects,index}=await loadData();
    if(page==='home')home(objects);
    if(page==='registry')registry(objects);
    if(page==='object')await objectPage(objects);
    if(page==='classification')classification(objects);
    if(page==='media')await media(objects);
    if(page==='submit'){const {submission}=await import('./forms.js');await submission(main,objects);}
    if(page==='editor'){const {editor}=await import('./editor.js');editor(main,objects,index);}
  }catch(error){main.replaceChildren(sectionHeading('Ошибка загрузки','Архив временно недоступен','Не удалось загрузить данные. Проверьте соединение и повторите попытку.'),button('Повторить загрузку',()=>location.reload()),el('p',{class:'micro'},'При локальном запуске откройте сайт через HTTP-сервер, а не как файл.'));console.error(error);}
}
start();
