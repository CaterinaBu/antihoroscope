import {useEffect,useRef} from 'react';
const FILE=import.meta.env.BASE_URL+'audio/comfortable-mystery-4-soft-loop-96kbps.mp3';
// One player per mounted application, no eager network load and no effect sounds.
export function useMusic(settings, paused=false){
 const element=useRef(null), consent=useRef(false), prefs=useRef(settings), blocked=useRef(paused);
 prefs.current=settings;blocked.current=paused;
 useEffect(()=>{
  function synchronize(){
    const cfg=prefs.current;
    if(!cfg?.music||document.hidden||blocked.current||!consent.current){element.current?.pause();return;}
    if(!element.current){const audio=new Audio();audio.preload='none';audio.src=FILE;audio.loop=true;element.current=audio;}
    element.current.volume=cfg.volume;
    element.current.play().catch(()=>{});
  }
  function gesture(){consent.current=true;synchronize();}
  function hide(){synchronize();}
  document.addEventListener('pointerdown',gesture);
  document.addEventListener('keydown',gesture);
  document.addEventListener('visibilitychange',hide);
  const pause=()=>element.current?.pause();
  window.addEventListener('pagehide',pause);
  element.current?.pause();
  return ()=>{document.removeEventListener('pointerdown',gesture);document.removeEventListener('keydown',gesture);document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',pause);element.current?.pause();element.current=null;};
 },[]);
 useEffect(()=>{
  if(element.current)element.current.volume=settings?.volume??0.5;
  if(!settings?.music||paused||document.hidden){element.current?.pause();return;}
  if(consent.current){
   if(!element.current){const audio=new Audio();audio.preload='none';audio.src=FILE;audio.loop=true;element.current=audio;}
   element.current.volume=settings.volume;element.current.play().catch(()=>{});
  }
 },[settings?.music,settings?.volume,paused]);
}
