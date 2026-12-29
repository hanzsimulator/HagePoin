import {displayScores} from './liveboard.mjs';
import {watchURL,validToken,endpoint,whatsappLink} from './guest-live.mjs';
const $=id=>document.getElementById(id);
let version=null,loading=false,active=true;
const token=location.hash.slice(1);
const status=(label,online=false)=>{
 $('watchStatus').textContent=label;$('watchStatus').classList.toggle('online',online);
};
function unavailable(){
 status('Tidak aktif');version=null;active=false;
 $('viewerScores').replaceChildren();$('viewerRush').hidden=true;$('viewerRush').replaceChildren();
 $('cupName').textContent='Live Poin';$('watchMatch').textContent='Siaran tidak tersedia.';
 $('viewerTime').textContent='Link tidak berlaku atau sudah dimatikan. Minta link terbaru ke panitia.';
 $('watchShare').hidden=true;
 document.title='Live Poin | HagePoin';
}
function directory(boards){
 status(boards.length+' turnamen',!!boards.length);
 $('watchMatch').textContent='Pilih turnamen untuk melihat klasemen tanpa login.';
 const data=JSON.stringify(boards);
 if(data===version)return;
 version=data;
 const entries=document.createDocumentFragment();
 if(!boards.length){
  const msg=document.createElement('div');
  msg.className='emptyBoards';
  const title=document.createElement('strong');
  title.textContent='Belum ada turnamen yang ditampilkan';
  msg.append(title,'Jika panitia membagikan link khusus, buka link tersebut untuk menonton.');
  entries.append(msg);
 }
 for(const b of boards){
  if(!validToken(b.token))continue;
  const row=document.createElement('a'),name=document.createElement('strong'),details=document.createElement('span'),cta=document.createElement('span');
  row.href=watchURL(b.token);row.className='publicCup';
  name.textContent=b.title;details.textContent=b.teams+' tim · '+(b.live?'Match '+b.live+' berlangsung':'Klasemen');
  cta.textContent='Lihat skor →';row.append(name,details,cta);entries.append(row);
 }
 $('viewerScores').replaceChildren(entries);
}
async function load(){
 if(loading)return;
 if(token&&!validToken(token)){unavailable();return;}
 loading=true;$('reloadBoard').disabled=true;$('viewerError').hidden=true;
 try{
  if(!token){directory(await endpoint('hage_public_boards',{}));return;}
  const result=await endpoint('hage_board',{p_token:token,p_version:version});
  if(!result){unavailable();return;}
  active=true;
  if(result.board){
   const {title,teams,results,rush,live}=result.board;
   const score=displayScores($('viewerScores'),$('viewerRush'),teams,results,rush,live);
   $('cupName').textContent=title;document.title=title+' · Live Poin | HagePoin';
   $('watchMatch').textContent=score.live?'Match '+score.live+' berjalan · Poin sementara':score.finish?'Final · Match '+score.finish:results.length?new Set(results.map(r=>r.match)).size+' match tersimpan':teams.length+' tim · Menunggu match pertama';
   $('viewerTime').textContent='Diperbarui '+new Date(result.updated).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit',second:'2-digit'})+' WIB · Otomatis setiap 5 detik.';
   version=result.version;
  }
  $('watchShare').hidden=false;
  status('Live',true);
 }catch{
  status('Terputus');$('viewerError').textContent='Pembaruan tertunda. Periksa internet atau coba lagi.';$('viewerError').hidden=false;
 }finally{loading=false;$('reloadBoard').disabled=false;}
}
if(!token){
 $('scoresTitle').textContent='Turnamen publik';
 $('watchMatch').textContent='Memuat daftar turnamen…';
 $('allPublic').hidden=true;
 document.title='Turnamen Publik · Live Poin | HagePoin';
}else{
 const link=watchURL(token);
 $('watchWA').href=whatsappLink(link);
 $('copyURL').onclick=async()=>{
  try{await navigator.clipboard.writeText(link);
   $('copyURL').textContent='Tersalin';setTimeout(()=>$('copyURL').textContent='Salin link',1700);
  }catch{$('manualCopy').hidden=false;$('manualCopy').value=link;$('manualCopy').select();}
 };
}
$('reloadBoard').onclick=load;
setInterval(()=>{if(!document.hidden&&active)load();},5000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load();});
window.addEventListener('hashchange',()=>location.reload());
load();
