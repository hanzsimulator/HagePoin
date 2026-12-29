// Public GitHub Pages build. Account data and payments stay on the account site.
const $=id=>document.getElementById(id);
const site='https://ffschool-hanggar.sapphireflag16.chatgpt.site/';
export function accounts(ui){
 const go=hash=>{
  const open=()=>location.assign(site+'#'+hash);
  if(ui.hasImages()||!$('backup').disabled){
   ui.ask('Buka HagePoin untuk akun?','Data tamu tersimpan di browser ini. Gunakan Riwayat dan unduh cadangan untuk memindahkannya ke akun. Unggah ulang gambar setelah masuk.','Lanjutkan',open);
  }else open();
 };
 $('account').onclick=()=>go('masuk');
 $('signup').onclick=()=>go('daftar');
 $('trial').onclick=()=>go('trial');
 return {
  logged:false,active:false,dirty:false,assigned:false,admin:false,
  init(){
   const hash=location.hash.slice(1);
   if(['admin','masuk','daftar','trial','vip'].includes(hash)||/^redeem=HP7-[A-F0-9]{20}$/i.test(hash))location.replace(site+'#'+hash);
  },
  login:()=>go('masuk'),billing:()=>go('vip'),
  decorate({review,busy,demo}){
   $('signup').disabled=$('account').disabled;
   $('trial').hidden=demo||busy||!!review;
   $('trial').disabled=$('account').disabled;
   const note=$('accessNote');note.replaceChildren();
   if(demo||busy||review)return;
   $('scan').innerHTML=window.icon('lock')+'Buka Pindai';
   note.append(ui.btn('Pindai dengan akun VIP','',()=>go('vip'),'plain'));
  }
 };
}
