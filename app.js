import {guestBroadcast,watchURL,whatsappLink} from './guest-live.mjs';
import {rulesFor,competition,rushText,liveBoard} from './competition.mjs';
import {displayScores} from './liveboard.mjs';
import {accounts} from './akun.mjs?v=hp7';
import {readTournament,reviseRound,backup} from './tournament.mjs';
import {nextMatch,matchPlan,savedForMatch,pendingScan,commitMatch} from './matches.mjs';
import {norm,valid,points,rosterIssues,leaderboard,parseImport,toCSV,fillSlots,sortedDraft} from './score.mjs';
import {scanImages,example} from './ocr.mjs';
const $=id=>document.getElementById(id);
const uid=()=>crypto.randomUUID();
const blank=()=>({id:uid(),name:'',nick:''});
const newState=()=>({teams:Array.from({length:4},blank),results:[],match:1});
const active=t=>norm(t.name)||norm(t.nick);
const KEY='hagepoin-guest-pages-v1';
const el=(tag,cls='',text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
const btn=(label,icon,callback,style='icon')=>{
 const b=el('button',style);b.title=label;b.setAttribute('aria-label',label);
 if(icon)b.innerHTML=window.icon(icon);
 if(style!=='icon')b.append(document.createTextNode(label));
 b.onclick=callback;return b;
};
function warn(which,text=''){const box=$(which);box.textContent=text;box.hidden=!text;}
let toasting;
function toast(message){
 clearTimeout(toasting);warn('toast',message);toasting=setTimeout(()=>warn('toast'),3800);
}
function ask(title,text,label,fn){
 $('confirmTitle').textContent=title;$('confirmText').textContent=text;$('yes').textContent=label;
 $('yes').onclick=()=>{$('confirm').close();fn();};$('confirm').showModal();
}
let loading=false;
let state=newState(),baseData=null,files=[],review=null,scanning=null,lastSaved=null,storeBlocked=false;
function getState(){
 try{
  lastSaved=localStorage.getItem(KEY);
  if(!lastSaved)return;
  state=readTournament(JSON.parse(lastSaved));
 }catch{storeBlocked=true;warn('storageAlert','Data di browser tidak bisa dibaca. Perubahan hanya berlaku selama halaman terbuka. Unduh CSV untuk menyimpan klasemen.');}
}
function persist(stop=false){
 if(baseData)return;
 if(cloud?.logged){cloud.save(state,stop);return;}
 try{
  if(storeBlocked)throw Error();
  if(localStorage.getItem(KEY)!==lastSaved){
   storeBlocked=true;warn('storageAlert','Ada perubahan di tab lain. Tab ini berhenti menyimpan agar data tidak tertimpa. Unduh klasemen lalu muat ulang halaman.');
   throw Error();
  }
  const s=JSON.stringify(state);localStorage.setItem(KEY,s);lastSaved=s;guestLink.changed(state,stop);
  $('storageStatus').textContent='Data tersimpan otomatis di browser ini';
  warn('storageAlert');
 }catch{
  $('storageStatus').textContent='Data hanya tersimpan selama halaman terbuka';
  if(!storeBlocked)warn('storageAlert','Penyimpanan browser penuh atau tidak tersedia. Unduh CSV agar klasemen tidak hilang.');
 }
}
let cloud=null;
const guestLink=guestBroadcast(KEY,message=>{
 if(!cloud?.logged&&!baseData){warn('shareError',message);if(message&&$('live').hidden)toast(message);}
},()=>{if(!cloud?.logged&&sharedCup==='guest'){shareToken=null;showShare();}});
getState();
let listMode=!state.teams.some(active),listIssue='';
function showRosterMode(){
 const paste=listMode&&!state.live&&!baseData&&!state.results.length;
 $('pastePanel').hidden=!paste;$('teamPanel').hidden=paste;
 $('toPaste').hidden=!!state.results.length||!!baseData;
 $('toFields').querySelector('span').textContent=state.teams.some(active)?'Periksa daftar tim':'Isi satu per satu';
}
function applyList(){
 if(state.live||busy()||review||baseData||!listMode||state.results.length)return;
 const text=$('whatsapp').value;
 listIssue='';
 try{
  const entries=text.trim()?parseImport(text):[];
  const teams=entries.length?fillSlots([],entries,uid):newState().teams;
  if(text.trim()&&!entries.length)listIssue='Isi nama dan nick di samping nomor tim.';
  if(!listIssue){
   for(const team of teams){
    const previous=state.teams.find(t=>norm(t.nick)&&norm(t.nick)===norm(team.nick));
    if(previous?.players)team.players=previous.players;
   }
   state.teams=teams;persist();renderTeams();
   $('formatHint').textContent=entries.length?usedTeams().length+' tim terbaca. Screenshot siap dipindai.':'Nama tim // Nick perwakilan · Nomor kosong dilewati';
  }
 }catch(e){listIssue=e.message;}
 if(listIssue){$('teamCount').textContent='—/12';$('formatHint').textContent='Periksa daftar sebelum melanjutkan.';}
 warn('teamError',listIssue);
}
$('whatsapp').oninput=applyList;
$('toFields').onclick=()=>{
 if(listIssue){$('whatsapp').focus();return;}
 listMode=false;renderTeams();
 if(!state.teams.some(active))$('roster').querySelector('input').focus();
};
$('toPaste').onclick=()=>{
 $('whatsapp').value=state.teams.map((t,i)=>(i+1)+'. '+(active(t)?t.name+' // '+t.nick:'')).join('\n');
 listMode=true;showRosterMode();applyList();$('whatsapp').focus();
};
function usedTeams(){return state.teams.filter(t=>norm(t.name)&&norm(t.nick)).map(t=>({...t,name:t.name.trim(),nick:t.nick.trim()}));}
const teamById=id=>state.teams.find(t=>t.id===id);
const busy=()=>!!scanning;
const locked=()=>!!(busy()||review||loading);
function reflectLock(){
 $('members').disabled=locked()||!!state.live;
 $('reset').hidden=!!cloud?.assigned;
 $('restore').hidden=!!cloud?.assigned;
 $('backup').disabled=!!baseData||!state.teams.some(active);$('restore').disabled=!!baseData||locked();
 for(const id of ['match','addTeam','import','demo','exitDemo','reset','toFields','toPaste','whatsapp','batchMode'])$(id).disabled=locked();
 $('roster').querySelectorAll('input,button').forEach(x=>x.disabled=locked());
 $('drop').disabled=locked()||!!baseData;
 for(const id of ['renameCup','cupList','newCup','account','manage'])$(id).disabled=locked()||!!baseData;
 $('reviewTip').hidden=!review;
 if(review)$('draftMessage').textContent='Draf Match '+review.match+' belum disimpan.';
 $('scan').disabled=busy()||loading;$('manual').disabled=busy()||loading;
 $('scanProgress').hidden=!busy();
 $('scan').parentNode.hidden=busy();
 if(review){
  $('scan').innerHTML=window.icon('scan')+'Periksa hasil';
  $('manual').hidden=true;
 }else{
  $('scan').innerHTML=window.icon('sparkles')+'Pindai Screenshot';
  $('manual').hidden=false;
 }
 cloud?.decorate({review,busy:busy(),demo:!!baseData});
 if(baseData)$('projects').hidden=true;
 $('demoBar').hidden=!baseData;$('demo').hidden=!!baseData;
 $('exitDemo').disabled=busy()||loading;
 $('storageStatus').parentElement.hidden=!!baseData;
 if(storeBlocked&&!cloud?.logged)$('storageStatus').textContent='Penyimpanan otomatis dijeda';
 if(locked())$('addTeam').disabled=true;
 else $('addTeam').disabled=state.teams.length>=12;
 if(state.live){
  for(const id of ['match','addTeam','import','demo','toFields','toPaste','whatsapp','batchMode','drop','scan','manual'])$(id).disabled=true;
  $('roster').querySelectorAll('input,button').forEach(x=>x.disabled=true);
 }
 refreshMode();
}
function checkRoster(requireTeams=false){
 if(!baseData&&listMode&&listIssue){warn('teamError',listIssue);if(requireTeams)$('whatsapp').focus();return false;}
 const issues=rosterIssues(state.teams);
 const visible=requireTeams?issues:issues.filter(x=>!x.message.includes('belum diisi'));
 $('members').hidden=!usedTeams().length;
 $('teamCount').textContent=usedTeams().length+'/12';
 for(const input of $('roster').querySelectorAll('input')){
  const bad=visible.some(x=>x.id===input.dataset.id&&x.field===input.dataset.field);
  input.classList.toggle('invalid',bad);input.setAttribute('aria-invalid',String(bad));
 }
 if(requireTeams&&!state.teams.some(active)){
  warn('teamError','Isi nama tim dan nick perwakilan minimal satu tim dulu.');if(!$('pastePanel').hidden)$('whatsapp').focus();else $('roster').querySelector('input')?.focus();return false;
 }
 warn('teamError',visible[0]?.message);
 if(requireTeams&&issues.length)$('roster').querySelector('.invalid')?.focus();
 return visible.length===0;
}

$('members').onclick=()=>{
 if(locked()||state.live||!usedTeams().length)return;
 const node=$('teamMembers');node.replaceChildren();warn('playerError');
 for(const t of usedTeams()){
  const label=el('label'),field=el('textarea');
  field.value=(t.players||[]).join('\n');field.dataset.id=t.id;
  field.placeholder='Nick anggota lain atau cadangan';field.maxLength=2048;
  label.append(el('strong','',t.name),el('small','','Perwakilan · '+t.nick),field);node.append(label);
 }
 $('playersDialog').showModal();
};
$('playerForm').onsubmit=e=>{
 e.preventDefault();
 if(locked()||state.live)return;
 const all=new Set(usedTeams().map(t=>norm(t.nick))),changes=[];
 for(const field of $('teamMembers').querySelectorAll('textarea')){
  const list=field.value.split(/\r?\n/).map(n=>n.trim()).filter(Boolean);
  for(const nick of list){
   if(!norm(nick)||nick.length>64||list.length>30||all.has(norm(nick))){
    warn('playerError','Periksa '+teamById(field.dataset.id).name+'. Gunakan nick unik hingga 64 karakter dan maksimal 30 anggota tambahan.');field.focus();return;
   }
   all.add(norm(nick));
  }
  changes.push([teamById(field.dataset.id),list]);
 }
 for(const [team,list] of changes){if(list.length)team.players=list;else delete team.players;}
 persist();renderTeams();$('playersDialog').close();toast('Daftar peserta disimpan.');
};


function addFromScan(row) {
 const form=$('register'),name=$('registerName'),nick=$('registerNick');
 form.reset();warn('registerError');
 const found=[...new Set((row.names||[row.candidate]).filter(v=>v&&v!=='—'&&v.length<=64))];
 $('newDescription').textContent='Posisi '+(row.place?'#'+row.place:'belum terbaca')+'. '+(found.length?'Pilih nick yang terbaca atau ketik sendiri. ':'')+'Isi nama tim untuk match ini dan selanjutnya.';
 const names=$('recognised');names.replaceChildren();
 if(found.length===1)nick.value=found[0];
 for(const n of found)names.append(btn(n,'',()=>{nick.value=n;name.focus();},'outline'));
 form.onsubmit=e=>{
  e.preventDefault();
  try{
   const entry={name:name.value.trim(),nick:nick.value.trim()};
   if(!entry.name||!entry.nick)throw Error('Isi kedua kolom terlebih dahulu.');
   const teams=fillSlots(state.teams,[entry],uid);
   const t=teams.find(t=>norm(t.name)===norm(entry.name)&&norm(t.nick)===norm(entry.nick));
   if(!t||review.rows.some(r=>r!==row&&r.team===t.id)||state.results.some(r=>r.match===review.match&&r.team===t.id))throw Error('Tim ini sudah tercatat di match yang sama.');
   row.team=t.id;row.confirmed=true;row.reason='';row.suggested=false;
   state.teams=teams;listMode=false;listIssue='';persist();
   $('newParticipant').close();renderTeams();renderDraft();
   showRanking();
  }catch(err){warn('registerError',err.message);}
 };
 $('newParticipant').showModal();
}
function renderTeams(){
 const root=$('roster');root.replaceChildren();
 state.teams.forEach((t,i)=>{
  const row=el('div','teamrow');row.append(el('span','',String(i+1).padStart(2,'0')));
  for(const [key,name,placeholder] of [['name','Nama tim','Nama tim'],['nick','Nick perwakilan','Nickname']]){
   const input=el('input');input.maxLength=64;input.placeholder=placeholder;input.value=t[key];
   input.autocomplete='off';input.spellcheck=false;input.dataset.id=t.id;input.dataset.field=key;
   input.setAttribute('aria-label',name+' '+(i+1));
   input.oninput=()=>{t[key]=input.value;checkRoster();if(!state.results.some(r=>r.team===t.id))persist();};
   input.onblur=()=>{
    const saved=state.results.some(r=>r.team===t.id);
    if(saved&&(!norm(t[key])||state.teams.some(x=>t.id!==x.id&&norm(x[key])===norm(t[key])))){
     t[key]=input.defaultValue;input.value=t[key];toast('Tim dengan riwayat harus punya nama dan nick unik.');checkRoster();
    }
    input.defaultValue=t[key];persist();
   };
   input.defaultValue=t[key];
   input.onkeydown=e=>{
    if(e.key==='Enter'){
     e.preventDefault();
     const all=[...root.querySelectorAll('input')],next=all[all.indexOf(input)+1];
     if(next)next.focus();else if(state.teams.length<12)$('addTeam').click();else $('drop').focus();
    }
   };
   row.append(input);
  }
  row.append(btn('Hapus tim '+(i+1),'x',()=>{
   if(state.results.some(r=>r.team===t.id)){warn('teamError','Tim ini punya hasil tersimpan. Hapus hasilnya di Riwayat dulu.');return;}
   const remove=()=>{if(active(t)&&i<state.teams.length-1)state.teams[i]=blank();else state.teams.splice(i,1);if(!state.teams.length)state.teams.push(blank());persist();renderTeams();};
   if(active(t))ask('Hapus tim?',(t.name||t.nick)+' akan dihapus dari daftar tim.','Hapus',remove);else remove();
  }));root.append(row);
 });
 showRosterMode();checkRoster();reflectLock();
}
$('addTeam').onclick=()=>{
 if(locked()||state.teams.length>=12)return;
 state.teams.push(blank());persist();renderTeams();$('roster').lastElementChild.querySelector('input').focus();
};
$('import').onclick=()=>{warn('bulkError');$('importer').showModal();};
$('csvFile').onclick=()=>$('csvInput').click();
$('csvInput').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 if(f.size>256000)return warn('bulkError','File terlalu besar. Gunakan maksimal 12 baris nama dan nick.');
 try{$('bulk').value=(await f.text()).replace(/^\uFEFF/,'');warn('bulkError');}catch{warn('bulkError','File gagal dibuka. Tempel daftar tim secara langsung.');}
};
$('importNow').onclick=()=>{
 try{
  const pairs=parseImport($('bulk').value);if(!pairs.length)throw Error('Tambahkan minimal satu tim.');
  const teams=fillSlots(state.teams,pairs,uid);
  const errs=rosterIssues(teams);
  if(errs.length)throw Error(errs[0].message);
  listMode=false;listIssue='';state.teams=teams;persist();renderTeams();$('bulk').value='';$('importer').close();toast(pairs.length+' tim berhasil ditambahkan.');
 }catch(err){warn('bulkError',err.message);}
};
const matches=()=>[...new Set(state.results.map(r=>r.match))].sort((a,b)=>a-b);
function selectMatch(n){
 if(locked()||loading||!n)return;
 state.match=+n;persist();warn('scanError');renderMatches();renderImages();
}
function goMatch(n){
 if(loading)return;
 if(locked())n=state.match;
 else selectMatch(n);
 location.hash='kalkulator';
 if(review){openDraft();return;}
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  const pane=$('match').closest('.scan');
  if(pane.getBoundingClientRect().bottom>window.innerHeight)pane.scrollIntoView({block:'center'});
 }));
}
function continuation(root){
 root.replaceChildren();
 const nums=matches(),next=nextMatch(state.results);
 root.hidden=!review&&!busy()&&(!nums.length||!!state.live||!!(state.rush&&allScores().finish));
 if(root.hidden)return;
 const label=el('div','continueText');
 const total=nums.length;
 label.append(el('strong','',total+' match tercatat'));
 const partial=nums.filter(m=>savedForMatch(state.results,m).length<usedTeams().length);
 if(!locked()&&!files.length&&partial.length){
  const missing=el('div','missingLinks');
  for(const m of partial)missing.append(btn('Lengkapi Match '+m,'',()=>goMatch(m),'plain'));
  label.append(missing);
 }else if(!locked())label.append(el('span','',files.length?'Gambar menunggu di Kalkulator.':'Daftar tim tetap digunakan di match berikutnya.'));
 root.append(label);
 if(locked()||files.length)root.append(btn(review?'Buka draf Match '+review.match:'Kembali ke Kalkulator','scan',()=>goMatch(state.match),'primary'));
 else if(next)root.append(btn('Lanjut ke Match '+next,'plus',()=>goMatch(next),'primary'));
}
function roundNote(){
 const root=$('roundNote'),n=state.match;
 const count=savedForMatch(state.results,n).length;
 root.hidden=!count||locked();root.replaceChildren();
 if(root.hidden)return;
 const next=nextMatch(state.results);
 root.append(el('span','',count+' dari '+usedTeams().length+' tim sudah tercatat di Match '+n+'.'));
 if(next)root.append(btn('Ke Match '+next,'plus',()=>selectMatch(next),'plain'));
}
function renderMatches(){
 const max=Math.min(999,Math.max(6,...matches().map(n=>n+1),state.match));
 const select=$('match');select.replaceChildren();
 const seen=new Set(matches());
 for(let i=1;i<=max;i++)select.add(new Option('Match '+i+(seen.has(i)?' ✓':''),i));
 select.value=String(state.match);roundNote();
 for(const id of ['filterBoard','filterHistory']){
  const filter=$(id),prev=+filter.value;
  filter.replaceChildren(new Option('Semua Match','0'));
  matches().forEach(n=>filter.add(new Option('Match '+n,n)));
  if(matches().includes(prev))filter.value=String(prev);
 }
}
$('match').onchange=()=>selectMatch(+$('match').value);
$('batchMode').onchange=()=>{warn('scanError');renderImages();};
function isBatch(){return files.length>1&&$('batchMode').value==='separate';}
function plan(){return matchPlan(state.match,files.length,isBatch(),state.results);}
function imagesInDraft(){return review?.mode==='edit'?[]:files.slice(0,review?.count??files.length);}
function clearImages(){
 files.forEach(f=>URL.revokeObjectURL(f.img.src));files=[];$('batchMode').value='separate';renderImages();
}
function big(f){
 $('largeView').src=f.img.src;$('largeView').classList.remove('zoom');$('imgTitle').textContent=f.name;$('large').showModal();
}
$('largeView').onclick=()=>$('largeView').classList.toggle('zoom');
function renderImages(){
 roundNote();
 const numbers=plan(),batch=isBatch();
 $('batchOptions').hidden=files.length<2;
 $('batchInfo').hidden=files.length<2;
 $('batchInfo').textContent=batch?'Setiap gambar dihitung terpisah sesuai urutan. Simpan satu per satu untuk melanjutkan.':'Semua gambar digabung ke Match '+state.match+'. Setiap tim hanya boleh muncul sekali.';
 const g=$('gallery');g.replaceChildren();g.hidden=!files.length;$('drop').hidden=!!files.length;
 if(!files.length)return;
 const strip=el('div','thumbs');
 files.forEach((f,i)=>{
  const item=el('div','thumb');const b=btn('Perbesar screenshot '+(i+1),'',()=>big(f),'previewImg');
  b.replaceChildren(f.img,el('span','',f.name));item.append(b);
  if(files.length>1){
   item.append(el('strong','roundLabel','Match '+(numbers[i]??'—')));
   if(batch&&i>0&&!baseData&&!locked()){
    item.append(btn('Majukan gambar '+(i+1),'',()=>{
     [files[i-1],files[i]]=[files[i],files[i-1]];renderImages();
     $('gallery').querySelectorAll('.thumb')[i-1].scrollIntoView({block:'nearest',inline:'center'});
    },'shiftImage'));
   }
  }
  if(!baseData&&!locked())item.append(btn('Hapus gambar '+(i+1),'x',()=>{URL.revokeObjectURL(f.img.src);files.splice(i,1);if(!files.length)$('batchMode').value='separate';warn('scanError');renderImages();}));
  strip.append(item);
 });
 const buttons=el('div','tools');buttons.append(el('span','plain',files.length+' gambar'));
 if(!baseData&&!locked()&&files.length<12)buttons.append(btn('Tambah gambar','plus',()=>$('files').click(),'plain'));
 g.append(strip,buttons);
}

