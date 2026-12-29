import {url,key} from './config.mjs';
import {displayScores} from './liveboard.mjs';
const $=id=>document.getElementById(id);
let version=null,loading=false,active=true,token=location.hash.slice(1);
function status(label,online=false){
 $('watchStatus').textContent=label;$('watchStatus').classList.toggle('online',online);
}
function unavailable(){
 status('Tidak aktif');version=null;active=false;
 $('viewerScores').replaceChildren();$('viewerRush').hidden=true;$('viewerRush').replaceChildren();
 $('cupName').textContent='Live Poin';$('watchMatch').textContent='Siaran tidak tersedia.';
 $('viewerTime').textContent='Tautan tidak berlaku atau sudah dinonaktifkan. Minta tautan terbaru ke panitia.';
 document.title='Live Poin | HagePoin';
}
async function load(){
 if(loading)return;
 if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(token)){unavailable();return;}
 loading=true;$('reloadBoard').disabled=true;$('viewerError').hidden=true;
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
 try{
  const response=await fetch(url+'/rest/v1/rpc/hage_board',{method:'POST',signal:controller.signal,headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({p_token:token,p_version:version}),cache:'no-store'});
  if(!response.ok)throw Error();
  const result=await response.json();
  if(!result){unavailable();return;}
  active=true;
  if(result.board){
   const {title,teams,results,rush,live}=result.board;
   const score=displayScores($('viewerScores'),$('viewerRush'),teams,results,rush,live);
   $('cupName').textContent=title;document.title=title+' · Live Poin | HagePoin';
   $('watchMatch').textContent=score.live?'Match '+score.live+' berjalan · Poin sementara':score.finish?'Final · Match '+score.finish:new Set(results.map(r=>r.match)).size+' match tersimpan';
   $('viewerTime').textContent='Diperbarui '+new Date(result.updated).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit',second:'2-digit'})+' WIB · Otomatis setiap 5 detik.';
   version=result.version;
  }
  status('Live',true);
 }catch{
  status('Terputus');$('viewerError').textContent='Pembaruan tertunda. Periksa internet atau coba lagi.';$('viewerError').hidden=false;
 }finally{clearTimeout(timeout);loading=false;$('reloadBoard').disabled=false;}
}
$('reloadBoard').onclick=load;
setInterval(()=>{if(!document.hidden&&active)load();},5000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load();});
window.addEventListener('hashchange',()=>location.reload());
load();
