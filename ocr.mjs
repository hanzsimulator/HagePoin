export async function scanImages(){ throw Error('Masuk untuk memindai screenshot.'); }
export async function example(match=1){
 const canvas=document.createElement('canvas');canvas.width=1440;canvas.height=654;
 const c=canvas.getContext('2d');
 c.fillStyle='#17212e';c.fillRect(0,0,1440,654);
 const label=(text,x,y,size,color='#fff',align='left')=>{c.textAlign=align;c.fillStyle=color;c.font='bold '+size+'px Arial';c.fillText(text,x,y);};
 label('HASIL MATCH '+match,80,78,41,'#ff9a50');
 label('BATTLE ROYALE',1350,78,32,'#f5f7fa','right');
 const line=(arr,y,col,sz)=>arr.forEach((text,i)=>label(text,[150,367,880,1260][i],y,sz,col,i<1||i>1?'center':'left'));
 line(['RANK','NICKNAME','TEAM KILLS','DAMAGE'],172,'#ced7e3',34);
 const demo=match===2?[['Vortex','Axel',7,3810],['Falcon','Nara',9,4320],['Phoenix','Raka',4,2130],['Orion','Vino',3,2895]]:[['Phoenix','Raka',8,4290],['Orion','Vino',11,5370],['Vortex','Axel',6,3100],['Falcon','Nara',4,2600]];
 demo.forEach(([name,nick,k,d],i)=>{
  c.fillStyle=i%2?'#253142':'#313e50';c.fillRect(42,203+i*104,1356,94);
  line(['#'+(i+1),nick,''+k,''+d],265+i*104,'#fff',44);
 });
 const blob=await new Promise(res=>canvas.toBlob(res));
 return {rows:demo.map(([name,read,kills],i)=>({name,read,kills,place:i+1})),file:new File([blob],'Contoh hasil match '+match+'.png',{type:'image/png'}),teams:demo.map(([name,nick])=>({name,nick}))};
}