async function attach(list){
 if(!baseData){cloud.billing();return;}
 if(state.live||locked()||loading||!list.length||(baseData&&list.some(f=>!baseData.samples.includes(f))))return;
 loading=true;const bad=[];warn('scanError');reflectLock();
 try{
  for(const f of list){
   if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>10*1024*1024){bad.push('Pilih JPG, PNG, atau WebP hingga 10 MB per gambar.');continue;}
   if(files.length>=12){bad.push('Maksimal 12 gambar sekali unggah.');break;}
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await f.arrayBuffer()))).map(x=>x.toString(16).padStart(2,'0')).join('');
   if(files.some(x=>x.hash===hash)){bad.push('Gambar yang sama sudah dipilih.');continue;}
   const img=new Image();img.alt='Hasil match '+(files.length+1);img.src=URL.createObjectURL(f);
   try{await img.decode();if(!img.naturalWidth||img.naturalHeight*img.naturalWidth>36000000)throw Error();}
   catch{URL.revokeObjectURL(img.src);bad.push('Gambar rusak atau terlalu besar. Coba screenshot lain.');continue;}
   files.push({img,name:f.name,hash});
  }
 }catch{bad.push('File gagal dibaca. Coba pilih gambar lain.');}
 finally{loading=false;reflectLock();warn('scanError',[...new Set(bad)].join(' '));renderImages();}
}
$('files').onchange=e=>{const f=[...e.target.files];e.target.value='';attach(f);};
$('drop').onclick=()=>$('files').click();
for(const id of ['drop','gallery']){
 const drop=$(id);
 for(const ev of ['dragenter','dragover','dragleave','drop'])drop.addEventListener(ev,e=>{
  e.preventDefault();drop.classList.toggle('drag',ev==='dragenter'||ev==='dragover');
  if(ev==='drop')attach([...e.dataTransfer.files]);
 });
}
document.addEventListener('paste',e=>{
 if($('kalkulator').hidden||document.querySelector('dialog[open]')||!e.clipboardData.files.length)return;
 e.preventDefault();attach([...e.clipboardData.files]);
});
$('abort').onclick=()=>scanning?.abort();
async function startScan(){
 if(busy()||loading)return;
 if(review){openDraft();return;}
 if(state.live){location.hash='live';return;}
 if(!baseData&&!cloud.active){await cloud.billing();return;}
 if(baseData&&!files.length){toast('Keluar dari contoh untuk memindai gambar sendiri.');return;}
 if((state.teams.some(active)||listIssue)&&!checkRoster(true))return;
 if(!files.length){$('files').click();return;}
 const numbers=plan();
 if(!numbers.length){warn('scanError','Sisa nomor match tidak cukup. Kurangi jumlah gambar atau pilih nomor awal yang lebih kecil.');return;}
 const current=savedForMatch(state.results,state.match);
 if(current.length>=12){
  warn('scanError','Match '+state.match+' sudah lengkap. Gunakan tombol di atas untuk lanjut atau koreksi hasil di Riwayat.');return;
 }
 const batch=isBatch(),group=batch?files.slice(0,1):files.slice();
 const other=group.find(f=>state.results.some(r=>r.hash===f.hash&&r.match!==state.match));
 const run=()=>processImages(group,batch?numbers[1]:null);
 if(other){
  const n=state.results.find(r=>r.hash===other.hash&&r.match!==state.match).match;
  ask('Screenshot pernah dipakai','Gambar yang sama tercatat di Match '+n+'. Pindai untuk Match '+state.match+'?','Pindai lagi',run);
 }else await run();
}
async function processImages(group,next){
 warn('scanError');scanning=new AbortController();reflectLock();renderImages();
 const target=state.match;
 let status='',index=0;
 const progress=(progress,message,i)=>{
  if(message)status=message;if(i!==undefined)index=i;
  const percentage=Math.round(100*progress);
  $('scanProgress').querySelector('.progressbar div').style.width=Math.max(4,percentage)+'%';
  $('progressText').textContent='Match '+target+' · '+status+' '+(group.length>1?'('+ (index+1)+'/'+group.length+') ':'')+percentage+'%';
 };
 try{
  let all;
  if(baseData){
   all=group.flatMap((file,source)=>(baseData.rows.get(file.hash)||[]).map(r=>({...r,source,hash:file.hash,team:state.teams.find(t=>t.name===r.name)?.id||''})));
  }else{
   await cloud.allowScan();
   all=await scanImages(group,usedTeams(),progress,scanning.signal,cloud.resolveScan);
  }
  const rows=pendingScan(all,state.results,target);
  if(!scanning.signal.aborted){
   if(!rows.length){warn('scanError','Hasil dari gambar ini sudah tercatat di Match '+target+'. Pilih match berikutnya atau gunakan Input Manual untuk melengkapinya.');return;}
   review={rows,match:target,mode:'ai',count:group.length,next};
   if(rows.length>12)toast('Hapus baris berlebih sebelum menyimpan.');
   if($('kalkulator').hidden)location.hash='kalkulator';
  }
 }catch(e){
  if(!scanning.signal.aborted)warn('scanError',e.scan||e.message?.startsWith('Pemindai belum')?e.message:'Pemindaian gagal. Coba gambar lebih jelas atau gunakan Input Manual.');
 }finally{
  scanning=null;reflectLock();renderImages();
  if(review)openDraft();else{renderBoard();renderHistory();}
 }
}
$('scan').onclick=startScan;
const emptyRow=()=>({team:'',place:'',kills:''});
$('manual').onclick=()=>{
 if(locked()||loading||!checkRoster(true))return;
 warn('scanError');
 if(isBatch()&&!plan().length)return warn('scanError','Pilih nomor awal yang lebih kecil untuk semua gambar.');
 const remaining=usedTeams().filter(t=>!state.results.some(r=>r.team===t.id&&r.match===state.match));
 if(!remaining.length){warn('scanError','Semua tim sudah tercatat di match ini. Pilih match lain atau koreksi di Riwayat.');return;}
 review={mode:'manual',match:state.match,count:isBatch()?1:files.length,next:isBatch()?plan()[1]:null,rows:remaining.map(t=>({...emptyRow(),team:t.id}))};openDraft();
};
$('demo').onclick=async()=>{
 if(locked()||loading||baseData)return;
 $('demo').disabled=true;
 try{
  const sample=await example(), other=await example(2);
  baseData={state,files,listIssue,listMode,samples:[sample.file,other.file],rows:new Map(),batchMode:$('batchMode').value};
  files=[];listIssue='';listMode=false;$('batchMode').value='separate';
  state={teams:sample.teams.map(t=>({...t,id:uid()})),results:[],match:1};
  renderAll();await attach([sample.file,other.file]);
  files.forEach((f,i)=>baseData.rows.set(f.hash,[sample,other][i].rows));
  if(files.length)await startScan();
 }catch{warn('scanError','Contoh gagal dibuat. Coba lagi.');}
 finally{reflectLock();}
};
$('exitDemo').onclick=()=>{
 if(!baseData||busy()||loading)return;
 review=null;clearImages();({state,files,listIssue,listMode}=baseData);$('batchMode').value=baseData.batchMode;baseData=null;
 warn('scanError');$('bulk').value='';location.hash='kalkulator';renderAll();if(listIssue)warn('teamError',listIssue);toast('Kembali ke data turnamenmu.');
};
$('openRules').onclick=()=>$('rules').showModal();
$('nickHelp').onclick=()=>$('help').showModal();
points.slice(1).forEach((n,i)=>{const box=el('div');box.append(el('span','','#'+(i+1)),el('b','',n+' poin'));$('pointGrid').append(box);});
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
function openDraft(){
 if(!review||$('review').open)return;
 reflectLock();renderImages();
 const {match,mode}=review;
 $('review').querySelector('[data-close]').setAttribute('aria-label',mode==='edit'?'Batalkan koreksi':'Tutup dan pertahankan draf di tab ini');
 $('reviewTitle').textContent=(mode==='edit'?'Edit Hasil':mode==='ai'?'Periksa Hasil Pindai':'Input Manual')+' · Match '+match;
 $('verify').hidden=mode!=='ai';
 $('queueNote').hidden=!review.next;
 $('queueNote').textContent=review.next?'Match '+match+' · '+files[0].name+' · Setelah disimpan, gambar berikutnya masuk ke Match '+review.next+'.':'';
 $('save').replaceChildren();
 $('save').innerHTML=window.icon('check')+(review.next?'Simpan & lanjut':'Simpan Hasil');
 $('reviewImages').replaceChildren();
 if(mode!=='edit'&&mode!=='live')imagesInDraft().forEach((f,i)=>{
  const b=btn('Perbesar gambar '+(i+1),'',()=>big(f),'previewImg');b.prepend(f.img.cloneNode());$('reviewImages').append(b);
 });
 const transcripts=$('transcripts');transcripts.hidden=mode!=='ai';transcripts.open=false;
 transcripts.querySelector('pre').textContent=mode==='ai'?imagesInDraft().map((f,i)=>'Gambar '+(i+1)+'\n'+(f.transcripts||[]).join('\n\nPembacaan kedua\n')).join('\n\n'):'';
 const found=new Set(review.rows.map(r=>r.team).filter(Boolean));
 const waiting=usedTeams().filter(t=>!found.has(t.id)&&!state.results.some(r=>r.team===t.id&&r.match===match));
 $('reviewNote').textContent=mode==='ai'?'Periksa posisi dan total kill tim sesuai gambar.'+(waiting.length?' Pemindai belum mengenali '+waiting.slice(0,4).map(t=>t.name).join(', ')+(waiting.length>4?' dan '+(waiting.length-4)+' lainnya':'')+'.':''):mode==='manual'?'Isi posisi dan total kill. Biarkan kedua kolom kosong untuk tim yang tidak ikut atau belum tercatat.':'Masukkan posisi akhir (1–12) dan total kill tim.';
 $('discard').textContent=mode==='edit'?'Batal':'Buang draf';
 $('moreRow').hidden=mode==='edit'||mode==='live';
 renderDraft();if(mode==='ai')showRanking();else showCorrection(review.focusIndex??-1);
 $('review').showModal();$('review').scrollTop=0;
}
function refreshSkip(){
 const unknown=review.rows.filter(r=>!r.team).length;
 $('skipLabel').hidden=review.mode!=='ai'||!unknown||unknown===review.rows.length;
 $('skipUnknown').checked=false;
 $('skipText').textContent='Lewati '+unknown+' tim yang belum dikenali dan simpan hasil tim lainnya saja.';
}
$('skipUnknown').onchange=()=>{$('checked').checked=false;warn('reviewError');};
function renderDraft(){
 refreshSkip();
 const host=$('reviewRows');host.replaceChildren();
 $('checked').checked=false;warn('reviewError');
 const changed=()=>{$('checked').checked=false;warn('reviewError');};
 review.rows.forEach((r,i)=>{
  const row=el('div','resultrow'), fields=el('div','rowfields');
  if(r.source!=null){
   const details=['Gambar '+(r.source+1),r.read?'Terbaca “'+r.read+'”':'',r.reason,r.detail].filter(Boolean).join(' · ');
   const crop=cropSquad(r);if(crop)row.append(crop);
   row.append(el('div','evidence'+(r.reason||r.detail?' warn':''),details));
   if(!r.team&&usedTeams().length<12)row.append(btn('Daftarkan tim ini','plus',()=>addFromScan(r),'plain registerLink'));
  }
  const sel=el('select');sel.add(new Option('Pilih tim',''));
  for(const t of usedTeams())sel.add(new Option(t.name+' ('+t.nick+')',t.id));
  sel.value=r.team;sel.onchange=()=>{r.team=sel.value;r.reason='';r.suggested=false;r.confirmed=!!sel.value;refreshSkip();changed();};
  const label=(name,node)=>{const box=el('label','',name);box.append(node);fields.append(box);};
  const output=el('output');
  const calc=()=>{output.textContent=valid(r.place,1,12)&&valid(r.kills,0,99)?String(points[+r.place]+ +r.kills):'—';};
  label('Tim',sel);
  for(const [prop,name,min,max] of [['place','Placement',1,12],['kills','Kill tim',0,99]]){
   const n=el('input');n.type='number';n.inputMode='numeric';n.min=min;n.max=max;n.step=1;n.placeholder='—';n.value=r[prop]??'';
   n.oninput=()=>{r[prop]=n.value;changed();calc();};
   label(name,n);
  }
  label('Poin',output);calc();
  if(review.mode!=='edit'&&review.mode!=='live')fields.append(btn('Hapus baris '+(i+1),'x',()=>{review.rows.splice(i,1);renderDraft();}));
  row.append(fields);host.append(row);
 });
 $('moreRow').disabled=review.rows.length>=12;
}
$('moreRow').onclick=()=>{
 review.rows.push(emptyRow());renderDraft();$('reviewRows').lastElementChild.querySelector('select').focus();
};
function endDraft(){
 $('review').close();review=null;reflectLock();renderImages();renderBoard();renderHistory();operator();
}
$('discard').onclick=()=>endDraft();
$('reopen').onclick=openDraft;
$('save').onclick=()=>{
 if(!review||busy())return;
 const {match,mode,next,count}=review;
 let rows=review.rows;
 if(mode==='ai'&&rows.some(r=>!r.team)){
  if($('skipUnknown').checked&&!$('skipLabel').hidden)rows=rows.filter(r=>r.team);
  else return warn('reviewError','Pilih tim yang belum dikenali, atau centang opsi untuk melewatinya.');
 }
 let updated;
 try{updated=mode==='edit'?reviseRound(state,review,usedTeams()):commitMatch(state,usedTeams(),{...review,rows},uid);}
 catch(err){return warn('reviewError',err.message);}
 if(mode==='ai'&&!$('checked').checked)return warn('reviewError','Centang verifikasi setelah memeriksa semua hasil.');
 if(mode==='live')delete updated.live;
 state=updated;
 if(!baseData)listMode=false;
 persist();endDraft();
 if(mode!=='edit'){
  for(const f of files.splice(0,count))URL.revokeObjectURL(f.img.src);
  if(!files.length)$('batchMode').value='separate';
  $('filterBoard').value='0';$('filterHistory').value='0';
  warn('scanError');
  location.hash=next&&files.length?'kalkulator':'klasemen';
 }
 renderAll();
 toast(baseData?'Hasil contoh dihitung.':cloud.logged?'Hasil Match '+match+' siap disinkronkan.':$('storageAlert').hidden?'Hasil Match '+match+' tersimpan.':'Hasil diperbarui di tab ini.');
 if(next&&files.length&&mode!=='edit'){
  // Save first, then start only the next image. A cancelled or failed scan
  // leaves the rest of the queue available and earlier matches untouched.
  if(mode==='manual')$('manual').click();else startScan();
 }
};
function emptyView(root,history=false){
 const section=el('div','empty');section.innerHTML=window.icon(history?'clock':'trophy');
 section.append(el('strong','',history?'Belum ada riwayat match':'Klasemen belum tersedia'),el('span','','Simpan hasil match di Kalkulator untuk melihatnya di sini.'),btn('Buka Kalkulator','',()=>location.hash='kalkulator','outline'));
 root.append(section);
}
function table(root,headers){
 const scroll=el('div','scroll'),tbl=el('table'),tr=tbl.createTHead().insertRow(),body=tbl.createTBody();
 headers.forEach(h=>tr.append(el('th','',h)));
 scroll.append(tbl);root.append(scroll);
 return (vals,win=false)=>{
  const line=body.insertRow();if(win)line.className='winner';
  vals.forEach((v,i)=>{
   const td=line.insertCell();td.dataset.label=({'Poin Placement':'Poin PL','Total Poin':'Total','Placement':'Posisi'})[headers[i]]||headers[i];if(v instanceof Node)td.append(v);else td.textContent=v;
   if(headers[i]==='Total Poin')td.className='total';
  });
 };
}
const teamLabel=t=>{const name=el('div');name.append(el('b','',t.name),el('small','',t.nick));return name;};
const filtered=id=>state.results.filter(r=>!+$(id).value||r.match===+$(id).value);
function renderBoard(){
 continuation($('continueBoard'));
 const summary=allScores(),root=$('board'),rows=+$('filterBoard').value?leaderboard(usedTeams(),filtered('filterBoard')):summary.board;root.replaceChildren();
 const info=$('rushSummary');
 info.hidden=!state.rush||!!+$('filterBoard').value;
 if(!info.hidden){
  info.replaceChildren(el('strong','',summary.winner?'Juara Champion Rush':'Champion Rush'),el('span','',rushText(summary)));
  if(summary.ignored)info.append(el('span','','Hasil setelah final tetap tersimpan di Riwayat dan tidak masuk klasemen total.'));
 }
 $('copyBoard').disabled=!rows.length;$('export').disabled=!rows.length;$('tieTip').hidden=!rows.length;
 const listed=matches().filter(n=>!+$('filterBoard').value||n===+$('filterBoard').value);
 const incomplete=listed.filter(n=>state.results.filter(r=>r.match===n).length<usedTeams().length);
 warn('incomplete',incomplete.length?'Sebagian tim belum tercatat di Match '+incomplete.join(', ')+'. Klasemen hanya menghitung hasil yang sudah masuk.':'');
 if(!rows.length)return emptyView(root);
 if(+$('filterBoard').value){
  const add=table(root,['Peringkat','Tim','Placement','Poin PL','Kill','Total Poin']);
  for(const t of rows)add(['#'+t.rank,teamLabel(t),'#'+t.last,t.pp,t.kills,t.total],t.rank===1);
  return;
 }
 const add=table(root,['Peringkat','Tim',summary.live?'Live':'Match','Booyah','Kill','Poin Placement','Total Poin']);
 for(const t of rows){
  const title=teamLabel(t);
  if(summary.winner?.id===t.id)title.append(el('span','championTag','Juara'));
  else if(state.rush&&!summary.finish&&!summary.incomplete)title.append(el('span','readyTag',summary.eligible.has(t.id)?'Siap juara':Math.max(0,state.rush.target-t.total)+' poin lagi'));
  add(['#'+t.rank,title,summary.live?'+'+t.added:t.matches,t.booyah,t.kills,t.pp,t.total],t.rank===1);
 }
}
function renderHistory(){
 continuation($('continueHistory'));
 const root=$('history');root.replaceChildren();
 const rows=filtered('filterHistory').sort((a,b)=>b.match-a.match||a.place-b.place);
 if(!rows.length)return emptyView(root,true);
 const add=table(root,['Match','Tim','Placement','Kill','Poin Placement','Total Poin','Aksi']);
 for(const r of rows){
  const actions=el('div'),t=teamById(r.team);
  const canEdit=()=>{
   if(locked()){toast('Selesaikan pemindaian atau draf di Kalkulator dulu.');return false;}
   return true;
  };
  actions.append(btn('Edit hasil '+t.name,'pen',()=>{
   if(!canEdit())return;
   const rows=savedForMatch(state.results,r.match).map(x=>({...x})).sort((a,b)=>a.place-b.place);
   const focusIndex=rows.findIndex(x=>x.id===r.id);
   review={mode:'edit',match:r.match,rows,focusIndex};openDraft();
   $('reviewNote').textContent='Koreksi hasil Match '+r.match+'. Kamu bisa menukar posisi dua tim sebelum menyimpan.';
   const activeRow=$('reviewRows').children[focusIndex];
   activeRow.classList.add('selectedRow');
   activeRow.querySelector('input').focus();activeRow.scrollIntoView({block:'center'});
  }),btn('Hapus hasil '+t.name,'trash',()=>{
   if(!canEdit())return;
   ask('Hapus hasil?',t.name+' · Match '+r.match+' akan dihapus. Poin klasemen akan dihitung ulang.','Hapus',()=>{
    state.results=state.results.filter(x=>x.id!==r.id);state.match=nextMatch(state.results)??state.match;persist();renderAll();toast('Hasil dihapus.');
   });
  }));
  add([r.match,teamLabel(t),'#'+r.place,r.kills,points[r.place],points[r.place]+r.kills,actions]);
 }
}
$('review').addEventListener('close',()=>{
 if(['edit','live'].includes(review?.mode)){review=null;reflectLock();renderImages();operator();}
});
$('filterBoard').onchange=renderBoard;$('filterHistory').onchange=renderHistory;
$('export').onclick=()=>{
 const csv=toCSV(exportBoard());
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 const link=el('a');link.href=url;link.download='HagePoin-Klasemen'+(baseData?'-Contoh':'')+(+$('filterBoard').value?'-Match-'+$('filterBoard').value:'')+'.csv';
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2500);
};
$('reset').onclick=()=>{
 if(locked())return;
 ask('Reset turnamen?','Semua tim dan hasil match akan dihapus dari '+(baseData?'contoh ini.':cloud.logged?'turnamen yang sedang dipilih. Tautan live ikut dimatikan. Turnamen lain dan akses pindai tetap utuh.':'browser ini. Link live ikut dimatikan. Unduh klasemen lebih dulu jika diperlukan.'),'Reset turnamen',()=>{
  listMode=true;listIssue='';$('whatsapp').value='';$('formatHint').textContent='Nama tim // Nick perwakilan · Nomor kosong dilewati';state=newState();clearImages();persist(true);shareToken=null;renderAll();warn('scanError');location.hash='kalkulator';
 });
};
let shareRequest=0,sharedCup=null,shareToken=null;
function refreshMode(){
 const rush=state.rush;
 $('modeBar').hidden=!$('adminArea').hidden;
 $('modeLabel').textContent=rush?'Champion Rush':'Mode standar';
 $('modeHint').textContent=rush?rush.target+' poin · Maks. '+rush.limit+' match':'Poin placement + kill';
 $('configureRush').innerHTML=window.icon(rush?'pen':'trophy')+(rush?'Atur mode':'Champion Rush');
 $('modeBar').classList.toggle('rushOn',!!rush);
 $('configureRush').disabled=locked()||!!state.live;
 $('liveBanner').hidden=!state.live||!$('live').hidden||!$('adminArea').hidden;
 if(state.live)$('liveBannerText').textContent='Match '+state.live.match+' sedang berjalan. Kelola kill dan placement di Live Poin.';
}
function allScores(){return liveBoard(usedTeams(),state.results,state.rush,state.live);}
function exportBoard(){return +$('filterBoard').value?leaderboard(usedTeams(),filtered('filterBoard')):allScores().board;}
$('configureRush').onclick=()=>{
 if(locked()||state.live)return;
 $('rushOn').checked=!!state.rush;
 $('rushTarget').value=state.rush?.target??80;$('rushLimit').value=state.rush?.limit??10;
 $('rushOn').onchange();$('rushDialog').showModal();
};
$('rushOn').onchange=()=>{$('rushTarget').disabled=$('rushLimit').disabled=!$('rushOn').checked;};
$('rushForm').onsubmit=e=>{
 e.preventDefault();if(locked()||state.live)return;
 if($('rushOn').checked)state.rush=rulesFor({target:+$('rushTarget').value,limit:+$('rushLimit').value});
 else delete state.rush;
 $('rushDialog').close();persist();renderAll();
 toast(state.rush?'Champion Rush aktif.':'Mode standar aktif.');
};
function livePreview(){
 return displayScores($('liveScores'),$('liveRush'),usedTeams(),state.results,state.rush,state.live);
}
function operator(){
 if($('live').hidden)return;
 const root=$('operatorRows'),buttons=$('liveActions'),teams=usedTeams(),draft=state.live;
 const num=draft?.match??nextMatch(state.results);
 const desc=$('operatorHint');
 root.replaceChildren();buttons.replaceChildren();warn('operatorError');
 const score=livePreview();
 $('liveRound').textContent=num&&(!score.finish||draft)?'Match '+num:'Selesai';
 if(locked()){
  desc.textContent=review?'Ada draf yang perlu diperiksa.':'Proses sedang berlangsung…';
  if(review)buttons.append(btn('Buka draf','pen',openDraft,'outline'));return;
 }
 if(!draft){
  if(!teams.length||rosterIssues(state.teams).length||listIssue){
   desc.textContent='Lengkapi nama dan nick perwakilan setiap tim di Kalkulator sebelum mulai.';
   buttons.append(btn('Atur daftar tim','users',()=>location.hash='kalkulator','outline'));return;
  }
  if(score.finish||!num||(state.rush&&num>state.rush.limit)){
   desc.textContent=score.finish?'Champion Rush selesai. Kamu bisa meninjau hasil di klasemen.':'Batas match tercapai. Periksa hasil di Riwayat.';
   buttons.append(btn('Lihat klasemen','trophy',()=>location.hash='klasemen','outline'));return;
  }
  desc.textContent='Tambahkan kill saat pertandingan berlangsung. Isi posisi akhir saat tim tereliminasi. Poin sementara akan tampil di tautan penonton yang aktif.';
  buttons.append(btn('Mulai Match '+num,'play',()=>{
   if(locked()||state.live)return;
   state.live={match:num,rows:teams.map(t=>({team:t.id,kills:0,place:''}))};
   listMode=false;persist();renderAll();
  },'primary'));return;
 }
 desc.textContent='Gunakan + dan − untuk mengubah kill. Posisi bisa diisi saat tim tereliminasi.';
 const head=el('div','operatorLine opHead');
 for(const col of ['Tim','Kill','Posisi','Poin'])head.append(el('span','',col));
 root.append(head);
 for(const row of draft.rows){
  const team=teamById(row.team),line=el('div','operatorLine');
  const tally=el('strong','opPoints'),step=el('div','stepper'),value=el('input');
  value.type='number';value.inputMode='numeric';value.min=0;value.max=99;value.step=1;
  value.setAttribute('aria-label','Kill '+team.name);
  const position=el('select');position.setAttribute('aria-label','Posisi '+team.name);
  position.add(new Option('—',''));for(let i=1;i<=12;i++)position.add(new Option('#'+i,i));
  position.value=row.place;
  const minus=btn('Kurangi kill '+team.name,'',()=>change(row.kills-1),'step');
  const plus=btn('Tambah kill '+team.name,'',()=>change(row.kills+1),'step');
  minus.textContent='−';plus.textContent='+';
  const paint=()=>{
   minus.disabled=row.kills===0;plus.disabled=row.kills===99;value.value=row.kills;
   tally.textContent=row.kills+(points[row.place]||0);
  };
  function change(kills){
   if(locked()||state.live!==draft)return;
   if(!valid(kills,0,99)){paint();warn('operatorError','Gunakan angka 0 sampai 99 untuk kill.');return;}
   row.kills=+kills;warn('operatorError');paint();persist();livePreview();
  }
  value.onchange=()=>change(value.value);
  value.onkeydown=e=>{if(e.key==='Enter')value.blur();};
  position.onchange=()=>{
   const place=position.value?+position.value:'';
   if(place&&draft.rows.some(r=>r!==row&&r.place===place)){
    position.value=row.place;warn('operatorError','Posisi #'+place+' sudah digunakan. Kosongkan posisi tim lain dulu.');return;
   }
   row.place=place;change(row.kills);
  };
  step.append(minus,value,plus);paint();
  line.append(el('strong','',team.name),step,position,tally);
  root.append(line);
 }
 buttons.append(btn('Batalkan match','',()=>ask('Batalkan Match '+num+'?','Hanya kill dan posisi sementara pada match ini yang dihapus.','Batalkan match',()=>{
  delete state.live;persist();renderAll();
 }),'plain'),btn('Periksa & simpan','check',()=>{
  if(locked()||state.live!==draft)return;
  review={mode:'live',rows:structuredClone(draft.rows),match:num,count:0,next:null};
  openDraft();
  $('reviewTitle').textContent='Finalisasi Match '+num;
  $('reviewNote').textContent='Lengkapi posisi akhir dan periksa kill semua tim. Hasil ini menggantikan poin sementara saat disimpan.';
  $('discard').textContent='Kembali ke live';
 },'primary'));
}
let shareListed=false;
function external(label,href,style='outline'){
 const a=el('a',style,label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;
}
function showShare(){
 if($('live').hidden)return;
 const actions=$('shareButtons'),hint=$('shareHint'),status=$('liveStatus');
 const enabled=!!shareToken&&!baseData&&sharedCup===(cloud.logged?cloud.cupId:'guest');
 status.textContent=enabled?'Publik':'Privat';status.classList.toggle('online',enabled);actions.replaceChildren();
 if(baseData){hint.textContent='Mode contoh hanya bisa dilihat di perangkat ini.';return;}
 if(!enabled){
  if(cloud.assigned){
   hint.textContent='Pemilik turnamen bisa mengaktifkan link publik. Setelah aktif, kamu bisa menyalinnya di sini.';
   actions.append(btn('Periksa link','reset',()=>shareUpdate(),'outline'));return;
  }
  hint.textContent='Bagikan klasemen lewat GitHub Pages. Penonton bisa melihat nama tim dan poin tanpa login.';
  const name=el('input'),listed=el('input');listed.type='checkbox';
  if(!cloud.logged){
   name.placeholder='Nama turnamen (opsional)';name.maxLength=60;name.setAttribute('aria-label','Nama turnamen publik');
   actions.append(name);
  }else{
   const label=el('label','listToggle');label.append(listed,document.createTextNode('Tampilkan juga di daftar turnamen publik'));actions.append(label);
  }
  actions.append(btn('Buat link publik','radio',()=>{
   if(!usedTeams().length||rosterIssues(state.teams).length||listIssue)return warn('shareError','Isi nama tim dan nick perwakilan di Kalkulator terlebih dahulu.');
   const index=listed.checked;
   ask('Bagikan Live Poin?',(index?'Turnamen akan muncul di daftar publik. ':'Siapa pun yang punya link bisa menonton. ')+
    'Hanya nama turnamen, nama tim, dan skor yang ditampilkan. '+(!cloud.logged?'Kelola link dari browser ini. Link tamu berakhir setelah 7 hari tanpa perubahan skor atau tim.':'Kamu bisa mematikan link kapan saja.'),
    'Aktifkan link',()=>shareUpdate(index?'publish':'start',name.value));
  },'primary'),external('Lihat daftar publik',watchURL(),'plain'));
  return;
 }
 hint.textContent='Penonton bisa melihat skor tanpa login. Skor diperbarui setiap 5 detik.'+
  (!cloud.logged?' Kelola link di browser ini. Link berakhir setelah 7 hari tanpa perubahan.':shareListed?' Turnamen ini muncul di daftar publik.':'');
 const url=watchURL(shareToken);
 const input=el('input');input.value=url;input.readOnly=true;input.setAttribute('aria-label','Link publik Live Poin');input.onclick=()=>input.select();
 actions.append(input,btn('Salin link','',e=>copyResult(url,e.currentTarget),'primary'),external('WhatsApp',whatsappLink(url),'outline waLink'),external('Buka tayangan',url));
 if(!cloud.assigned)actions.append(btn('Matikan link','',()=>ask('Hentikan tayangan?','Link ini tidak bisa dipakai lagi. Poin dan riwayat tetap tersimpan.','Matikan',()=>shareUpdate('stop')),'plain'));
}
async function shareUpdate(command='status',title){
 const request=++shareRequest;
 if(baseData){showShare();return;}
 const guest=!cloud.logged,id=guest?'guest':cloud.cupId;
 const current=()=>request===shareRequest&&!baseData&&id===(cloud.logged?cloud.cupId:'guest');
 if(sharedCup!==id){shareToken=null;sharedCup=id;}
 warn('shareError');
 if(!$('live').hidden){
  $('shareButtons').replaceChildren();
  $('liveStatus').classList.remove('online');$('liveStatus').textContent='Memeriksa';
  $('shareHint').textContent='Memeriksa status link…';
 }
 try{
  if(guest&&command==='start'&&(storeBlocked||localStorage.getItem(KEY)!==lastSaved))throw Error('Muat ulang halaman sebelum membagikan klasemen.');
  const data=guest?await guestLink.command(command,state,title):await cloud.share(command);
  if(!current()||(!guest&&data.cup!==id))return;
  shareToken=data.token;shareListed=!!data.listed;
  showShare();
  if(command!=='status')toast(shareToken?'Link publik aktif.':'Link dinonaktifkan.');
 }catch(e){
  if(!current())return;
  $('liveStatus').textContent='Periksa ulang';
  $('shareHint').textContent='Status link belum bisa dipastikan.';
  $('shareButtons').replaceChildren(btn('Periksa lagi','reset',()=>shareUpdate(),'outline'));
  warn('shareError',e.message);
 }
}

const pages={live:['Live','Poin','Catat kill dan posisi tim saat match berlangsung.'],adminArea:['Dashboard','Admin','Kelola peserta, kode trial, top up, dan turnamen.'],kalkulator:['HAGE','POIN','Hitung kill dan placement dari screenshot atau input manual.'],klasemen:['Klasemen','Tim','Lihat total poin dan peringkat tim di setiap match.'],riwayat:['Riwayat','Match','Periksa dan koreksi hasil pertandingan yang tersimpan.']};
function navigate(keepScroll=false){
 const hash=location.hash.slice(1),tab=hash==='admin'&&cloud?.admin?'adminArea':['klasemen','riwayat','live'].includes(hash)?hash:'kalkulator';
 if(tab==='adminArea')cloud.dashboard();
 $('projects').hidden=!cloud?.logged||tab==='adminArea'||!!baseData;
 for(const id of Object.keys(pages)){
  $(id).hidden=tab!==id;
  const a=document.querySelector('nav a[href="#'+id+'"]');
  if(!a)continue;
  if(tab===id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
 }
 const [title,accent,desc]=pages[tab];$('heroTitle').replaceChildren(document.createTextNode(title+' '),el('em','',accent));$('heroDesc').textContent=desc;
 document.title=title+' '+accent+' Free Fire | HagePoin';
 refreshMode();renderBoard();renderHistory();operator();if(tab==='live')shareUpdate();if(!keepScroll)window.scrollTo(0,0);
}
window.addEventListener('hashchange',()=>navigate());
function renderAll(){renderTeams();renderMatches();renderImages();renderBoard();renderHistory();operator();}
cloud=accounts({
 toast,warn,ask,btn,refresh:reflectLock,
 canChange:()=>!locked()&&!baseData,
 hasImages:()=>!!files.length,
 disable:value=>{loading=value;reflectLock();operator();},
 reset(data,preserveImages=false,keepScroll=false){
  scanning?.abort();review=null;baseData=null;storeBlocked=false;listIssue='';state=newState();if(!preserveImages)clearImages();
  $('whatsapp').value='';$('bulk').value='';$('copyText').value='';$('reviewRows').replaceChildren();$('rankingPreview').replaceChildren();
  $('filterBoard').value='0';$('filterHistory').value='0';warn('storageAlert');warn('scanError');
  if(data)state=readTournament(data);
  listMode=!state.teams.some(active);renderAll();navigate(keepScroll);
 }
});
if(lastSaved&&!storeBlocked){try{guestLink.changed(state);}catch{toast('Link publik tidak terbaca. Periksa penyimpanan browser.');}}
renderAll();navigate();cloud.init();
$('drop').onclick=()=>cloud.billing();


function showCorrection(index=-1){
 const ai=review.mode==='ai';
 $('rankingPreview').hidden=true;$('correction').hidden=false;$('backToRank').hidden=!ai;
 if(ai)$('reviewTitle').textContent='Koreksi Hasil · Match '+review.match;
 $('review').scrollTop=0;
 if(index>=0){
  const row=$('reviewRows').children[index];if(!row)return;
  row.querySelector('select').focus();row.scrollIntoView({block:'center'});
 }
}
function cropSquad(r){
 if(!r.region||!files[r.source])return null;
 const {left,top,width,height}=r.region;
 const c=el('canvas','lineimage');c.width=width;c.height=height;
 c.setAttribute('aria-label','Cuplikan tim posisi '+r.place);
 c.getContext('2d').drawImage(files[r.source].img,left,top,width,height,0,0,width,height);
 return c;
}
function matchText(rows,match,isDraft){
 const sorted=sortedDraft(rows);
 const lines=['*HagePoin · HASIL MATCH '+match+(isDraft?' (SEMENTARA)':'')+'*',''];
 let kills=0,pointsSum=0,complete=true;
 sorted.forEach((r,i)=>{
  const pl=valid(r.place,1,12)?points[+r.place]:null;
  const team=teamById(r.team)?.name||'BELUM TERIDENTIFIKASI';
  const score=pl!=null&&valid(r.kills,0,99)?pl+ +r.kills:null;
  if(score==null)complete=false;else{kills+=+r.kills;pointsSum+=score;}
  lines.push((i+1)+'. '+team+(r.suggested?' (cek nick)':'')+' · *'+(score??'—')+' poin*',
   '   #'+(r.place||'?')+' ('+(pl??'?')+' PL) + '+(valid(r.kills,0,99)?r.kills:'?')+' kill');
 });
 if(complete)lines.push('','Total kill '+kills+' · Total poin '+pointsSum);
 for(const r of rows.filter(r=>!r.team&&r.names))lines.push('','Periksa tim #'+r.place+' — '+r.names.join(', '));
 return lines.join('\n');
}
async function copyResult(value,b){
 try{
  await navigator.clipboard.writeText(value);
  const label=b.textContent;b.textContent='Tersalin';setTimeout(()=>{b.textContent=label;},1600);
 }catch{
  $('copyText').value=value;$('copyFallback').showModal();$('copyText').select();
 }
}
$('copyBoard').onclick=()=>{
 const rows=filtered('filterBoard'),n=+$('filterBoard').value;
 const text=n?matchText(rows,n,!$('incomplete').hidden):['*HagePoin · KLASEMEN'+($('incomplete').hidden?'':' SEMENTARA')+'*','',...(state.rush?[rushText(allScores()),'']:[]),...exportBoard().map(t=>t.rank+'. '+t.name+' · *'+t.total+' poin* ('+t.pp+' PL + '+t.kills+' kill)')].join('\n');
 copyResult(text,$('copyBoard'));
};
function showRanking(){
 $('reviewTitle').textContent='Hasil Match '+review.match;
 $('correction').hidden=true;$('rankingPreview').hidden=false;
 $('review').scrollTop=0;
 const panel=$('rankingPreview');panel.replaceChildren();
 const rows=sortedDraft(review.rows),unmatched=rows.filter(r=>!r.team);
 const openTeams=usedTeams().filter(t=>!rows.some(r=>r.team===t.id)&&!state.results.some(x=>x.team===t.id&&x.match===review.match));
 const totalled=rows.filter(r=>valid(r.place,1,12)&&valid(r.kills,0,99));
 const done=rows.length>0&&totalled.length===rows.length;
 const killSum=totalled.reduce((a,r)=>a+ +r.kills,0);
 const summary=el('div','rankHeader');
 summary.append(el('strong','',rows.length+' tim'+(done?'  ·  '+killSum+' kill  ·  '+(killSum+totalled.reduce((n,r)=>n+points[+r.place],0))+' poin':'  ·  Periksa angka yang kosong')));
 const tools=el('div','tools');
 tools.append(btn('Lihat gambar','zoom',()=>imagesInDraft().length===1?big(files[0]):showCorrection(),'plain'),
 btn('Salin hasil','',e=>copyResult(matchText(rows,review.match,true),e.currentTarget),'plain'));
 summary.append(tools);panel.append(summary);
 if(unmatched.length||openTeams.length){
  const box=el('div','need');
  if(unmatched.length===1&&openTeams.length===1&&unmatched[0].place&&unmatched[0].names){
   const r=unmatched[0],team=openTeams[0];
   const askLine=el('div','askLine');
   askLine.append(el('strong','', 'Apakah tim '+(+r.place===1?'Booyah':'posisi #'+r.place)+' adalah '+team.name+'?'),
   btn('Ya, cocok','check',()=>{
    r.team=team.id;r.reason='';r.suggested=false;r.confirmed=true;
    renderDraft();showRanking();
   },'outline'));
   box.append(askLine,el('span','','Nick '+team.nick+' belum ditemukan. Periksa empat pemain sebelum memilih tim.'));
   const crop=cropSquad(r);if(crop)box.append(crop);
   else if(r.names)box.append(el('span','',r.names.join(' · ')));
  }else{
   if(unmatched.length) {
    box.append(el('strong','',unmatched.length+' tim belum dikenali.'));
    box.append(el('span','',usedTeams().length?'Pilih tim lewat tombol edit atau cek kembali nick perwakilan.':'Daftarkan tim dari hasil pembacaan, lalu periksa total kill dan posisi.'));
    if(usedTeams().length<12)box.append(btn('Daftarkan tim','plus',()=>addFromScan(unmatched[0]),'outline registerFirst'));
   }
   if(openTeams.length)box.append(el('span','','Belum cocok di match ini — '+openTeams.map(t=>t.name+' ('+t.nick+')').join(', ')));
  }
  panel.append(box);
 }
 const tbl=el('table','rankTable'),header=tbl.createTHead().insertRow();
 ['No.','Tim','Placement','Poin PL','Kill','Total',''].forEach(x=>header.append(el('th','',x)));
 const tb=tbl.createTBody();
 rows.forEach((r,i)=>{
  const tr=tb.insertRow(),team=teamById(r.team),idx=review.rows.indexOf(r);
  if(!team)tr.className='unmatched';
  const cell=(txt,cls='')=>{const td=tr.insertCell();td.className=cls;td.textContent=txt;return td;};
  cell(String(i+1));const t=cell('');
  t.append(el('b','',team?.name||'Belum teridentifikasi'));
  const note=r.confirmed?'Dikonfirmasi':r.suggested?'Cek nick · '+r.read+' ≈ '+team?.nick:!team&&r.candidate?'Terbaca “'+r.candidate+'”':r.reason||r.read||team?.nick;
  if(note)t.append(el('small',r.suggested||r.reason?'uncertain':'',note));
  const pl=valid(r.place,1,12)?points[+r.place]:null;
  cell(pl!=null?'#'+r.place:'—');cell(pl??'—');
  const k=cell(valid(r.kills,0,99)?r.kills:'—');if(r.numbers)k.title=r.detail;
  cell(totalled.includes(r)?pl+ +r.kills:'—','total');
  cell('').append(btn('Edit posisi '+(r.place||'?'),'pen',()=>showCorrection(idx)));
 });
 panel.append(tbl);
 const note=el('div','rankHint');
 note.append(el('span','',rows.some(r=>r.region)?'Posisi dibaca dari urutan kiri lalu kanan. Cek nick bertanda oranye.':'Periksa hasil sebelum menyimpan.'),btn('Koreksi hasil','pen',()=>showCorrection(),'plain'));
 panel.append(note);
}
$('backToRank').onclick=showRanking;

$('backup').onclick=()=>{
 try{
  const content=backup(state);
  const url=URL.createObjectURL(new Blob([content],{type:'application/json'}));
  const a=el('a');a.href=url;a.download='HagePoin-'+matches().length+'-match.json';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2500);
 }catch(e){toast(e.message);}
};
$('restore').onclick=()=>$('restoreFile').click();
$('restoreFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';
 if(!file||locked()||baseData)return;
 if(file.size>5*1024*1024)return toast('Maksimal 5 MB untuk file cadangan.');
 try{
  const data=readTournament(JSON.parse(await file.text()),true);
  if(locked()||baseData)return;
  const total=new Set(data.results.map(r=>r.match)).size;
  ask('Pulihkan turnamen?',data.teams.filter(active).length+' tim dan '+total+' match akan menggantikan daftar, hasil, dan antrean gambar di '+(cloud.logged?'turnamen ini. Tautan live akan dimatikan.':'browser ini.'),'Pulihkan',()=>{
   clearImages();state=data;listIssue='';listMode=!state.teams.some(active);$('whatsapp').value='';
   $('filterHistory').value='0';$('filterBoard').value='0';warn('scanError');persist(true);shareToken=null;renderAll();
   location.hash=state.results.length?'klasemen':'kalkulator';toast('Data turnamen dipulihkan.');
  });
 }catch{toast('File tidak valid. Pilih cadangan JSON yang diunduh dari HagePoin.');}
};
window.addEventListener('beforeunload',e=>{
 if(cloud.dirty||(baseData?baseData.files.length:(review||busy()||loading||files.length))){e.preventDefault();e.returnValue=true;}
});
