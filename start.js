'use strict';
const renderers={overview:renderOverview,lab:renderLab,flow:renderFlow,price:renderPrice,history:renderHistory,company:renderCompany,methods:renderMethods};
function renderTab(){
 state.seq++;pendingFile=null;state.notes={};lastSim=null;
 $('nav').innerHTML=Object.entries(pages).map(([id,title])=>`<a href="#${id}" ${id===state.tab?'aria-current="page"':''}>${icon(id)}<span>${title}</span></a>`).join('');
 $('crumb').textContent=pages[state.tab];
 document.querySelector('[data-act="reset"]').hidden=(state.tab==='methods');
 renderers[state.tab]();
 if(state.editProduct&&state.tab==='flow'){$('productWrap').open=true;state.editProduct=false}
 document.querySelectorAll('input[type="range"]').forEach(el=>syncRange(el.id));
 if(typeof updateAiHeaderAndChips==='function')updateAiHeaderAndChips();
}
function route(){
 const id=location.hash.slice(1);
 if(id==='work'){$('work').focus();return}
 state.tab=Object.hasOwn(pages,id)?id:'overview';closeDrawer();renderTab();
 window.scrollTo(0,0);$('nav').querySelector('[aria-current]')?.scrollIntoView({block:'nearest',inline:'nearest'});
}
function go(tab){closeDrawer();if(location.hash.slice(1)===tab)route();else location.hash=tab}
function reset(){
 switch(state.tab){
 case 'overview': applyBusinessScenario('celsys_scale', 'overview'); return;
 case 'flow':case 'lab': plan=fresh(plan.id);state.activeScenario='';state.probe=null;break;
 case 'price':state.priceCase={...PRICE_SCENARIOS.m365_tw};state.priceFromCompany='';break;
 case 'history':state.history=defaultHistory();break;
 case 'company':state.co=state.companies[0];state.chart='index';break;
 }
 renderTab();message('已還原本頁預設情境。');
}
function savePlan(){
 try{
 Finance.forecast(plan);
 download('收費情境.json',JSON.stringify({type:'pricing-research-v1',plan},null,2),'application/json');
 message('已下載設定檔「收費情境.json」至瀏覽器下載資料夾。日後可點「還原設定檔 (.json)」載入。');
 }catch(e){message(e.message)}
}
async function loadPlan(file){
 if(!file)return;
 try{
 if(file.size>40000)throw Error();
 const seq=state.seq,{type,plan:input}=JSON.parse(await file.text());
 if(seq!==state.seq)return;
 if(type!=='pricing-research-v1'||!input||!Object.hasOwn(products,input.id)||!Object.hasOwn(languages,input.cur)||typeof input.name!=='string'||input.name.length>58||typeof input.importNote!=='string'||input.importNote.length>600||![12,24,36,48,60,120].includes(input.months))throw Error();
 const temp=fresh(input.id);
 for(const key of Object.keys(temp))if(Object.hasOwn(input,key))temp[key]=input[key];
 Finance.forecast(temp);
 temp.custom=true;plan=temp;state.probe=null;renderTab();message('已從設定檔還原試算條件：'+temp.name+'（'+temp.months+' 個月）。');
 }catch(e){message('無效的設定檔。'+e.message)}
}
function changeA(a){
 if(!Number.isInteger(plan.n)||plan.n<1||plan.n>1e6)return message('先填入有效的原買斷人數。');
 plan.a=a;
 try{const t=Finance.threshold(plan);plan.k=Math.min(a,t.need)}catch{plan.k=Math.min(a,plan.k||0)}
 $('a').value=a;
 if(state.tab==='flow'){$('k').value=plan.k;$('maxK').textContent=fmt(plan.a);drawFlow()}else drawLab();
}
function noCash(){
 plan.firstCash=null;plan.monthly=null;plan.importNote='';
 if($('firstCash')){$('firstCash').value='';$('monthly').value='';$('importNote').textContent='兩欄留空時只看收款減雙軌加費，不推測現金水位。'}
}
function adjustPlan(el){
 const id=el.id;
 if(!Object.hasOwn(plan,id)||['custom','importNote','id'].includes(id))return;
 const prev=plan[id];
 if(['name','cur'].includes(id))plan[id]=el.value;
 else plan[id]=num(id);
 if(id==='cur'&&prev!==plan.cur){
  noCash();plan.extra=0;if($('extra'))$('extra').value=0;
  message('幣別已改，未換匯。請重填價格，資金和額外支出已清空。');
 }
 if(['name','cur','term','buy','sub','renew'].includes(id)){
  plan.custom=true;state.activeScenario='custom';
  if($('origin'))$('origin').innerHTML=origin();
  if($('summaryName'))$('summaryName').textContent=(plan.name||'自訂產品')+' · '+period(plan)+'繳';
 }
 if(id==='term')state.probe=null;
 if(id==='n'){
  if(Number.isInteger(plan.n)&&plan.n>=1){
   if(plan.a>plan.n){plan.a=plan.n;if($('a'))$('a').value=plan.a}
   if(plan.k>plan.a){plan.k=plan.a;if($('k'))$('k').value=plan.k}
   if($('maxK'))$('maxK').textContent=fmt(plan.a);
  }
 }
 if(id==='a'){
  if($('maxK'))$('maxK').textContent=fmt(plan.a);
  if(Number.isInteger(plan.a)&&plan.a>=0&&plan.k>plan.a){plan.k=plan.a;if(state.tab==='flow'&&$('k'))$('k').value=plan.k}
 }
 if(id==='firstCash'||id==='monthly'){
  plan.importNote=plan.importNote?'資金條件已手動編輯，請核對範圍與現金口徑。':'';
  if($('importNote'))$('importNote').textContent=plan.importNote||'使用者自行填入的資金情境。';
 }
 if(state.tab==='lab')drawLab();else drawFlow();
}
function adjustOverviewField(el){
 const rawId=el.id||'';
 if(!rawId.startsWith('ov_'))return;
 const key=rawId.slice(3);
 if(!Object.hasOwn(plan,key))return;
 const prev=plan[key];
 let val;
 try{val=['name','cur'].includes(key)?el.value:num(rawId);}catch(e){message(e.message);return;}
 if(key==='cur'&&prev!==val){
  plan.cur=val;plan.firstCash=null;plan.monthly=null;plan.extra=0;
  if($('ov_firstCash'))$('ov_firstCash').value='';
  if($('ov_monthly'))$('ov_monthly').value='';
  message('幣別已改，未換匯；期初現金與月支出已清空。');
 }else{
  plan[key]=val;
 }
 if(key==='sub'&&prev!==null&&Math.abs((plan.renew??prev)-prev)<1e-6&&val!==null){
  plan.renew=val;
 }
 if(key==='n'&&Number.isInteger(plan.n)&&plan.n>=1){
  const ratioA=prev>0?Math.min(1,Math.max(0,(plan.a??prev)/prev)):1;
  if(plan.a>plan.n){plan.a=Math.round(plan.n*ratioA);if($('ov_a'))$('ov_a').value=plan.a;}
  if(plan.k>plan.a)plan.k=plan.a;
  if($('ov_a'))$('ov_a').max=plan.n;
 }
 if(key==='a'&&Number.isInteger(plan.a)&&plan.a>=0){
  if(plan.a>plan.n){plan.a=plan.n;el.value=plan.n;}
  const firstRate=prev>0?Math.min(1,Math.max(0,(plan.k??0)/prev)):0.8;
  plan.k=Math.min(plan.a,Math.round(plan.a*firstRate));
 }
 plan.custom=true;state.activeScenario='custom';
 if(typeof updateOverviewOut==='function')updateOverviewOut();
}
function handleEdit(el){
 if(el.type==='range')syncRange(el.id);
 if(el.id==='probe')return drawProbe(+el.value);
 if(el.id==='sameScope'){$('capitalButton').disabled=!el.checked;return}
 if(el.id==='companyId'){state.seq++;state.co=state.companies.find(c=>c.id===el.value);$('found').textContent='';drawCompany();return}
 if(el.id==='flowExample'){
   const chosen=el.value;if(!chosen)return;
   if(chosen==='retire'){
     plan={...fresh('band'),months:36,retain:0,newcomers:10};
     state.probe=25;
   }else if(chosen==='max'){
     plan=fresh('clip');state.probe=12;
   }else if(chosen==='dual'){
     plan={...fresh('clip'),a:80,k:80,share:50,rescue:100};state.probe=25;
   }
   renderTab();
   if(chosen==='dual')$('dualFields').open=true;
   message('已套用教學假設，可繼續改動價格、人數和支出。');return;
 }
 if(el.id==='historyDate'){drawHistoryPair();return}
 if(el.id==='sheet'){loadSheet();return}
 if(!$('main').contains(el))return;
 if(state.tab==='overview'&&el.id?.startsWith('ov_')){adjustOverviewField(el);return}
 if(state.tab==='price'){drawPrice();return}
 if(['lab','flow'].includes(state.tab))try{adjustPlan(el)}catch(e){showError(e)}
}
document.addEventListener('input',e=>{if(['INPUT','TEXTAREA'].includes(e.target.tagName)&&e.target.type!=='file')handleEdit(e.target)});
document.addEventListener('change',e=>{
 const el=e.target;
 if(el.type==='file'){
  const file=el.files[0];el.value='';
  if(el.id==='upload')openHistoryFile(file);
  if(el.id==='annualUpload')openAnnual(file);
  if(el.id==='planUpload')loadPlan(file);
 }else if(el.tagName==='SELECT')handleEdit(el);
});
document.addEventListener('submit',e=>{if(e.target.id==='searchForm'){e.preventDefault();searchCompany()}});
const bind={
 close:closeDrawer,reset,print:()=>window.print(),assistant:()=>showHelp(),
 preset:id=>{if(!Object.hasOwn(products,id))return;plan=fresh(id);state.activeScenario='';state.probe=null;renderTab()},
 loadBiz:id=>applyBusinessScenario(id,state.tab==='overview'?'overview':(state.tab==='flow'?'flow':'lab')),
 benchCase:id=>applyBenchmarkCase(id),
 applyFee:id=>applyAnchorFee(id),
 applyFeeQuick:id=>{
  const v=Number(id);if(!Number.isFinite(v))return;
  plan.feePct=v;plan.custom=true;
  if(state.tab==='overview'){
   document.querySelectorAll('[data-act="applyFeeQuick"]').forEach(b=>b.classList.toggle('on',Number(b.dataset.id)===v));
   if(typeof updateOverviewOut==='function')updateOverviewOut();
  }else{renderTab();}
  message('已套用通路抽成 '+v+'%（可隨時切換 0% / 3% / 15% / 30%）。');
 },
 matrixCase:id=>handleMatrixClick(id),
 pickCompany:id=>{
  const target=state.companies.find(c=>c.id===id);if(!target)return;
  state.seq++;state.co=target;
  if(id==='CELSYS_3663'||id==='ADBE_2013_CASE')state.chart='index';
  if(state.tab==='company')renderCompany();else go('company');
 },
 annualIndex:()=>{state.chart='index';drawCompany()},
 clearEcon:()=>{plan.feePct=0;plan.varSub=0;plan.varBuy=0;plan.cac=0;plan.discountPct=0;renderTab();message('已清空增額成本與折現設定（回到純名目收款層）。')},
 goOverview:()=>go('overview'),goMethods:()=>go('methods'),goLab:()=>go('lab'),goFlow:()=>go('flow'),
 pricePreset:id=>{if(!Object.hasOwn(PRICE_SCENARIOS,id))return;state.priceFromCompany='';state.priceCase={...PRICE_SCENARIOS[id]};renderPrice()},
 tryNewPrice:val=>{const np=Number(val);if(!Number.isFinite(np)||np<=0)return;state.priceCase={...getPriceCase(),id:'custom_p',newP:np};renderPrice()},
 setAdopt:val=>{const ca=Number(val);if(Number.isInteger(ca)&&ca>=0&&ca<=plan.n)changeA(ca)},
 flowFocus:mode=>{
   if(mode==='retire'){plan={...fresh('band'),months:36,retain:0,newcomers:10};state.activeScenario='';state.probe=25;renderTab();message('已載入：首批舊客第 25 月歸零，但靠新客讓總人數上升至 120 人。')}
   else if(mode==='max'){plan=fresh('clip');state.activeScenario='';state.probe=12;renderTab();if($('cashFields'))$('cashFields').open=true;message('已載入：查看日圓年繳每月支出上限與第 12 月缺口。')}
   else if(mode==='dual'){plan={...fresh('clip'),a:80,k:80,share:50,rescue:100,months:36};state.activeScenario='';state.probe=25;renderTab();if($('dualFields'))$('dualFields').open=true;message('已載入：雙軌每月加費上限 1,500 日圓 vs 1,501 反例。')}
   else if(mode==='all'){['productWrap','dualFields','econFields','cashFields'].forEach(id=>{if($(id))$(id).open=true})}
 },
 syncPriceFromPlan:()=>{state.priceFromCompany='';state.priceCase={id:'synced',label:'已帶入產品價格',cur:plan.cur,n:plan.n,oldP:plan.buy||100,newP:Math.round((plan.buy||100)*1.25*100)/100,kept:Math.round(plan.n*0.8),downKept:0,downPrice:plan.buy||100,unitVarCost:plan.varBuy||0,downVarCost:plan.varBuy||0,note:'已從「'+plan.name+'」同步原買斷人數、幣別與買斷單價作為參考（示範漲價 +25%）。'};renderPrice()},
 savePlan,readPlan:()=>$('planUpload').click(),
 all:()=>changeA(plan.n),eighty:()=>changeA(Math.floor(.8*plan.n)),
 toFlow:()=>{state.probe=null;go('flow')},atThreshold:()=>{plan.k=Math.min(plan.a,Finance.threshold(plan).need);drawLab()},maxRenew:()=>{plan.k=plan.a;drawLab()},
 setCap:()=>setCap(false),overCap:()=>setCap(true),flowCSV:exportFlow,noCash:()=>{noCash();drawFlow()},
 stressExit:()=>{plan.newcomers=0;plan.retain=0;plan.months=Math.max(plan.months,plan.term===1?12:36);state.probe=1+2*plan.term;renderTab();message('壓力情境已套用，首批首次續訂不變，之後全數離開，沒有新客。')},
 toCapital:capitalPreview,financial:capitalPreview,capitalApply:applyCapital,
 goCompany:()=>go('company'),editFlow:()=>{closeDrawer();if(state.tab==='flow')$('productWrap').open=true;else{state.editProduct=true;go('flow')}},
 toHistory:()=>{state.history=defaultHistory();go('history')},toPrice:()=>{state.priceFromCompany=state.co?.name||'';go('price')},annualCSV:()=>annualCSV(false),annualSample:()=>annualCSV(true),
 annualFile:()=>$('annualUpload').click(),annualCancel:()=>{state.seq++;pendingFile=null;$('annualMap').textContent=''},annualApply:applyAnnual,
 annualRev:()=>{state.chart='rev';drawCompany()},annualOp:()=>{state.chart='op';drawCompany()},search:searchCompany,live:loadCompany,
 pasteMonth:()=>pasteData(false),pasteAnnual:()=>pasteData(true),pasteClose:()=>{$('pasteBox').textContent=''},pasteGo:()=>pasteGo(),
 historyCSV,sample:sampleCSV,import:()=>$('upload').click(),apply:applyHistory,cancelImport:()=>{state.seq++;pendingFile=null;$('mapping').textContent=''},
 resetHistory:()=>{state.history=defaultHistory();renderTab()},
 worst:()=>{$('historyDate').value=state.history.data.tight.date;drawHistoryPair()},
 sept:()=>{$('historyDate').value='2026-09';drawHistoryPair()},
 levelChart:()=>{state.history.yoy=false;drawHistory()},yoyChart:()=>{state.history.yoy=true;drawHistory()}
};
document.addEventListener('click',e=>{
 const btn=e.target.closest('button');if(!btn||btn.disabled)return;
 const {why,act,id}=btn.dataset;
 if(why&&Object.hasOwn(state.notes,why))showHelp(why);
 else if(act&&Object.hasOwn(bind,act))bind[act](id);
});
let printOpen=[];
window.addEventListener('beforeprint',()=>{printOpen=Array.from(document.querySelectorAll('#main details:not([open])')).filter(d=>d.id!=='ledger'&&!d.querySelector('.tall'));printOpen.forEach(d=>d.open=true)});
window.addEventListener('afterprint',()=>{printOpen.forEach(d=>d.open=false);printOpen=[]});
async function boot(){
 let error=false, serverAi=false;
 if(offline)state.companies=window.__OFFLINE_PRESETS__;
 else try{
 const reply=await fetch('/api/presets'),data=await reply.json();
 if(!Array.isArray(data.presets))throw Error();
 state.companies=data.presets;
 serverAi=Boolean(data.server_ai_key);
 }catch{error=true}
 if(typeof aiState==='object')aiState.serverHasKey=serverAi;
 state.co=state.companies[0]||null;
 if(typeof BUSINESS_SCENARIOS==='object'&&BUSINESS_SCENARIOS.celsys_scale&&!plan.custom){
  plan={...BUSINESS_SCENARIOS.celsys_scale.plan};
  state.activeScenario='celsys_scale';
 }
 const modeTxt=offline?'單機封裝版 · 本機運算':'伺服器部署 · SEC 連線就緒';
 $('mode').innerHTML=`<i></i>${modeTxt}`;
 if($('modeTop'))$('modeTop').innerHTML=`<i></i>${modeTxt}`;
 window.addEventListener('hashchange',route);
 route();
 if(error)message('預載財報暫時無法取得。可照常試算或匯入月報。');
}
boot();
