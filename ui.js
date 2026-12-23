'use strict';
const $=id=>document.getElementById(id), esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const finite=Number.isFinite, offline=Array.isArray(window.__OFFLINE_PRESETS__);
const languages={TWD:'新台幣',USD:'美元',JPY:'日圓',EUR:'歐元',CNY:'人民幣',HKD:'港幣',GBP:'英鎊',KRW:'韓元',OTHER:'自訂單位'};
const state={tab:'overview',companies:[],co:null,history:null,priceCase:null,priceFromCompany:'',notes:{},selected:'',question:'',chart:'index',probe:null,seq:0,activeScenario:'celsys_scale',cashIncomplete:false};
const fmt=(v,d=2,min=0)=>finite(v)?(Math.abs(v)<1e-9?0:v).toLocaleString('zh-TW',{maximumFractionDigits:d,minimumFractionDigits:min}):'—';
const signed=(v,d=2)=>(v>1e-9?'+':'')+fmt(v,d);
const pct=(v,d=2)=>finite(v)?fmt(v,d)+'%':'資料不足';
const currency=(v,cur='USD')=>finite(v)?(v< -0.00001?'−':'')+({JPY:'¥',USD:'$',TWD:'NT$',EUR:'€',HKD:'HK$',GBP:'£',CNY:'CN¥',KRW:'₩',OTHER:''}[cur]||'')+fmt(Math.abs(v),2,['JPY','TWD','KRW'].includes(cur)&&Number.isInteger(v)?0:2):'—';
const compact=v=>!finite(v)?'—':Math.abs(v)>=1e8?fmt(v/1e8,2)+' 億':Math.abs(v)>=1e4?fmt(v/1e4,2)+' 萬':fmt(v,2);
const link=(url,label)=>/^https:\/\//.test(url||'')?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`:'';
const tag=(label,tone='')=>`<span class="tag ${tone}">${esc(label)}</span>`;
const srcBadge=(label,tone='')=>`<span class="src-badge ${tone}">${esc(label)}</span>`;
const btn=(id,title,style='outline',attr='')=>`<button type="button" class="${style}" data-act="${id}" ${attr}>${esc(title)}</button>`;
const icons={
 overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 lab:'M4 4h16v16H4z M8 8h8 M8 12h2 M14 12h2 M8 16h2 M14 16h2',
 flow:'M3 4v16h18 M6 15l5-6 4 3 6-8',
 price:'M3 3h9l9 9-9 9-9-9z M7 8h1',
 history:'M4 20v-7h3v7z M11 20V4h3v16z M18 20V9h3v11z',
 company:'M2 21h20 M5 21V4h10v17 M15 9h5v12 M8 8h3 M8 12h3 M8 16h3',
 methods:'M12 6Q6 2 2 5v15q5-3 10 0 5-3 10 0V5q-4-3-10 1v14'
};
const pages={overview:'決策總覽',flow:'現金跑道與轉型',lab:'續訂門檻',price:'漲價與流失',history:'月報穩定性',company:'企業財報診斷',methods:'公式與文獻'};
const icon=key=>`<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${icons[key]}"/></svg>`;
const heading=(title,subtitle,action='')=>`<div class="title"><div><h1>${title}</h1><p>${subtitle}</p></div>${action}</div>`;
function message(txt){$('notice').textContent=txt;$('notice').hidden=false;clearTimeout(message.timer);message.timer=setTimeout(()=>$('notice').hidden=true,5000)}
function why(key,value,title,steps,limit='',source='依本頁輸入計算'){
  state.notes[key]={title,value:String(value),steps,limit,source};
  return `<button type="button" class="numberLink" data-why="${esc(key)}" aria-label="${esc(title+' '+value+'，查看算法')}">${esc(value)}</button>`;
}
function block(title,body,cls=''){return `<section class="card ${cls}">${title?'<h2>'+title+'</h2>':''}${body}</section>`}
const tip=(text,tone='')=>`<div class="tip ${tone}">${text}</div>`;
const stat=(label,value,note='',tone='')=>`<div class="stat ${tone}"><span>${label}</span><strong>${value}</strong><small>${note}</small></div>`;
const table=(heads,rows,caption='',style='')=>`<div class="scroll ${style}" tabindex="0" role="region" aria-label="${esc(caption||'資料明細')}"><table><thead><tr>${heads.map(x=>'<th scope="col">'+x+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
const field=(id,label,v,attrs='',type='number',hint='')=>`<label class="field" for="${id}"><span>${label}</span><input id="${id}" type="${type}" value="${esc(v)}" ${attrs} autocomplete="off">${hint?'<small>'+hint+'</small>':''}</label>`;
const opts=(o,key)=>Object.entries(o).map(([v,l])=>`<option value="${esc(v)}" ${String(key)===v?'selected':''}>${esc(l)}</option>`).join('');
const select=(id,label,o,v)=>`<label class="field" for="${id}"><span>${label}</span><select id="${id}">${opts(o,v)}</select></label>`;
const range=(id,label,v,max,unit='',min=0,step=1)=>`<label class="range" for="${id}"><span>${label} <b id="${id}Out">${fmt(v)}${unit}</b></span><input id="${id}" type="range" value="${esc(v)}" min="${min}" max="${max}" step="${step}" data-unit="${unit}"></label>`;
const syncRange=id=>{const el=$(id);if(!el)return; $(id+'Out').textContent=fmt(+el.value)+el.dataset.unit;el.style.setProperty('--pct',(100*(+el.value- +el.min)/Math.max(1,+el.max- +el.min))+'%')};
const num=id=>{const el=$(id);if(el.validity.badInput)throw Error('數字格式有誤，請確認輸入。');return el.value.trim()===''?null:Number(el.value)};
function download(name,data,mime){
  const a=document.createElement('a');a.download=name;
  a.href=URL.createObjectURL(new Blob([data],{type:mime||'text/plain;charset=utf-8'}));
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function csv(name,rows){
  const quote=v=>{let s=String(v??'');if(typeof v==='string'&&/^\s*[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
  download(name,'\uFEFF'+rows.map(r=>r.map(quote).join(',')).join('\r\n'),'text/csv;charset=utf-8');
}
const colors=['#2053a4','#007567','#c47421','#b04051'];
const dot=(c,i)=>`<span class="dot" style="background:${colors[i]}"></span>${esc(c)}`;
function chart(series,labels,names,{highlight=-1,zero=false,unit='',dashedSegments=[]}={}){
  const all=series.flat().filter(finite);
  if(!all.length)return tip('缺少可繪製的資料，請查看下方明細。');
  const W=790,H=258,L=92,R=W-28,T=18,B=219;
  let lo=Math.min(...all),hi=Math.max(...all);
  if(zero){lo=Math.min(0,lo);hi=Math.max(0,hi)}
  const rawStep=(hi-lo||Math.abs(hi)||1)/4;
  const scale=10**Math.floor(Math.log10(rawStep));
  const step=([1,1.25,1.5,2,2.5,3,4,5,6,8,10].find(s=>s*scale>=rawStep)||10)*scale;
  lo=Math.floor(lo/step)*step;hi=Math.max(lo+step,Math.ceil(hi/step)*step);
  const count=Math.round((hi-lo)/step);
  const xx=i=>L+(R-L)*(labels.length===1?.5:i/(labels.length-1));
  const yy=v=>B-(B-T)*(v-lo)/(hi-lo);
  const short=v=>Math.abs(v)>=1e8?fmt(v/1e8,1)+'億':Math.abs(v)>=1e4?fmt(v/1e4,1)+'萬':fmt(v,2);
  let content='';
  for(let i=0;i<=count;i++){
    const value=lo+(hi-lo)*i/count,y=yy(value);
    content+=`<path d="M${L} ${y}H${R}" stroke="#e1e9eb"/><text x="${L-11}" y="${y+5}" text-anchor="end">${short(value)}</text>`;
  }
  if(lo<0&&hi>0)content+=`<path d="M${L} ${yy(0)}H${R}" stroke="#a66053" stroke-dasharray="5,4"/>`;
  const ticks=new Set([0,labels.length-1]);
  for(let i=1;i<5&&labels.length>=6;i++)ticks.add(Math.round((labels.length-1)*i/5));
  if(labels.length<6)labels.forEach((_,i)=>ticks.add(i));
  ticks.forEach(i=>content+=`<text x="${xx(i)}" y="246" text-anchor="${i===labels.length-1?'end':i===0?'start':'middle'}">${esc(labels[i])}</text>`);
  if(highlight>=0)content+=`<line x1="${xx(highlight)}" x2="${xx(highlight)}" y1="${T}" y2="${B}" stroke="#586979" stroke-dasharray="3,4"/>`;
  const dashedSet=new Set(dashedSegments.map(([s,i])=>s+':'+i));
  series.forEach((values,k)=>{
    let marks='',segs='';
    values.forEach((v,i)=>{
      if(!finite(v))return;
      if(i>0 && finite(values[i-1])){
        const isDash=(k===2 && !dashedSegments.length) || dashedSet.has(k+':'+i);
        segs+=`<path d="M${xx(i-1)} ${yy(values[i-1])}L${xx(i)} ${yy(v)}" stroke="${colors[k]}" stroke-width="3" fill="none" stroke-linecap="round" ${isDash?'stroke-dasharray="7,5"':''}/>`;
      }
      const isHollow=dashedSet.has(k+':'+i);
      const r=highlight===i?5:values.length<16?4.1:!finite(values[i-1])||!finite(values[i+1])?3:1.8;
      marks+=`<circle cx="${xx(i)}" cy="${yy(v)}" r="${r}" fill="${isHollow?'#fff':colors[k]}" stroke="${isHollow?colors[k]:'white'}" stroke-width="${isHollow?2.4:(r>=3?1.3:0)}"><title>${esc(labels[i]+' '+names[k]+' '+fmt(v)+' '+unit)}</title></circle>`;
    });
    content+=segs+marks;
  });
  return `<div class="legend">${names.map((c,i)=>'<span>'+dot(c,i)+'</span>').join('')}<small>${esc(unit)}</small></div><svg class="graph" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(names.join('、')+'。數值請見明細。')}">${content}</svg>`;
}
