import {el,button,icon,validURL,notify} from './core.js';

const DB_NAME='oantr-submission-files',STORE='files';
const FORMATS={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',m4a:'audio/mp4'};
export const ATTACHMENT_LIMIT=50*1024*1024;
const safeName=name=>String(name).normalize('NFKC').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').replace(/^\.+/,'').slice(0,150)||'file';
export const formatSize=n=>n>=1024*1024?(n/1024/1024).toFixed(1)+' МБ':Math.max(1,Math.round(n/1024))+' КБ';
export class Attachments {
  constructor(onchange){this.entries=new Map();this.onchange=onchange;this.db=null;this.pending=new Set();}
  async open(){
    try{if(!window.indexedDB)return false;this.db=await new Promise((resolve,reject)=>{const request=indexedDB.open(DB_NAME,1);request.onupgradeneeded=()=>request.result.createObjectStore(STORE,{keyPath:'id'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);request.onblocked=()=>reject(new Error('Хранилище занято другой вкладкой.'));});return true;}catch{return false;}
  }
  async transaction(method,value){
    if(!this.db)throw new Error('Локальное хранилище файлов недоступно.');
    return new Promise((resolve,reject)=>{let result;const tx=this.db.transaction(STORE,method==='get'?'readonly':'readwrite');const store=tx.objectStore(STORE),request=store[method](value);request.onsuccess=()=>{result=request.result;};tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});
  }
  async restore(metadata=[]){
    for(const value of metadata.slice(0,30)){
      if(!value||typeof value.id!=='string'||!['image','audio'].includes(value.kind))continue;
      if(value.remote){const url=validURL(value.url);if(url)this.entries.set(value.id,{id:value.id,kind:value.kind,name:safeName(value.name||'Медиаматериал'),caption:String(value.caption||'').slice(0,500),remote:true,url});}
      else {try{const entry=await this.transaction('get',value.id);if(entry?.file instanceof Blob)this.entries.set(value.id,{...value,file:entry.file,url:URL.createObjectURL(entry.file),missing:false});else this.entries.set(value.id,{...value,missing:true});}catch{this.entries.set(value.id,{...value,missing:true});}}
    }
  }
  metadata(){return [...this.entries.values()].map(({file,url,...entry})=>({...entry,...(entry.remote?{url}:{} )}));}
  totalSize(){return [...this.entries.values()].reduce((sum,e)=>sum+(e.size||0),0);}
  get(id){return this.entries.get(id);}
  async addFiles(files){
    const result=[];
    for(const file of files){
      if(this.entries.size>=30)throw new Error('В одном черновике допускается до 30 медиаматериалов.');
      const extension=file.name.split('.').pop().toLowerCase(),mime=FORMATS[extension];
      if(!mime)throw new Error('Поддерживаются PNG, JPG, WebP, GIF, MP3, WAV, OGG и M4A.');
      const kind=mime.startsWith('image/')?'image':'audio',limit=(kind==='image'?10:20)*1024*1024;
      if(!file.size||file.size>limit)throw new Error('Файл «'+safeName(file.name)+'» должен быть непустым и не превышать '+formatSize(limit)+'.');
      if(this.totalSize()+file.size>ATTACHMENT_LIMIT)throw new Error('Общий размер вложений не должен превышать 50 МБ.');
      const typed=file.type===mime?file:new File([file],file.name,{type:mime});
      // Декодирование подтверждает формат изображения до создания видимого элемента.
      if(kind==='image'){let bitmap;try{bitmap=await createImageBitmap(typed);}catch{throw new Error('Файл «'+safeName(file.name)+'» не является поддерживаемым изображением.');}finally{bitmap?.close();}}
      const entry={id:crypto.randomUUID(),kind,name:safeName(file.name),caption:'',size:file.size,mime,file:typed,url:URL.createObjectURL(typed),remote:false,persisted:false};
      try{await this.transaction('put',{id:entry.id,file:typed});entry.persisted=true;}catch{}
      this.entries.set(entry.id,entry);result.push(entry);
      if(!entry.persisted)notify('Файл добавлен для текущей вкладки. Хранилище недоступно — скачайте архив перед закрытием.');
    }
    return result;
  }
  addURL(kind,url,name){
    const safe=validURL(url);if(!safe)throw new Error('Введите полный адрес с протоколом https:// или http://.');
    if(location.protocol==='https:'&&!safe.startsWith('https:'))throw new Error('Для встроенного медиа на защищённом сайте нужен адрес https://.');
    if(this.entries.size>=30)throw new Error('Допускается до 30 медиаматериалов.');
    const entry={id:crypto.randomUUID(),kind,name:safeName(name||'Медиаматериал по ссылке'),caption:'',remote:true,url:safe};this.entries.set(entry.id,entry);return entry;
  }
  async remove(id){const e=this.entries.get(id);if(!e)return;this.entries.delete(id);if(!e.remote&&e.url)URL.revokeObjectURL(e.url);if(!e.remote)try{await this.transaction('delete',id);}catch{}this.onchange?.();}
  async clear(){for(const id of [...this.entries.keys()])await this.remove(id);try{await this.transaction('clear');}catch{}}
  hasUnsaved(){return [...this.entries.values()].some(e=>!e.remote&&(!e.persisted||e.missing));}
  hasLocal(){return [...this.entries.values()].some(e=>!e.remote);}
  render(id,{controls=false,onremove}={}){
    const e=this.get(id);if(!e)return el('p',{class:'attachment-missing'},'Медиаматериал не найден в черновике.');
    const figure=el('figure',{class:'rich-media rich-media-'+e.kind,'data-attachment-id':id,contenteditable:'false'});
    if(e.missing)figure.append(el('div',{class:'attachment-missing'},icon('warning'),'Файл «'+e.name+'» недоступен. Добавьте его заново.'));
    else if(e.kind==='image'){const img=el('img',{src:e.url,alt:e.caption||e.name,loading:'lazy',referrerpolicy:'no-referrer'});img.addEventListener('error',()=>{if(!figure.querySelector('.media-load-error'))figure.append(el('p',{class:'media-load-error'},'Изображение недоступно по этому адресу.'));});figure.append(img);}
    else{const audio=el('audio',{controls:true,preload:'metadata',src:e.url,'aria-label':e.caption||e.name});audio.volume=.35;audio.addEventListener('error',()=>{if(!figure.querySelector('.media-load-error'))figure.append(el('p',{class:'media-load-error'},'Не удалось воспроизвести аудио. Проверьте формат и адрес.'));});figure.append(el('div',{class:'rich-audio-caption'},icon('audio'),e.name),audio);}
    figure.append(el('figcaption',{},e.caption||e.name,el('small',{},e.remote?'Материал по ссылке':(e.size?formatSize(e.size)+' · ':'')+'локальный файл')));
    if(controls){const caption=el('input',{type:'text',value:e.caption,placeholder:'Подпись к материалу',maxlength:500,'aria-label':'Подпись: '+e.name});caption.addEventListener('input',()=>{e.caption=caption.value;this.onchange?.();});figure.append(el('div',{class:'media-edit-controls'},caption,button('Удалить',()=>onremove?.(id),'button secondary','close')));}
    return figure;
  }
}

const encoder=new TextEncoder();
const crcTable=Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i>>>0;});
function crc32(bytes){let crc=0xffffffff;for(const byte of bytes)crc=crcTable[(crc^byte)&255]^(crc>>>8);return (crc^0xffffffff)>>>0;}
function header(size){const bytes=new Uint8Array(size);return {bytes,view:new DataView(bytes.buffer)};}
// ZIP Store: UTF-8, CRC-32 и стандартный центральный каталог; внешних зависимостей нет.
export async function createZip(files){
  const parts=[],directory=[];let offset=0;
  for(const file of files){
    const name=encoder.encode(file.name),data=file.data instanceof Blob?new Uint8Array(await file.data.arrayBuffer()):encoder.encode(file.data),crc=crc32(data);
    const local=header(30);local.view.setUint32(0,0x04034b50,true);local.view.setUint16(4,20,true);local.view.setUint16(6,0x0800,true);local.view.setUint16(12,0x21,true);local.view.setUint32(14,crc,true);local.view.setUint32(18,data.length,true);local.view.setUint32(22,data.length,true);local.view.setUint16(26,name.length,true);
    const central=header(46);central.view.setUint32(0,0x02014b50,true);central.view.setUint16(4,20,true);central.view.setUint16(6,20,true);central.view.setUint16(8,0x0800,true);central.view.setUint16(14,0x21,true);central.view.setUint32(16,crc,true);central.view.setUint32(20,data.length,true);central.view.setUint32(24,data.length,true);central.view.setUint16(28,name.length,true);central.view.setUint32(42,offset,true);
    parts.push(local.bytes,name,data);directory.push(central.bytes,name);offset+=30+name.length+data.length;
  }
  const directorySize=directory.reduce((n,b)=>n+b.length,0),end=header(22);end.view.setUint32(0,0x06054b50,true);end.view.setUint16(8,files.length,true);end.view.setUint16(10,files.length,true);end.view.setUint32(12,directorySize,true);end.view.setUint32(16,offset,true);
  return new Blob([...parts,...directory,end.bytes],{type:'application/zip'});
}
export function downloadBlob(name,blob){const url=URL.createObjectURL(blob),a=el('a',{href:url,download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);}
