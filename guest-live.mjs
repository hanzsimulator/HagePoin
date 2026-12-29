import {url,key} from './config.mjs';
export const home='https://hanzsimulator.github.io/HagePoin/';
export const watchURL=token=>home+'live.html'+(token?'#'+token:'');
export const whatsappLink=link=>'https://wa.me/?text='+encodeURIComponent('Live Poin · HagePoin\n'+link);
export const validToken=s=>/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s);
// Only public fields leave the guest browser. Team numbers replace local identifiers.
export function projection(state,title){
 const teams=state.teams.filter(t=>t.name.trim()&&t.nick.trim());
 const ids=new Map(teams.map((t,i)=>[t.id,String(i+1)]));
 const row=r=>({team:ids.get(r.team),place:r.place,kills:r.kills});
 return {title,teams:teams.map(t=>({id:ids.get(t.id),name:t.name.trim(),nick:'-'})),
  results:state.results.filter(r=>ids.has(r.team)).map(r=>({...row(r),match:r.match})),
  ...(state.live?{live:{match:state.live.match,rows:state.live.rows.filter(r=>ids.has(r.team)).map(row)}}:{}),
  ...(state.rush?{rush:{limit:state.rush.limit,target:state.rush.target}}:{})};
}
export async function endpoint(rpc,args){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);
 const body=JSON.stringify(args);
 try{
  const res=await fetch(url+'/rest/v1/rpc/'+rpc,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},
    signal:ctrl.signal,cache:'no-store',body,keepalive:body.length<28000});
  const data=await res.json();
  if(!res.ok){
   if(data?.code==='P0001')throw Object.assign(Error(data.message),{known:true});
   throw Error();
  }
  return data;
 }catch(e){if(e.known)throw e;throw Error('Tidak bisa menghubungi server Live Poin. Periksa koneksi lalu coba lagi.');}
 finally{clearTimeout(timer);}
}
export function guestBroadcast(storageKey,notice,expired){
 const keyName=storageKey+'-public-v1';
 const read=()=>{
  const item=JSON.parse(localStorage.getItem(keyName)||'null');
  return validToken(item?.secret)?item:null;
 };
 let chain=Promise.resolve(),timer,retry,latest=null;
 const queue=job=>{chain=chain.catch(()=>{}).then(job);return chain;};
 const store=item=>localStorage.setItem(keyName,JSON.stringify(item));
 async function send(item,action,state){
  if(read()?.secret!==item.secret)return {token:null};
  const data=state?projection(state,item.title):null;
  if(data&&!data.teams.length)action='status';
  const result=await endpoint('hage_guest_sync',{p_key:item.secret,p_action:action,p_data:action==='status'?null:data});
  if(read()?.secret!==item.secret)return {token:null};
  if(!result.token){localStorage.removeItem(keyName);latest=null;}
  return result;
 }
 function background(){
  clearTimeout(timer);clearTimeout(retry);
  const item=read();
  if(!item||(!latest&&!item.stopping))return;
  const snapshot=latest;
  queue(async()=>{
   if(read()?.secret!==item.secret||read()?.stopping!==item.stopping||snapshot!==latest)return;
   if(!item.stopping&&JSON.stringify(snapshot)!==JSON.stringify(JSON.parse(localStorage.getItem(storageKey))))return;
   const {token}=await send(item,item.stopping?'stop':'update',item.stopping?null:snapshot);
   if(snapshot===latest)latest=null;
   if(!token)expired();
   notice('');
  }).catch(()=>{
   notice(item.stopping?'Link belum berhasil dimatikan. Sambungkan internet untuk mencoba lagi.':'Poin belum terkirim. Pembaruan akan dicoba lagi otomatis.');
   retry=setTimeout(background,7000);
  });
 }
 function changed(state,stop=false){
  const item=read();if(!item)return;
  latest=JSON.parse(localStorage.getItem(storageKey))||structuredClone(state);
  clearTimeout(timer);clearTimeout(retry);
  if(stop||item.stopping){store({...item,stopping:true});background();}
  else timer=setTimeout(background,300);
 }
 function command(action,state,title){
  const snapshot=structuredClone(state);
  return queue(async()=>{
   let item=read();
   if(action==='start'&&!item){
    latest=null;item={secret:crypto.randomUUID(),title:title?.trim()||'HAGE POIN'};
    store(item);
   }
   if(!item)return {token:null};
   if(action==='stop'||item.stopping){
    clearTimeout(timer);clearTimeout(retry);
    store({...item,stopping:true});
    return send(item,'stop');
   }
   if(action==='start')return send(item,'start',snapshot);
   return send(item,'status');
  });
 }
 window.addEventListener('online',()=>{if(latest)background();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&latest)background();});
 return {command,changed};
}
