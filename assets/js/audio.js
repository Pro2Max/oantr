import {$,el,icon,button,notify} from './core.js';

export async function enhanceAudio(root=document){
  for(const box of root.querySelectorAll('.audio-archive')){
    if(box.dataset.enhanced)continue;box.dataset.enhanced='true';
    const audio=$('audio',box);let context;
    try{
      const Context=window.AudioContext||window.webkitAudioContext;
      if(!Context)continue;
      context=new Context();
      const response=await fetch(audio.getAttribute('src'));if(!response.ok)throw new Error('audio');
      const buffer=await context.decodeAudioData(await response.arrayBuffer());
      const samples=buffer.getChannelData(0),bins=600,peaks=[];
      for(let i=0;i<bins;i++){const start=Math.floor(i*samples.length/bins),end=Math.floor((i+1)*samples.length/bins);let peak=0;for(let j=start;j<end;j++)peak=Math.max(peak,Math.abs(samples[j]));peaks.push(peak);}
      await context.close();context=null;
      const canvas=el('canvas',{'aria-label':'Звуковая волна архивной записи',role:'img',class:'waveform'});
      const duration=Number.isFinite(audio.duration)?audio.duration:buffer.duration;
      const format=n=>Math.floor((Number.isFinite(n)?n:0)/60).toString().padStart(2,'0')+':'+Math.floor((Number.isFinite(n)?n:0)%60).toString().padStart(2,'0');
      const time=el('output',{class:'mono audio-time'},'00:00 / '+format(duration));
      const play=button('Воспроизвести',async()=>{if(audio.paused){try{await audio.play();}catch{notify('Не удалось воспроизвести запись. Попробуйте стандартный плеер.');audio.hidden=false;}}else audio.pause();},'button audio-play','play');
      const seek=el('input',{type:'range',min:0,max:duration,step:0.01,value:0,'aria-label':'Позиция в записи',oninput:e=>{audio.currentTime=Number(e.target.value);draw();}});
      const volume=el('input',{type:'range',min:0,max:1,step:0.01,value:0.35,'aria-label':'Громкость',oninput:e=>{audio.volume=Number(e.target.value);}});audio.volume=.35;
      const controls=el('div',{class:'audio-controls'},play,time,el('label',{class:'volume'},icon('volume'),el('span',{class:'sr-only'},'Громкость'),volume));
      const custom=el('div',{class:'audio-custom'},el('div',{class:'audio-label mono'},'ОАНТР · ФОНОТЕКА / PCM'),canvas,el('label',{class:'seek'},el('span',{class:'sr-only'},'Перемотка записи'),seek),controls);
      box.insertBefore(custom,audio);audio.hidden=true;
      const fallback=el('details',{class:'audio-fallback'},el('summary',{},'Стандартный аудиоплеер'),audio);audio.hidden=false;box.append(fallback);
      function draw(){const w=canvas.clientWidth||600,h=96,dpr=window.devicePixelRatio||1;canvas.width=w*dpr;canvas.height=h*dpr;const ctx=canvas.getContext('2d');if(!ctx){custom.remove();fallback.open=true;return;}ctx.scale(dpr,dpr);ctx.clearRect(0,0,w,h);const ratio=audio.currentTime/duration;for(let i=0;i<bins;i++){const x=i*w/bins;ctx.fillStyle=i/bins<ratio?'#d9a66a':'#70879b';const bh=Math.max(2,peaks[i]*h*.9);ctx.fillRect(x,(h-bh)/2,Math.max(1,w/bins*.65),bh);}ctx.fillStyle='#b7c2cb';ctx.fillRect(0,h/2,w,1);}
      const update=()=>{seek.value=audio.currentTime;time.textContent=format(audio.currentTime)+' / '+format(duration);draw();};
      audio.addEventListener('timeupdate',update);audio.addEventListener('play',()=>{play.replaceChildren(icon('pause'),'Пауза');});
      const reset=()=>play.replaceChildren(icon('play'),'Воспроизвести');audio.addEventListener('pause',reset);audio.addEventListener('ended',reset);
      audio.addEventListener('error',()=>{custom.hidden=true;fallback.open=true;notify('Не удалось загрузить аудиозапись.');});
      new ResizeObserver(draw).observe(canvas);draw();
    }catch{if(context)context.close().catch(()=>{});audio.hidden=false;box.append(el('p',{class:'micro'},'Визуализация недоступна. Используйте стандартный аудиоплеер.'));}
  }
}
