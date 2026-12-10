'use strict';
const $=id=>document.getElementById(id), form=$('entry'), kinds=['Lost','Found'], categories=['Accessories','Electronics','Books','Bags','Other'], key='findback-v1';
const imageURI=/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/;
let rows=[],editing=null;
const msg=s=>{$('message').textContent=s};
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
const validDate=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const valid=r=>r&&/^[a-f\d-]{36}$/.test(r.id)&&kinds.includes(r.kind)&&categories.includes(r.category)&&typeof r.name==='string'&&r.name.trim()&&r.name.length<=80&&typeof r.landmark==='string'&&r.landmark.trim()&&r.landmark.length<=100&&validDate(r.date)&&(r.photo===''||(typeof r.photo==='string'&&r.photo.length<=65000&&imageURI.test(r.photo)));
try{const data=JSON.parse(localStorage.getItem(key)??'[]');if(!Array.isArray(data)||data.length>35||!data.every(valid)||new Set(data.map(r=>r.id)).size!==data.length)throw Error();rows=data;}catch{msg('Saved records could not be read. Check your browser storage.');}
function persist(next,text){try{localStorage.setItem(key,JSON.stringify(next));}catch{msg('This browser could not save the record.');return false;}rows=next;draw();msg(text);return true;}
function reset(){editing=null;form.reset();$('date').value=today();$('form-title').textContent='Log an item';$('save').textContent='Save locally';$('cancel').hidden=true;$('clear-label').hidden=true;}
async function readPhoto(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5_000_000)throw Error('Choose a JPEG, PNG or WebP photo under 5 MB.');
 let bmp;try{bmp=await createImageBitmap(file,{resizeWidth:320,resizeQuality:'high'});}catch{throw Error('That photo could not be opened.');}
 try{const c=document.createElement('canvas'), px=Math.min(1,320/Math.max(bmp.width,bmp.height));c.width=Math.max(1,Math.round(bmp.width*px));c.height=Math.max(1,Math.round(bmp.height*px));const ctx=c.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bmp,0,0,c.width,c.height);let s=c.toDataURL('image/jpeg',.74);if(s.length>65000)s=c.toDataURL('image/jpeg',.52);if(s.length>65000||!imageURI.test(s))throw Error('Choose a smaller photo.');return s;}finally{bmp.close();}
}
const parts=s=>new Set(s.toLocaleLowerCase().normalize('NFKC').split(/[^\p{L}\p{N}]+/u).filter(x=>x.length>1));
const overlap=(a,b)=>{const y=parts(b);return [...parts(a)].some(x=>y.has(x));};
function pairs(){
 const out=[];
 for(const a of rows.filter(x=>x.kind==='Lost'))for(const b of rows.filter(x=>x.kind==='Found')){
   if(a.category!==b.category)continue;
   const landmark=overlap(a.landmark,b.landmark), name=overlap(a.name,b.name), days=(Date.parse(b.date)-Date.parse(a.date))/86400000;
   if(days<0||days>14||(!landmark&&!name))continue;
   const factors=['same category',...(name?['shared item words']:[]),...(landmark?['shared landmark words']:[]),days===0?'same day':days+' days apart'];
   out.push({a,b,factors,score:Number(name)*3+Number(landmark)*2+Number(days<=3)});
 }
 return out.sort((a,b)=>b.score-a.score);
}
function draw(){
 const filter=$('filter').value,q=$('q').value.trim().toLocaleLowerCase(), matches=rows.filter(r=>(filter==='All'||r.kind===filter)&&[r.name,r.landmark,r.category].some(x=>x.toLocaleLowerCase().includes(q))).sort((a,b)=>b.date.localeCompare(a.date));
 $('empty').hidden=Boolean(matches.length);$('records').replaceChildren();
 for(const r of matches){
   const n=$('card').content.cloneNode(true), img=n.querySelector('img'), edit=n.querySelector('.edit'), remove=n.querySelector('.remove'), confirm=n.querySelector('.confirm');
   n.querySelector('h3').textContent=r.name;n.querySelector('.meta').textContent=[r.kind,r.category,r.landmark,r.date].join(' · ');
   if(r.photo){img.src=r.photo;img.hidden=false;}
   edit.onclick=()=>{editing=r.id;for(const k of ['kind','name','category','landmark','date'])$(k).value=r[k];$('photo').value='';$('clear-photo').checked=false;$('clear-label').hidden=!r.photo;$('form-title').textContent='Edit item';$('save').textContent='Save changes';$('cancel').hidden=false;$('name').focus();};
   remove.onclick=()=>{confirm.hidden=false;confirm.querySelector('.no').focus();};
   confirm.querySelector('.no').onclick=()=>{confirm.hidden=true;remove.focus();};
   confirm.querySelector('.yes').onclick=()=>{if(persist(rows.filter(x=>x.id!==r.id),'Record deleted.')&&editing===r.id)reset();};
   $('records').append(n);
 }
 const suggestions=pairs();$('pairs').replaceChildren();$('nomatch').hidden=Boolean(suggestions.length);
 for(const {a,b,factors} of suggestions.slice(0,30)){const li=document.createElement('li'), title=document.createElement('strong'), why=document.createElement('p');title.textContent=a.name+' ↔ '+b.name;why.textContent=factors.join(', ');li.append(title,why);$('pairs').append(li);}
}
form.onsubmit=async e=>{
 e.preventDefault();const button=$('save');if(button.disabled)return;button.disabled=true;
 try{
   const old=rows.find(x=>x.id===editing);if(!old&&rows.length>=35){msg('The notebook holds up to 35 items. Remove one first.');return;}
   const r={id:old?.id??crypto.randomUUID(),photo:$('clear-photo').checked?'':old?.photo??''};
   for(const k of ['kind','name','category','landmark','date'])r[k]=$(k).value.trim();
   if(!valid(r)||r.date>today()){msg('Enter an item name, public landmark, and a date no later than today.');return;}
   if($('photo').files[0])r.photo=await readPhoto($('photo').files[0]);
   if(old&&!rows.some(x=>x.id===old.id)){msg('That record was deleted before the change was saved.');return;}
   if(persist(old?rows.map(x=>x.id===old.id?r:x):[...rows,r],old?'Changes saved locally.':'Record saved locally. Nothing was posted.'))reset();
 }catch(err){msg(err.message);}finally{button.disabled=false;}
};
$('q').oninput=draw;$('filter').onchange=draw;$('cancel').onclick=reset;
reset();draw();
