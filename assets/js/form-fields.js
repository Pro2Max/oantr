import {el,normalize} from './core.js';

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
