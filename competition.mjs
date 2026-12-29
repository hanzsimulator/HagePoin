import {leaderboard,points,valid} from './score.mjs';
export function rulesFor(raw){
 if(!raw)return null;
 const {target,limit}=raw;
 if(!Number.isInteger(target)||!valid(target,1,999)||!Number.isInteger(limit)||!valid(limit,1,999))throw Error('Isi target dan batas match antara 1 dan 999.');
 return {target,limit};
}
export function extras(s){
 const result={};
 if(s.rush)result.rush=rulesFor(s.rush);
 if(s.live){
  const {match,rows}=s.live;
  if(!Number.isInteger(match)||!valid(match,1,999)||!Array.isArray(rows)||rows.length>12||s.results.some(r=>r.match===match))throw Error('Draf live tidak valid.');
  const places=new Set(),teams=new Set();
  const clean=rows.map(({team,kills,place})=>{
   if(!s.teams.some(t=>t.id===team)||teams.has(team)||!Number.isInteger(kills)||!valid(kills,0,99)||
     (place!==''&&(!Number.isInteger(place)||!valid(place,1,12)||places.has(place))))throw Error('Hasil live tidak valid.');
   if(place!=='')places.add(place);teams.add(team);
   return {team,place,kills};
  });
  result.live={match,rows:clean};
 }
 return result;
}
// Results are always rebuilt in match order so corrections can undo a title.
export function competition(teams,results,rush){
 const normal=()=>({board:leaderboard(teams,results),eligible:new Set(),winner:null});
 if(!rush)return normal();
 const {limit,target}=rulesFor(rush);
 const rounds=new Map(),totals=new Map(teams.map(t=>[t.id,0]));
 for(const r of results){
  if(!rounds.has(r.match))rounds.set(r.match,[]);
  rounds.get(r.match).push(r);
 }
 const max=Math.max(0,...rounds.keys());
 let champion=null,finish=null,incomplete=null,reason='',tied=false;
 for(let m=1;m<=Math.min(limit,max);m++){
  const group=rounds.get(m)||[];
  const first=group.find(r=>r.place===1);
  if(!first||group.length!==teams.length||!teams.length){incomplete=m;break;}
  // Reaching the threshold in the very match that gives Booyah is insufficient.
  const won=totals.get(first.team)>=target;
  for(const r of group)totals.set(r.team,totals.get(r.team)+points[r.place]+r.kills);
  if(won){champion=first.team;finish=m;reason='booyah';break;}
  if(m===limit){finish=m;reason='limit';}
 }
 const last=finish??limit;
 const board=leaderboard(teams,results.filter(r=>r.match<=last));
 if(reason==='limit'){
  tied=board[1]?.rank===1;
  if(!tied)champion=board[0]?.id;
 }
 if(champion){
  const previous=board.findIndex(t=>t.id===champion);
  board.unshift(...board.splice(previous,1));
  const equal=(a,b)=>a.total===b.total&&a.booyah===b.booyah&&a.kills===b.kills&&a.last===b.last;
  board.forEach((t,i)=>{t.rank=i>1&&equal(t,board[i-1])?board[i-1].rank:i+1;});
 }
 const eligible=new Set([...totals].filter(([,value])=>value>=target).map(([key])=>key));
 return {board,eligible,winner:board.find(t=>t.id===champion)||null,finish,reason,incomplete,tied,ignored:max>last,target,limit};
}
export function liveBoard(teams,results,rush,live){
 const summary=competition(teams,results,rush);
 if(!live||summary.finish||results.some(r=>r.match===live.match))return summary;
 const byTeam=new Map(summary.board.map(t=>[t.id,t]));
 const board=teams.map(team=>{
  const draft=live.rows.find(r=>r.team===team.id);
  const item=byTeam.get(team.id)||{...team,total:0,kills:0,pp:0,booyah:0,matches:0,last:13};
  const k=draft?.kills??0,p=points[draft?.place]||0;
  return {...item,kills:item.kills+k,pp:item.pp+p,total:item.total+k+p,booyah:item.booyah+Number(draft?.place===1),last:draft?.place||13,added:k+p};
 });
 const diff=(a,b)=>b.total-a.total||b.booyah-a.booyah||b.kills-a.kills||a.last-b.last;
 board.sort((a,b)=>diff(a,b)||a.name.localeCompare(b.name));
 board.forEach((t,i)=>t.rank=i&&!diff(t,board[i-1])?board[i-1].rank:i+1);
 return {...summary,board,live:live.match};
}
export function rushText(score){
 if(score.winner)return 'Juara · '+score.winner.name+' · '+(score.reason==='booyah'?'Booyah setelah mencapai target':'Peringkat pertama di batas match')+' · Match '+score.finish;
 if(score.tied)return 'Peringkat teratas seri di batas match. Tentukan pemenang sesuai aturan panitia.';
 if(score.incomplete)return 'Lengkapi Match '+score.incomplete+' untuk memastikan status Champion Rush.';
 const ready=score.board.filter(t=>score.eligible.has(t.id)).map(t=>t.name);
 return ready.length?'Siap juara dengan Booyah berikutnya · '+ready.join(', '):'Capai '+score.target+' poin, lalu raih Booyah di match berikutnya atau sesudahnya.';
}
