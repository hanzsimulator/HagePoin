import {liveBoard,rushText} from './competition.mjs';
const element=(tag,cls,txt)=>{
 const n=document.createElement(tag);n.className=cls;n.textContent=txt;return n;
};
export function displayScores(node,notice,teams,results,rush,live){
 const score=liveBoard(teams,results,rush,live);
 notice.hidden=!rush;
 if(rush){
  notice.replaceChildren(element('strong','','Champion Rush · '+rush.target+' poin · Maks. '+rush.limit+' match'),element('span','',rushText(score)));
  if(score.ignored)notice.append(element('span','','Match setelah final tidak masuk hitungan.'));
 }
 node.replaceChildren();
 if(!score.board.length){
  node.append(element('p','muted','Belum ada hasil. Klasemen akan tampil setelah operator memulai match atau menyimpan hasil.'));
  return score;
 }
 const grid=element('div','scoreGrid','');
 const line=(parts,cls='')=>{
  const item=element('div','scoreLine '+cls,'');
  parts.forEach((x,i)=>item.append(x instanceof Node?x:element('span','col'+i,x)));
  grid.append(item);
 };
 line(['#','Tim',score.live?'Live':'Booyah','Kill','PL','Total'],'caption');
 score.board.forEach(t=>{
  const team=element('div','scoreName',t.name);
  if(score.winner?.id===t.id)team.append(element('small','championTag','Juara'));
  else if(rush&&!score.finish&&score.eligible.has(t.id))team.append(element('small','readyTag','Siap juara'));
  line([t.rank,team,score.live?'+'+t.added:t.booyah,t.kills,t.pp,t.total],t.rank===1?'leading':'');
 });
 node.append(grid);
 return score;
}
