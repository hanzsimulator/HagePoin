export function linesFromTSV(tsv){
 const words=[];
 for(const line of (tsv||'').split('\n')){
  const cols=line.split('\t');
  if(cols[0]!=='5'||!cols[11]?.trim())continue;
  const x=+cols[6],y=+cols[7],w=+cols[8],h=+cols[9];
  words.push({x:x+w/2,y:y+h/2,h,w,conf:+cols[10],text:cols[11].trim()});
 }
 const lines=[];
 for(const word of words.sort((a,b)=>a.y-b.y)){
  const group=lines.slice(-3).reverse().find(l=>Math.abs(l.y-word.y)<Math.max(5,Math.min(l.h,word.h)*.59));
  if(group){
   group.y+=(word.y-group.y)/(group.words.length+1);
   group.h=Math.min(group.h,word.h);
   group.words.push(word);
  }else lines.push({y:word.y,h:word.h,words:[word]});
 }
 return lines.map(l=>{l.words.sort((a,b)=>a.x-b.x);l.text=l.words.map(w=>w.text).join(' ');return l;});
}
