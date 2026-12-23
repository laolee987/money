'use strict';
/* Browser only. Read values from a CSV/TSV or from a sheet in an XLSX without
   evaluating formulas, macros, links, or XML entities. Nothing leaves the tab. */
const InputData = (()=>{
 function csvRows(raw){
   let text=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
   const first=text.split('\n')[0], sep=first.includes('\t')?'\t':first.includes(';')?';':',';
   const rows=[];let quoted=false,cell='',row=[],end=false;
   for(let i=0;i<=text.length;i++){
     const ch=i===text.length?'\n':text[i];
     if(quoted){
       if(ch==='"'&&text[i+1]==='"'){cell+='"';i++}
       else if(ch==='"'){quoted=false;end=true}
       else cell+=ch;
     }else if(ch===sep||ch==='\n'){
       row.push(cell.trim());cell='';end=false;
       if(row.length>100)throw Error('資料欄位太多，請只保留月份與收入。');
       if(ch==='\n'){if(row.some(s=>s!==''))rows.push(row);row=[]}
       if(rows.length>2000)throw Error('資料列過多，請確認只匯入月報。');
     }else if(ch==='"'&&!cell.trim()&&!end){quoted=true;cell=''}
     else if(end&&ch.trim())throw Error('引號後有多餘文字，請檢查 CSV。');
     else cell+=ch;
   }
   if(quoted)throw Error('CSV 引號未成對。');
   return rows;
 }
 const all=(el,tag)=>Array.from(el.getElementsByTagNameNS('*',tag));
 const first=(el,tag)=>el.getElementsByTagNameNS('*',tag)[0];
 const xml=str=>{
   if(/<!DOCTYPE|<!ENTITY/i.test(str))throw Error('請使用標準 Excel 活頁簿。');
   const d=new DOMParser().parseFromString(str,'application/xml');
   if(first(d,'parsererror'))throw Error('工作表 XML 損壞。');
   return d;
 };
 async function workbook(bytes){
   const view=new DataView(bytes),u=new Uint8Array(bytes);
   const int=(i)=>view.getUint32(i,true),short=i=>view.getUint16(i,true);
   let e=u.length-22;
   for(;e>=Math.max(0,u.length-65557);e--)if(int(e)===0x06054b50)break;
   if(e<0||int(e)!==0x06054b50||short(e+10)>1024)throw Error('需要標準未加密的 .xlsx 檔，或改存 CSV。');
   const decoder=new TextDecoder('utf-8',{fatal:true}),dir=new Map();
   let j=int(e+16);
   for(let i=0;i<short(e+10);i++){
     if(int(j)!==0x02014b50)throw Error('活頁簿目錄損壞。');
     const l=short(j+28),key=decoder.decode(u.subarray(j+46,j+46+l));
     dir.set(key,{method:short(j+10),size:int(j+24),comp:int(j+20),offset:int(j+42)});
     j+=46+l+short(j+30)+short(j+32);
   }
   async function read(name){
     const f=dir.get(name);
     if(!f||!name.startsWith('xl/')||name.includes('..'))throw Error('工作表不存在。');
     const o=f.offset;
     if(f.size>6000000||int(o)!==0x04034b50)throw Error('工作表過大或格式不符。');
     const s=o+30+short(o+26)+short(o+28),packed=u.subarray(s,s+f.comp);
     if(f.method===0)return xml(decoder.decode(packed));
     if(f.method!==8||!window.DecompressionStream)throw Error('瀏覽器無法解壓縮，請改存 CSV。');
     const data=new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
     const parts=[];let n=0;
     for(;;){
       const {done,value}=await data.read();if(done)break;
       n+=value.length;if(n>f.size){await data.cancel();throw Error('工作表解壓縮大小不符。')}
       parts.push(value);
     }
     if(n!==f.size)throw Error('活頁簿不完整。');
     return xml(decoder.decode(await new Blob(parts).arrayBuffer()));
   }
   const wb=await read('xl/workbook.xml'),rels=await read('xl/_rels/workbook.xml.rels');
   const links=new Map(all(rels,'Relationship').filter(r=>!r.hasAttribute('TargetMode')||r.getAttribute('TargetMode')==='Internal').map(r=>[r.getAttribute('Id'),r.getAttribute('Target')]));
   const sheets=all(wb,'sheet').filter(r=>!['hidden','veryHidden'].includes(r.getAttribute('state'))).map(r=>{
     const rel=links.get(r.getAttribute('r:id')||r.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'))||'';
     return {name:r.getAttribute('name'),path:rel.startsWith('/')?rel.slice(1):'xl/'+rel};
   }).filter(r=>r.path.startsWith('xl/worksheets/'));
   if(!sheets.length)throw Error('找不到可見的工作表。');
   const base=first(wb,'workbookPr')?.getAttribute('date1904');
   const offset=(base==='1'||base==='true')?24107:25569;
   const strs=dir.has('xl/sharedStrings.xml')?all(await read('xl/sharedStrings.xml'),'si').map(n=>all(n,'t').map(t=>t.textContent).join('')):[];
   async function load(i){
     const doc=await read(sheets[i].path), rows=[];
     for(const row of all(doc,'row')){
       const out=[];
       for(const cell of all(row,'c')){
         let col=0;
         for(const c of (cell.getAttribute('r')||'').replace(/[0-9]/g,''))col=col*26+c.charCodeAt(0)-64;
         if(col<1||col>100)continue;
         const type=cell.getAttribute('t'),v=first(cell,'v')?.textContent||'';
         let d=type==='s'?(strs[+v]??''):type==='inlineStr'?all(cell,'t').map(t=>t.textContent).join(''):v;
         if(first(cell,'f'))d='[公式]';
         out[col-1]=String(d).trim();
       }
       if(out.some(n=>n))rows.push(Array.from(out,x=>x??''));
       if(rows.length>2000)throw Error('工作表過長，請只匯入月報。');
     }
     return rows;
   }
   return {names:sheets.map(s=>s.name),load,offset};
 }
 async function open(file){
   if(!file||file.size>4000000)throw Error('請選擇小於 4 MB 的 CSV、TSV 或 XLSX 檔案。');
   const b=await file.arrayBuffer();
   if(/\.xlsx$/i.test(file.name))return workbook(b);
   if(!/\.(csv|tsv|txt)$/i.test(file.name))throw Error('支援 CSV、TSV 及 XLSX，舊式 XLS 請先另存新檔。');
   let s;
   try{s=new TextDecoder('utf-8',{fatal:true}).decode(b)}
   catch{try{s=new TextDecoder('big5',{fatal:true}).decode(b)}catch{throw Error('無法辨識文字，請另存 UTF-8 CSV。')}}
   const rows=csvRows(s);return {names:['文字資料'],load:async()=>rows,offset:null};
 }
 function month(s,offset){
   s=String(s||'').trim();
   const parts=s.match(/^(\d{4})[-\/年.](\d{1,2})(?:月|[-\/.]\d{1,2}(?:T.*)?)?$/);
   if(parts){
     const y=+parts[1],m=+parts[2],day=s.match(/^\d{4}[-\/.]\d{1,2}[-\/.](\d{1,2})(?:T.*)?$/);
     if(m<1||m>12||y<1000||y>9999||day&&(+day[1]<1||+day[1]>new Date(Date.UTC(y,m,0)).getUTCDate()))throw Error('日期不存在，請檢查 '+s+'。');
     return parts[1]+'-'+parts[2].padStart(2,'0');
   }
   if(/^(19|20)\d{4}$/.test(s))return s.slice(0,4)+'-'+s.slice(4);
   if(offset&&/^\d{5}(?:\.0+)?$/.test(s))return new Date((+s-offset)*86400000).toISOString().slice(0,7);
   return s;
 }
 function parse(rows,map,offset){
   if(new Set(map).size!==3||!map.every(i=>Number.isInteger(i)&&i>=0&&i<rows[0].length))throw Error('請分別指定月份和兩個不同的收入欄。');
   if(rows.length<2)throw Error('只有欄名，沒有資料。');
   const amount=(v,line)=>{
     const val=String(v??'').trim();
     if(/^(?:|—|-|n\/a|null|NA|資料不足)$/i.test(val))return null;
     if(!/^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/.test(val))throw Error('第 '+line+' 列收入欄不是非負數。若含公式，請先貼成純值。');
     return Number(val.replaceAll(',',''));
   };
   return rows.slice(1).map((r,i)=>({date:month(r[map[0]],offset),a:amount(r[map[1]],i+2),b:amount(r[map[2]],i+2)}));
 }
 function annual(rows,offset) {
   if(rows.length<2||rows.length>101)throw Error('請提供表頭及 1 至 100 筆年報資料。');
   const names=['營收','營業利益','稅後損益','營業現金流','現金等','流動負債','遞延收入等'];
   const keys=['revenue_m','op_income_m','net_income_m','ocf_m','cash_m','curr_liab_m','def_rev_m'];
   const head=rows[0];
   if(!['年度結算日','報表範圍','營收','幣別','金額單位'].every(k=>head.includes(k))||new Set(head).size!==head.length)throw Error('請使用年報範本的欄名。年度結算日、報表範圍、營收、幣別、金額單位為必填。');
   const read=(r,k)=>r[head.indexOf(k)]?.trim()||'';
   const currency=read(rows[1],'幣別').toUpperCase(),seen=new Set();
   const output=rows.slice(1).map((r,i)=>{
     const get=k=>read(r,k);
     let d=get('年度結算日').replaceAll('/','-');
     if(offset&&/^\d{5}$/.test(d))d=new Date((+d-offset)*86400000).toISOString().slice(0,10);
     if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d)throw Error('年報第 '+(i+2)+' 列結算日請填 YYYY-MM-DD。');
     const scope=get('報表範圍'),key=d+' '+scope;
     if(!scope||seen.has(key))throw Error('報表範圍未填或同年度同範圍重複。');
     seen.add(key);
     if(!currency||get('幣別').toUpperCase()!==currency||get('金額單位')!=='百萬')throw Error('請填同一幣別代碼，金額單位均須為「百萬」。');
     const x={period_end:d,scope,fy:'FY'+d.slice(2,4),cash_label:get('現金口徑')||'使用者自填，尚待核對'};
     keys.forEach((k,j)=>{
       const raw=get(names[j]);
       if(!raw||raw==='—'||raw==='-')x[k]=null;
       else{
         if(!/^-?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/.test(raw))throw Error('年報第 '+(i+2)+' 列「'+names[j]+'」請填數字，公式須先貼成值。');
         x[k]=Number(raw.replaceAll(',',''));
         if(Math.abs(x[k])>1e9)throw Error('金額超出範圍，請確認使用百萬為單位。');
       }
     });
     if(x.revenue_m===null||x.revenue_m<0)throw Error('營收請填非負數。');
     return x;
   });
   return {currency,rows:output.sort((a,b)=>a.period_end.localeCompare(b.period_end))};
 }
 return {open,csvRows,parse,month,annual};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=InputData;
