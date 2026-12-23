/* Shared, deterministic calculations. No DOM, network or AI. Amounts in major units. */
'use strict';
const Finance = (() => {
  const ok = Number.isFinite;
  const sum = a => a.reduce((x,y)=>x+y,0);
  const cents = n => Math.round(n*100);
  const clean = n => Math.abs(n)<1e-7 ? 0 : n;
  function number(n, label, hi, whole=false, lo=0){
    if(!ok(n)||n<lo||n>hi|| (whole && !Number.isInteger(n)))
      throw Error(label+'請填 '+lo+' 到 '+hi+' 的'+(whole?'整數':'數字')+'。');
    return n;
  }
  function price(n,label) {
    number(n,label,10000000,false,0.01);
    if(Math.abs(cents(n)-100*n)>0.00001)throw Error(label+'最多兩位小數。');
    return cents(n);
  }
  function moneyNonNeg(n,label,hi=1e9) {
    const v = (n===undefined||n===null||n==='') ? 0 : n;
    number(v,label,hi,false,0);
    if(Math.abs(cents(v)-100*v)>0.00001)throw Error(label+'最多兩位小數。');
    return v;
  }
  function getEcon(p) {
    const feePct = (p.feePct===undefined||p.feePct===null||p.feePct==='') ? 0 : p.feePct;
    const discountPct = (p.discountPct===undefined||p.discountPct===null||p.discountPct==='') ? 0 : p.discountPct;
    number(feePct,'通路抽成與金流費率',95,false,0);
    number(discountPct,'年化折現率',50,false,0);
    const varSub = moneyNonNeg(p.varSub,'訂閱每戶每月可避免變動成本');
    const varBuy = moneyNonNeg(p.varBuy,'買斷每套可避免變動成本');
    const cac = moneyNonNeg(p.cac,'新客獲客成本 CAC');
    const active = feePct>0 || varSub>0 || varBuy>0 || cac>0 || discountPct>0;
    const hasVarCosts = feePct>0 || varSub>0 || varBuy>0 || cac>0;
    return {feePct,varSub,varBuy,cac,discountPct,active,hasVarCosts};
  }
  function threshold(p){
    const n=number(p.n,'原買斷人數',1000000,true,1);
    const a=number(p.a,'首批願意改訂人數',n,true);
    const b=price(p.buy,'買斷價'), s=price(p.sub,'首期價'), r=price(p.renew,'續期價');
    const target=n*b, initial=a*s, gap=target-initial;
    const need=gap>0 ? Math.ceil(gap/r) : 0;
    const units=Math.ceil(target/(s+r));

    const econ=getEcon(p);
    const term=p.term===1?1:12;
    const feeRate=econ.feePct/100;
    const netBuy=clean(p.buy*(1-feeRate)-econ.varBuy);
    const netSubFirst=clean(p.sub*(1-feeRate)-econ.varSub*term);
    const renewDisc=Math.pow(1+econ.discountPct/100,-term/12);
    const netSubRenewNom=clean(p.renew*(1-feeRate)-econ.varSub*term);
    const netSubRenew=clean(netSubRenewNom*renewDisc);
    const targetContrib=clean(n*netBuy);
    const initialContrib=clean(a*netSubFirst);
    const gapContrib=clean(targetContrib-initialContrib);
    let needContrib=null, possibleContrib=false;
    if(gapContrib<=1e-9){
      needContrib=0;possibleContrib=true;
    }else if(netSubRenew>1e-9){
      needContrib=Math.ceil((gapContrib-1e-9)/netSubRenew);
      while(needContrib>0 && initialContrib+(needContrib-1)*netSubRenew>=targetContrib-1e-9)needContrib--;
      while(initialContrib+needContrib*netSubRenew<targetContrib-1e-9)needContrib++;
      possibleContrib=needContrib<=a;
    }
    const rateContrib=(possibleContrib&&a>0)?100*needContrib/a:null;
    const prevContrib=(needContrib!==null&&needContrib>0)?clean(initialContrib+(needContrib-1)*netSubRenew-targetContrib):null;
    const deltaContrib=needContrib!==null?clean(initialContrib+needContrib*netSubRenew-targetContrib):null;
    const bestContrib=clean(initialContrib+a*netSubRenew-targetContrib);
    let singlePaybackPeriods=null;
    if(netSubFirst>=netBuy-1e-9){
      singlePaybackPeriods=1;
    }else if(netSubRenewNom>1e-9){
      let acc=netSubFirst;
      for(let j=1;j<=600;j++){
        const dfj=Math.pow(1+econ.discountPct/100,-j*term/12);
        acc+=netSubRenewNom*dfj;
        if(acc>=netBuy-1e-9){singlePaybackPeriods=1+j;break;}
      }
    }

    return {
      target:target/100, initial:initial/100, gap:gap/100, need,
      possible:need<=a, rate:a>0 ? 100*need/a:null, units,
      prev:need ? (initial+(need-1)*r-target)/100:null,
      delta:(initial+need*r-target)/100, best:(initial+a*r-target)/100,
      at:k=>(initial+k*r)/100, extraAt:k=>(initial+k*r-target)/100,
      contrib:{
        active:econ.feePct>0||econ.varBuy>0||econ.varSub>0||econ.discountPct>0,
        term, econ, renewDisc,
        netBuy, netSubFirst, netSubRenewNom, netSubRenew,
        targetContrib, initialContrib, gapContrib,
        needContrib, possibleContrib, rateContrib,
        prevContrib, deltaContrib, bestContrib,
        singlePaybackPeriods,
        atK:k=>clean(initialContrib+k*netSubRenew)
      }
    };
  }
  function repricing(n,oldPrice,newPrice) {
    number(n,'原客戶數',1000000,true,1);
    const old=price(oldPrice,'原價'), updated=price(newPrice,'新價');
    const need=Math.ceil(n*old/updated);
    return {need,loss:n-need,base:n*old/100,change:need*updated/100-n*old/100};
  }
  function incrementalPricing(opts) {
    const n=number(opts.n,'原客戶數',1000000,true,1);
    const oldC=price(opts.oldPrice,'原單價');
    const newC=price(opts.newPrice,'新單價');
    const kept=number(opts.kept,'維持新價留存人數',n,true,0);
    const downKept=number(opts.downKept??0,'降級或改低價方案人數',n,true,0);
    if(kept+downKept>n)throw Error('留存人數加上降級人數不能超過原客戶數 '+n+' 人。');
    const unitVarCost=moneyNonNeg(opts.unitVarCost,'每人可避免變動成本',1e7);
    const varC=cents(unitVarCost);
    const hasDownPrice=opts.downKept>0 && opts.downPrice!==null && opts.downPrice!==undefined && opts.downPrice!=='';
    const downPriceC=hasDownPrice?price(opts.downPrice,'降級方案單價'):oldC;
    const hasDownVar=opts.downKept>0 && opts.downVarCost!==null && opts.downVarCost!==undefined && opts.downVarCost!=='';
    const downVarC=hasDownVar?cents(moneyNonNeg(opts.downVarCost,'降級方案每戶變動成本',1e7)):varC;

    const departed=n-kept-downKept;
    const baseReceiptsC=n*oldC;
    const need=Math.ceil(baseReceiptsC/newC);
    const maxLoss=n-need;
    const needDeltaC=need*newC-baseReceiptsC;
    const counterKept=need>0?need-1:0;
    const counterReceiptsC=counterKept*newC;
    const counterDeltaC=counterReceiptsC-baseReceiptsC;

    const newReceiptsC=kept*newC+downKept*downPriceC;
    const receiptDeltaC=newReceiptsC-baseReceiptsC;
    const oldVarTotalC=n*varC;
    const newVarTotalC=kept*varC+downKept*downVarC;
    const avoidedCostC=oldVarTotalC-newVarTotalC;
    const oldContribC=baseReceiptsC-oldVarTotalC;
    const newContribC=newReceiptsC-newVarTotalC;
    const contribDeltaC=newContribC-oldContribC;

    // Reverse-solve avoidable unit cost c* (uniform across customers) where receiptDelta + departed * c >= 0
    const uniformAssumed=(downKept===0||downVarC===varC);
    let exactSwitchingCost=null, switchingCost=null, belowSwitchingDelta=null, atSwitchingDelta=null;
    let alreadyCovered=false, switchingImpossible=false;
    if(receiptDeltaC>=0){
      alreadyCovered=true;
      exactSwitchingCost=0;
      switchingCost=0;
    }else if(departed===0){
      switchingImpossible=true;
    }else{
      const deficitC=-receiptDeltaC;
      exactSwitchingCost=deficitC/100/departed;
      const switchingCostC=Math.ceil(deficitC/departed);
      switchingCost=switchingCostC/100;
      belowSwitchingDelta=(receiptDeltaC+departed*(switchingCostC-1))/100;
      atSwitchingDelta=(receiptDeltaC+departed*switchingCostC)/100;
    }

    // Contribution-based minimum retained (assuming no downgrade) at given unitVarCost
    const oldMarginC=oldC-varC;
    const newMarginC=newC-varC;
    let needContrib=null;
    if(oldMarginC<=0)needContrib=0;
    else if(newMarginC>0)needContrib=Math.ceil(oldContribC/newMarginC);

    return {
      n, kept, downKept, departed,
      oldPrice:oldC/100, newPrice:newC/100, downPrice:downPriceC/100,
      unitVarCost:varC/100, downVarCost:downVarC/100,
      need, maxLoss, needDelta:needDeltaC/100,
      counterKept, counterReceipts:counterReceiptsC/100, counterDelta:counterDeltaC/100,
      baseReceipts:baseReceiptsC/100, newReceipts:newReceiptsC/100, receiptDelta:receiptDeltaC/100,
      oldVarTotal:oldVarTotalC/100, newVarTotal:newVarTotalC/100, avoidedCost:avoidedCostC/100,
      oldContrib:oldContribC/100, newContrib:newContribC/100, contribDelta:contribDeltaC/100,
      uniformAssumed, alreadyCovered, switchingImpossible,
      exactSwitchingCost, switchingCost,
      belowSwitchingCost:switchingCost!==null&&switchingCost>0?(cents(switchingCost)-1)/100:null,
      belowSwitchingDelta, atSwitchingDelta,
      oldUnitMargin:oldMarginC/100, newUnitMargin:newMarginC/100,
      needContrib, maxLossContrib:needContrib!==null?n-needContrib:null
    };
  }
  // Same demand pool for A (subscription), B (choice) and C (perpetual).
  function forecast(p) {
    const trial=threshold(p);
    const econ=getEcon(p);
    const feeRate=econ.feePct/100;
    const {n,a,k,buy,sub,renew,term,months,extra,firstCash,monthly}=p;
    number(k,'首批第一次續訂人數',a,true);
    if(![1,12].includes(term))throw Error('收費週期須為月繳或年繳。');
    number(months,'月數',120,true,1);
    number(p.newcomers,'每月新客',1000000,true);
    const [take,retain,share,rescue]=['take','retain','share','rescue'].map(key=>number(p[key],'比例',100,true)/100);
    number(extra,'雙軌每月加費',1e12);
    for(const amt of [firstCash,monthly,extra]){
      if(ok(amt)&&Math.abs(amt-Math.round(amt*100)/100)>0.000001)throw Error('現金與支出最多兩位小數。');
    }
    if((firstCash===null)!==(monthly===null))throw Error('請同時填寫期初現金與共同月支出，或兩欄都留空。');
    const funded=firstCash!==null;
    if(funded){number(firstCash,'期初現金',1e12);number(monthly,'每月共同支出',1e12)}
    if(Math.max(n+(months-1)*p.newcomers,1)*Math.max(buy,sub,renew)*months>5e13)
      throw Error('總額超過精確顯示範圍，請縮小人數或金額。');
    const start=funded?firstCash:0, expense=funded?monthly:0;
    const paths=[0,1,2].map(()=>[start]);
    const netPaths=[0,1,2].map(()=>[start]);
    const rows=[], gross=[0,0,0], varSum=[0,0,0], contribSum=[0,0,0], npvSum=[0,0,0];
    const contribNoExtra=[0,0,0], npvNoExtra=[0,0,0];
    const due=new Array(months+term+1).fill(0);
    let active=0, sumDf=0;
    for(let m=1;m<=months;m++){
      const leads=m===1?n:p.newcomers;
      const joined=m===1?a:leads*take;
      const eligible=due[m];
      const back=m===1+term?k:eligible*retain;
      const leaving=clean(eligible-back);
      active=clean(active+joined-leaving);
      due[m+term]+=joined+back;
      const recurring=joined*sub+back*renew;
      const bBuy=joined*(1-share)+(leads-joined)*rescue;
      const receipts=[recurring,share*recurring+bBuy*buy,leads*buy];
      const bSubActive=active*share;
      const bNewPaid=m>1?(joined*share+bBuy):0;
      const varCosts=[
        clean(receipts[0]*feeRate+active*econ.varSub+(m>1?joined*econ.cac:0)),
        clean(receipts[1]*feeRate+bSubActive*econ.varSub+bBuy*econ.varBuy+bNewPaid*econ.cac),
        clean(receipts[2]*feeRate+leads*econ.varBuy+(m>1?leads*econ.cac:0))
      ];
      const df=Math.pow(1+econ.discountPct/100,-(m-1)/12);
      sumDf+=df;
      const incContrib=[0,1,2].map(i=>clean(receipts[i]-varCosts[i]-(i===1?extra:0)));
      const incContribNoEx=[0,1,2].map(i=>clean(receipts[i]-varCosts[i]));
      receipts.forEach((value,i)=>{
        gross[i]+=value;
        varSum[i]+=varCosts[i];
        contribSum[i]+=incContrib[i];
        npvSum[i]+=incContrib[i]*df;
        contribNoExtra[i]+=incContribNoEx[i];
        npvNoExtra[i]+=incContribNoEx[i]*df;
        paths[i].push(clean(paths[i][m-1]+value-expense-(i===1?extra:0)));
        netPaths[i].push(clean(netPaths[i][m-1]+incContrib[i]-expense));
      });
      rows.push({m,leads,joined,eligible,back,leaving,active,bBuy,receipts,varCosts,incContrib,df,closing:paths.map(t=>t[m]),netClosing:netPaths.map(t=>t[m])});
    }
    const stats=paths.map((path,i)=>{
      const low=Math.min(...path),end=path.at(-1),neg=path.findIndex(x=>x<0);
      return {sum:clean(gross[i]),low,end,lowM:path.indexOf(low),neg,zero:path.findIndex((x,m)=>m>0&&x===0),
        need:Math.max(0,-low),opening:Math.max(0,start-low)};
    });
    const econStats=netPaths.map((path,i)=>{
      const low=Math.min(...path),end=path.at(-1),neg=path.findIndex(x=>x<0);
      return {
        grossSum:clean(gross[i]),
        varCostSum:clean(varSum[i]),
        extraSum:i===1?clean(extra*months):0,
        netContrib:clean(contribSum[i]),
        npvContrib:clean(npvSum[i]),
        contribNoExtra:clean(contribNoExtra[i]),
        npvNoExtra:clean(npvNoExtra[i]),
        cashEnd:end,
        cashLow:low,
        cashLowM:path.indexOf(low),
        cashNegM:neg,
        cashZeroM:path.findIndex((x,m)=>m>0&&x===0),
        cashNeed:Math.max(0,-low),
        cashOpening:Math.max(0,start-low)
      };
    });
    const high=Math.max(...stats.map(x=>x.end));
    const leaders=stats.map((x,i)=>Math.abs(x.end-high)<0.005?i:-1).filter(i=>i>=0);
    const highContrib=Math.max(...econStats.map(x=>x.netContrib));
    const contribLeaders=econStats.map((x,i)=>Math.abs(x.netContrib-highContrib)<0.005?i:-1).filter(i=>i>=0);
    const highNpv=Math.max(...econStats.map(x=>x.npvContrib));
    const npvLeaders=econStats.map((x,i)=>Math.abs(x.npvContrib-highNpv)<0.005?i:-1).filter(i=>i>=0);

    const load=clean((gross[1]-Math.max(gross[0],gross[2]))/months);
    const feeScale=['JPY','KRW','TWD'].includes(p.cur)?1:100;
    const loadStep=1/feeScale;
    const loadAffordable=Math.floor(load*feeScale+1e-6)/feeScale;
    const loadCounterDiff=clean(gross[1]-(loadAffordable+loadStep)*months-Math.max(gross[0],gross[2]));

    const contribLoad=clean((contribNoExtra[1]-Math.max(contribNoExtra[0],contribNoExtra[2]))/months);
    const contribLoadAffordable=Math.floor(contribLoad*feeScale+1e-6)/feeScale;
    const contribLoadCounterDiff=clean(contribNoExtra[1]-(contribLoadAffordable+loadStep)*months-Math.max(contribNoExtra[0],contribNoExtra[2]));
    const npvLoad=clean((npvNoExtra[1]-Math.max(npvNoExtra[0],npvNoExtra[2]))/sumDf);

    // Zero-revenue cash runway (shared fixed burn vs dual-track burn)
    const runway = !funded
      ? {months:null,dualMonths:null,state:'unfunded'}
      : (monthly===0
        ? {months:null,dualMonths:extra>0?clean(firstCash/extra):null,state:'zero_burn'}
        : {months:clean(firstCash/monthly),dualMonths:clean(firstCash/(monthly+extra)),state:'ok'});

    // Non-monotonic-safe discounted crossover month vs Perpetual (mode C = index 2)
    const crossover = [0,1].map(modeIdx=>{
      let accDiff=0, firstCrossM=null, lastBehind=0;
      for(const row of rows){
        accDiff=clean(accDiff+(row.incContrib[modeIdx]-row.incContrib[2])*row.df);
        if(firstCrossM===null && accDiff>=-1e-7)firstCrossM=row.m;
        if(accDiff<-1e-7)lastBehind=row.m;
      }
      const sustainedCrossM = accDiff<-1e-7 ? null : (lastBehind===0 ? 1 : lastBehind+1);
      const relapsed = firstCrossM!==null && (sustainedCrossM===null || sustainedCrossM>firstCrossM);
      return {firstCrossM,sustainedCrossM,relapsed,endDiffNpv:accDiff};
    });

    return {
      trial,econ,paths,netPaths,stats,econStats,rows,
      leaders,contribLeaders,npvLeaders,
      load,loadStep,loadAffordable,loadCounterDiff,
      contribLoad,contribLoadAffordable,contribLoadCounterDiff,npvLoad,
      funded,sumDf,runway,crossover
    };
  }
  // Single-customer unit economics strictly aligned to forecast()'s monthly cadence & discounting
  function unitEconomics(p) {
    const econ=getEcon(p);
    const term=p.term===1?1:12;
    const months=number(p.months,'月數',120,true,1);
    const feeRate=econ.feePct/100;
    const retainRate=number(p.retain??100,'比例',100,true)/100;
    price(p.buy,'買斷價');price(p.sub,'首期價');price(p.renew,'續期價');

    const unitBuyNet=clean(p.buy*(1-feeRate)-econ.varBuy);
    let horizonClv=0, horizonClvNom=0, expectedPaidPeriods=0, horizonPeriods=0;
    let unitSubFirstNet=0;
    let accNpvAfterCac=-econ.cac;
    let firstCacPaybackMonths=null, lastBehindCac=0;
    const monthlySeries=[];

    for(let tau=1;tau<=months;tau++){
      const q=Math.floor((tau-1)/term);
      const isPay=(tau-1)%term===0;
      const surv=Math.pow(retainRate,q);
      const priceQ=q===0?p.sub:p.renew;
      const cashT=surv*((isPay?priceQ*(1-feeRate):0)-econ.varSub);
      const df=Math.pow(1+econ.discountPct/100,-(tau-1)/12);
      const pvT=cashT*df;
      if(isPay){
        horizonPeriods++;
        expectedPaidPeriods+=surv;
      }
      if(q===0)unitSubFirstNet+=cashT*df;
      horizonClv+=pvT;
      horizonClvNom+=cashT;
      accNpvAfterCac+=pvT;
      if(econ.cac>0){
        if(firstCacPaybackMonths===null && accNpvAfterCac>=-1e-7)firstCacPaybackMonths=tau;
        if(accNpvAfterCac<-1e-7)lastBehindCac=tau;
      }
      monthlySeries.push({tau,surv,cashT,df,pvT,cumPv:clean(horizonClv)});
    }
    horizonClv=clean(horizonClv);
    horizonClvNom=clean(horizonClvNom);
    unitSubFirstNet=clean(unitSubFirstNet);
    const netClvAfterCac=clean(horizonClv-econ.cac);
    const clvToCac=econ.cac>0?clean(horizonClv/econ.cac):null;
    const cacPaybackMonths=econ.cac>0
      ? (clean(accNpvAfterCac)<-1e-7 ? null : (lastBehindCac===0 ? 1 : lastBehindCac+1))
      : null;

    // Steady stay payback periods (discounted, no churn) vs one-time perpetual net contribution
    const singleStayContrib=clean(p.sub*(1-feeRate));
    let stayAcc=0, singleStayPaybackPeriods=null;
    for(let tau=1;tau<=600;tau++){
      const q=Math.floor((tau-1)/term);
      const isPay=(tau-1)%term===0;
      const cashT=(isPay?(q===0?p.sub:p.renew)*(1-feeRate):0)-econ.varSub;
      const df=Math.pow(1+econ.discountPct/100,-(tau-1)/12);
      stayAcc+=cashT*df;
      if(tau===1 && stayAcc>=unitBuyNet-1e-9){singleStayPaybackPeriods=1;break;}
      if(q>=0 && stayAcc>=unitBuyNet-1e-9 && (tau%term===0 || tau===1)){
        singleStayPaybackPeriods=q+1;break;
      }
    }
    if(singleStayPaybackPeriods===null && singleStayContrib-econ.varSub*term>=unitBuyNet-1e-9){
      singleStayPaybackPeriods=1;
    }

    return {
      term,months,econ,
      unitBuyNet,unitSubFirstNet,
      horizonPeriods,expectedPaidPeriods:clean(expectedPaidPeriods),
      horizonClv,horizonClvNom,
      netClvAfterCac,clvToCac,
      firstCacPaybackMonths:econ.cac>0?firstCacPaybackMonths:null,
      cacPaybackMonths,
      singleStayPaybackPeriods,
      monthlySeries
    };
  }
  // Safe UI adapter: keeps 0 <= k <= a <= n and prevents single-field cash entry from crashing views
  function normalizePlanForSim(rawPlan) {
    const src = rawPlan || {};
    const nRaw = Number(src.n);
    const n = ok(nRaw) && nRaw >= 1 ? Math.min(1000000, Math.round(nRaw)) : 100;
    const aRaw = Number(src.a);
    const a = ok(aRaw) && aRaw >= 0 ? Math.min(n, Math.round(aRaw)) : n;
    const kRaw = Number(src.k);
    const k = ok(kRaw) && kRaw >= 0 ? Math.min(a, Math.round(kRaw)) : Math.min(a, 0);
    const fcEmpty = src.firstCash === null || src.firstCash === undefined || src.firstCash === '';
    const moEmpty = src.monthly === null || src.monthly === undefined || src.monthly === '';
    const cashIncomplete = fcEmpty !== moEmpty;
    const simPlan = {
      ...src,
      n, a, k,
      firstCash: cashIncomplete ? null : (fcEmpty ? null : Number(src.firstCash)),
      monthly: cashIncomplete ? null : (moEmpty ? null : Number(src.monthly))
    };
    return { simPlan, cashIncomplete, missingCashField: fcEmpty && !moEmpty ? 'firstCash' : (!fcEmpty && moEmpty ? 'monthly' : '') };
  }
  // Enumerate the actual slider positions. No interpolation or willingness estimate.
  function monthlyLimit(p) {
    const sim=forecast(p);
    const start=p.firstCash??0;
    let cap=Infinity,when=0,total=0,receipts=0;
    let netCap=Infinity,netWhen=0,netTotal=0,netReceipts=0;
    for(const row of sim.rows){
      total+=row.receipts[0];
      const limit=(start+total)/row.m;
      if(limit<cap-1e-8){cap=limit;when=row.m;receipts=total}
      netTotal+=row.incContrib[0];
      const nLimit=(start+netTotal)/row.m;
      if(nLimit<netCap-1e-8){netCap=nLimit;netWhen=row.m;netReceipts=netTotal}
    }
    const scale=['JPY','KRW','TWD'].includes(p.cur)?1:100;
    const step=1/scale;
    const admissible=Math.floor(cap*scale+1e-6)/scale;
    const counterDeficit=clean((admissible+step)*when-(start+receipts));
    const netAdmissible=Math.floor(netCap*scale+1e-6)/scale;
    const netCounterDeficit=clean((netAdmissible+step)*netWhen-(start+netReceipts));
    return {
      start,when,receipts,cap,admissible,step,counterDeficit,
      netWhen,netReceipts,netCap,netAdmissible,netCounterDeficit,
      hasVarCosts:sim.econ.hasVarCosts
    };
  }
  function switching(p) {
    const points=Array.from({length:101},(_,retain)=>{
      const model=forecast({...p,retain});
      const [a,,c]=model.stats;
      const [ea,,ec]=model.econStats;
      const difference=clean(a.sum-c.sum);
      const contribDiff=clean(ea.netContrib-ec.netContrib);
      const netDeficit=model.funded?ea.cashNeed:null;
      const netNegative=model.funded?ea.cashNegM:null;
      return {
        retain,difference,
        deficit:model.funded?a.need:null,
        negative:model.funded?a.neg:null,
        pass:difference>=0&&(!model.funded||a.neg<0),
        contribDiff,netDeficit,netNegative,
        contribPass:contribDiff>=0&&(!model.funded||ea.cashNegM<0)
      };
    });
    return {
      lo:points[0],hi:points[100],
      matched:points.find(x=>x.difference>=0)?.retain??null,
      viable:points.find(x=>x.pass)?.retain??null,
      matchedContrib:points.find(x=>x.contribDiff>=0)?.retain??null,
      viableContrib:points.find(x=>x.contribPass)?.retain??null,
      points
    };
  }
  // Sensitivity analysis: never rank different units together!
  function sensitivity(p) {
    const baseEcon=getEcon(p);
    const baseSim=forecast(p);
    const aliasNames=['純訂閱','雙軌','買斷'];
    const evalMod=(modP)=>{
      const sim=forecast(modP);
      const [eA,,eC]=sim.econStats;
      const bestIdx=sim.contribLeaders[0];
      return {
        aMinusC:clean(eA.netContrib-eC.netContrib),
        bestIdx,
        leaders:sim.contribLeaders.slice(),
        leaderLabel:sim.contribLeaders.map(i=>aliasNames[i]).join('、'),
        cashSafeA:!sim.funded||eA.cashNegM<0,
        cashLowA:eA.cashLow,
        netContrib:sim.econStats.map(x=>x.netContrib)
      };
    };
    const baseRes=evalMod(p);
    const firstRate=p.a>0?p.k/p.a:1;
    const makeParam=(key,label,unit,lowVal,baseVal,highVal,basis,buildLow,buildHigh)=>{
      const lowRes=evalMod(buildLow());
      const highRes=evalMod(buildHigh());
      const flipsDecision=(lowRes.bestIdx!==highRes.bestIdx)||(lowRes.bestIdx!==baseRes.bestIdx)||(lowRes.cashSafeA!==highRes.cashSafeA);
      const noDiff=Math.abs(lowRes.aMinusC-highRes.aMinusC)<1e-6 && lowRes.bestIdx===highRes.bestIdx && lowRes.cashSafeA===highRes.cashSafeA;
      let dormantReason='';
      if(noDiff){
        if(key==='retain'){
          if(p.months<=p.term)dormantReason='本觀察期（'+p.months+' 個月）內連首批首次續訂（第 '+(1+p.term)+' 月）都尚未到期，此比例暫時不會影響結果，並非長期不重要。';
          else if(p.months<=2*p.term&&p.newcomers===0)dormantReason='本觀察期（'+p.months+' 個月）內首批第二次續訂（第 '+(1+2*p.term)+' 月）尚未到期且無新客，尚未觸發受此比例影響的批次，並非往後續訂率不重要。';
          else if(p.months<=1+p.term&&p.newcomers>0)dormantReason='本觀察期（'+p.months+' 個月）內新客與首批第二次續訂皆尚未到期，暫未受此比例影響。';
          else dormantReason='目前條件下無受此比例影響之到期批次，因此測試區間未產生差異。';
        }else if(key==='firstRenew'){
          if(p.a===0)dormantReason='首批願意改訂人數為 0，無可續訂客戶。';
          else if(p.months<=p.term)dormantReason='本觀察期（'+p.months+' 個月）內首批首次續訂（第 '+(1+p.term)+' 月）尚未到期，暫未影響結果。';
          else dormantReason='此區間未產生差異。';
        }else if(key==='newcomers'){
          if(p.months===1)dormantReason='觀察期僅 1 個月，第 2 月起的新客尚未進入試算。';
          else dormantReason='目前條件下新客變動未產生差額變化。';
        }else if(key==='feePct'){
          dormantReason='目前所有方案收入皆等於 0 或變動費率影響相互抵銷。';
        }else{
          dormantReason='此觀察條件下，測試區間未產生結果差異。';
        }
      }
      return {key,label,unit,lowVal,baseVal,highVal,basis,lowRes,baseRes,highRes,flipsDecision,dormantReason};
    };

    const lowA=Math.min(p.a,Math.max(p.n>1?1:0,Math.round(p.n*0.6)));
    const highA=p.n;
    const lowK=Math.min(p.k,Math.round(p.a*0.6));
    const highK=p.a;
    const lowRetain=Math.min(p.retain,60);
    const highRetain=Math.max(p.retain,95);
    const highNew=Math.max(20,p.newcomers*2);
    const highFee=Math.max(30,baseEcon.feePct);

    const items=[
      makeParam('willing','首批願意改訂人數（佔原客比例）','人',lowA,p.a,highA,
        '以原客 60% 保守壓力下界（參考訂閱疲勞／取消意願調查之轉移阻力）至 100% 全數改訂；首批續訂人數按同比例縮放。',
        ()=>({...p,a:lowA,k:Math.min(lowA,Math.round(lowA*firstRate))}),
        ()=>({...p,a:highA,k:Math.min(highA,Math.round(highA*firstRate))})),
      makeParam('firstRenew','首批第一次續訂人數','人',lowK,p.k,highK,
        '以首批改訂者 60% 保守留存至 100% 全數續訂作為壓力測試區間。',
        ()=>({...p,k:lowK}),
        ()=>({...p,k:highK})),
      makeParam('retain','往後每次續訂比例','%',lowRetain,p.retain,highRetain,
        '一般工具軟體保守續訂率 60% 至高黏著雲端軟體 95%（目前設定超出則自動擴展區間）。',
        ()=>({...p,retain:lowRetain}),
        ()=>({...p,retain:highRetain})),
      makeParam('newcomers','每月自然新客數','人/月',0,p.newcomers,highNew,
        '從零新客停滯壓力測試至目前自然獲客的 2 倍（最低測試至 20 人/月）。',
        ()=>({...p,newcomers:0}),
        ()=>({...p,newcomers:highNew})),
      makeParam('feePct','通路抽成與金流費率','%',0,baseEcon.feePct,highFee,
        '從 0% 基準（無抽成）至數位平台標準 30% 通路抽成（如目前高於 30% 則擴展含目前值）。',
        ()=>({...p,feePct:0}),
        ()=>({...p,feePct:highFee}))
    ];

    const hwA=Math.round(p.a*0.8);
    const hwK=Math.max(0,Math.min(hwA,Math.round(hwA*Math.max(0,firstRate-0.15))));
    const hwRetain=Math.max(0,p.retain-15);
    const hwNew=Math.floor(p.newcomers*0.5);
    const headwindP={...p,a:hwA,k:hwK,retain:hwRetain,newcomers:hwNew};

    const costFee=Math.min(95,Math.max(30,baseEcon.feePct+15));
    const costExtra=p.extra>0?Math.round(p.extra*1.2*100)/100:Math.round((baseSim.stats[0].sum/p.months)*0.05*100)/100;
    const costShockP={...p,feePct:costFee,extra:costExtra};

    const joint=[
      {id:'base',name:'基準情境（目前設定）',desc:'不改動任何假設',res:baseRes},
      {id:'headwind',name:'轉型逆風同時發生',desc:'改訂人數 ×0.8（'+hwA+' 人）、首續率與後續續訂各 −15 百分點（'+hwRetain+'%）、新客減半（'+hwNew+' 人/月）',res:evalMod(headwindP)},
      {id:'costshock',name:'通路抽成與維護超支同時發生',desc:'通路費率調升至 '+costFee+'%、雙軌月加費增至 '+costExtra,res:evalMod(costShockP)}
    ];

    return {months:p.months,term:p.term,hasEcon:baseEcon.active,baseRes,items,joint};
  }
  function decisionMatrix(p) {
    const willingRates=[60,70,80,90,100];
    const retainRates=[60,70,80,90,100];
    const cells=[];
    for(const wp of willingRates){
      const row=[];
      const cellA=Math.max(0,Math.min(p.n,Math.round(p.n*wp/100)));
      for(const rp of retainRates){
        const cellK=Math.max(0,Math.min(cellA,Math.round(cellA*rp/100)));
        const sim=forecast({...p,a:cellA,k:cellK,retain:rp});
        const [eA,eB,eC]=sim.econStats;
        row.push({
          willingPct:wp,retainPct:rp,cellA,cellK,
          leaderIdx:sim.contribLeaders[0],
          leaders:sim.contribLeaders.slice(),
          deficitA:sim.funded&&eA.cashNegM>0,
          deficitB:sim.funded&&eB.cashNegM>0,
          deficitC:sim.funded&&eC.cashNegM>0,
          aMinusC:clean(eA.netContrib-eC.netContrib),
          bestContrib:Math.max(eA.netContrib,eB.netContrib,eC.netContrib)
        });
      }
      cells.push(row);
    }
    return {willingRates,retainRates,cells};
  }
  // Borrowed VOI thinking (qualitative + switching boundaries, NOT formal probabilistic EVPI)
  function voiPriorities(p) {
    const base=forecast(p), sw=switching(p), lim=monthlyLimit(p), sens=sensitivity(p);
    const econ=base.econ;
    const priority=[], blocker=[], lowPriority=[];
    const cur=p.cur;
    const scale=['JPY','KRW','TWD'].includes(cur)?1:100;
    const moneyStep=1/scale;

    const fmtAmt=v=>(Math.round((v+Number.EPSILON)*100)/100).toLocaleString('en-US',{maximumFractionDigits:2});
    const useEcon=econ.hasVarCosts||econ.active;
    if(useEcon ? !base.trial.contrib.possibleContrib : !base.trial.possible){
      const tc=base.trial.contrib;
      blocker.push({
        item:'首期改訂比例與定價結構',
        targetWho:'定價／產品主管與業務團隊',
        thresholdNote:useEcon
          ? (tc.needContrib===null
            ? '含通路抽成與變動成本後，訂閱續期單位淨貢獻 ≤ 0，無法靠續訂追平買斷。'
            : '含成本與折現後兩期門檻需要 '+tc.needContrib+' 人，但首批僅 '+p.a+' 人改訂，即使 100% 續訂仍差 '+fmtAmt(clean(-tc.bestContrib))+' '+cur+'。')
          : '兩期收款門檻需要 '+base.trial.need+' 人，但首批僅 '+p.a+' 人改訂，即使 100% 續訂仍差 '+fmtAmt(clean(-base.trial.best))+' '+cur+'。',
        reason:'前提受阻：先不必花錢精算長期流失率，應優先重新評估定價、降低通路抽成或提高首期改訂率。'
      });
    }
    if(useEcon ? base.contribLoad<0 : base.load<0){
      const gapLoad=useEcon?base.contribLoad:base.load;
      blocker.push({
        item:'拒絕轉訂者是否改買買斷（回流比例）',
        targetWho:'歷史銷售紀錄／客服與銷售團隊',
        thresholdNote:'即使雙軌每月維護加費為 0，雙軌全期'+(useEcon?'淨邊際貢獻':'總收款')+'仍落後較高之單一方案 '+fmtAmt(clean(-gapLoad*p.months))+' '+cur+'。',
        reason:'前提受阻：除非實證顯示更多拒訂者願意回頭買斷，否則在目前假設下雙軌不具優勢。'
      });
    }
    const aNegActive = useEcon ? base.econStats[0].cashNegM>0 : base.stats[0].neg>0;
    const swViableActive = useEcon ? sw.viableContrib : sw.viable;
    const swHiNeg = useEcon ? sw.hi.netNegative : sw.hi.negative;
    const swHiDef = useEcon ? sw.hi.netDeficit : sw.hi.deficit;
    if(base.funded && aNegActive && swViableActive===null && swHiNeg!==null && swHiNeg>0){
      blocker.push({
        item:'過渡期營運資金與籌資安排',
        targetWho:'財務長／資金調度與會計團隊',
        thresholdNote:'即使後續 100% 續訂，純訂閱（'+(useEcon?'含變動成本後':'名目收款')+'）仍於第 '+swHiNeg+' 月出現資金缺口，至少需補 '+fmtAmt(swHiDef)+' '+cur+'。',
        reason:'資金前提受阻：這是收款時間差與前期燒錢問題，單靠改善留存率無法解決，需評估現金緩衝、融資額度或保留買斷雙軌。'
      });
    }

    const whoMap={
      willing:['行銷／業務部門與小規模 A/B 試行','查過去新方案導流頁的實際轉單率，以及客戶對取消買斷的訪談／客服紀錄。'],
      firstRenew:['產品分析／帳務系統（Cohort 留存）','追蹤同一批首購訂戶在第 '+(1+p.term)+' 月的真實扣款成功率與主動解約率（區分「忘記退訂」與「主動使用」）。'],
      retain:['產品分析／帳務系統（多期 Cohort 留存）','追蹤第 2 次以上續約批次的真實付款留存與降級比例，勿以整體月解約率直接換算。'],
      newcomers:['行銷部門／流量與獲客歸因報表','查過去 12 個月自然進客量與付費投放之邊際獲客數。'],
      feePct:['財務／法務與通路合約','核對官網金流合約、App Store / Steam 平台抽成條件與退款手續費。']
    };

    for(const item of sens.items){
      if(item.flipsDecision){
        const [who,how]=whoMap[item.key]||['內部相關部門','核對同期間實際交易紀錄'];
        const leadChanged=item.lowRes.bestIdx!==item.highRes.bestIdx;
        const cashChanged=item.lowRes.cashSafeA!==item.highRes.cashSafeA;
        const flipMsg=leadChanged
          ?'結論從「'+item.lowRes.leaderLabel+'」翻轉為「'+item.highRes.leaderLabel+'」'+(cashChanged?'，且純訂閱資金安全狀態改變':'')
          :'領先方案維持「'+item.baseRes.leaderLabel+'」，但純訂閱資金安全狀態改變（'+(item.lowRes.cashSafeA?'安全':'缺錢')+' → '+(item.highRes.cashSafeA?'安全':'缺錢')+'）';
        priority.push({
          item:item.label,
          targetWho:who,
          thresholdNote:'在測試範圍（'+fmtAmt(item.lowVal)+' ～ '+fmtAmt(item.highVal)+' '+item.unit+'）內，'+flipMsg+'。',
          reason:how
        });
      }else if(item.dormantReason){
        lowPriority.push({
          item:item.label,
          targetWho:(whoMap[item.key]||['內部相關部門'])[0],
          thresholdNote:'本觀察期（'+p.months+' 個月）內暫未改變結果。',
          reason:item.dormantReason
        });
      }else{
        lowPriority.push({
          item:item.label,
          targetWho:(whoMap[item.key]||['內部相關部門'])[0],
          thresholdNote:'在合理測試區間（'+fmtAmt(item.lowVal)+' ～ '+fmtAmt(item.highVal)+' '+item.unit+'）內，領先方案維持「'+item.baseRes.leaderLabel+'」不變。',
          reason:'依目前設定，即使存在誤差亦不會翻盤；但若其他條件大幅惡化仍應重新檢查。'
        });
      }
    }

    if(!base.funded){
      priority.push({
        item:'期初可用現金與逐月固定現金支出',
        targetWho:'財務／會計部門（現金流量表與付款行事曆）',
        thresholdNote:'目前未填寫期初現金與月支出；若以期初 0 試算，純訂閱每月最高僅能支出 '+fmtAmt(lim.admissible)+' '+cur+'（多 '+fmtAmt(moneyStep)+' 即於第 '+lim.when+' 月缺錢）。',
        reason:'沒有實際現金部位與到期付款日期，無法判斷轉型期間是否斷鏈。'
      });
    }
    if(!econ.hasVarCosts){
      priority.push({
        item:'可避免變動成本與通路抽成',
        targetWho:'產品工程／雲端帳單／客服與通路合約',
        thresholdNote:'目前變動成本與抽成皆設為 0，僅比較名目收款。若離開客戶可省下可避免成本，結論可能翻轉（見漲價頁 66→52 人反例）。',
        reason:'先確認哪些成本隨客戶增減而真正改變（例如金流抽成、AI 推論費、授權金），勿混入固定薪資。'
      });
    }
    if(base.load>=0){
      const nearCeiling=p.extra>=base.load*0.7;
      (nearCeiling?priority:lowPriority).push({
        item:'雙軌版本每月增額維護費',
        targetWho:'研發主管與 QA／客服部門（工時分攤表）',
        thresholdNote:'名目收款版上限為 '+fmtAmt(base.loadAffordable)+' '+cur+'/月（再多 '+fmtAmt(base.loadStep)+' 期末即落後 '+fmtAmt(clean(-base.loadCounterDiff))+' '+cur+'）；目前設定 '+fmtAmt(p.extra)+' '+cur+'/月。',
        reason:nearCeiling?'目前加費已接近轉折邊界（超過上限 70%），需核實維護買斷舊版的實際邊際工時與客服費用。':'目前加費距離轉折上限尚有餘裕，但仍須確認未遺漏隱藏維護成本。'
      });
    }
    if(!p.custom&&p.id!=='own'){
      lowPriority.push({
        item:'目前公開參考售價（'+p.name+'）',
        targetWho:'公開定價頁（已查核）',
        thresholdNote:'買斷 '+p.buy+' / 訂閱首期 '+p.sub+' '+cur+'。',
        reason:'官方公開價格不確定性較低；僅在公司調整定價、匯率或區域促銷時需重查，真正未知的是續期是否同價。'
      });
    }

    return {priority,blocker,lowPriority};
  }
  function sd(values) {
    const xs=values.filter(ok);
    if(xs.length<2)return null;
    const mean=sum(xs)/xs.length;
    return Math.sqrt(sum(xs.map(x=>(x-mean)**2))/(xs.length-1));
  }
  const rate=(v,base)=>ok(v)&&ok(base)&&base>0 ? 100*(v-base)/base : null;
  const two=n=>String(n).padStart(2,'0');
  const date=i=>String(Math.floor(i/12)).padStart(4,'0')+'-'+two(1+i%12);
  function series(trend){
    if(!trend||trend.tool.length!==trend.subscription.length)throw Error('沒有可比的雙序列。');
    const [y,m]=trend.start.split('-').map(Number);
    return trend.tool.map((a,i)=>({date:date(y*12+m-1+i),a,b:trend.subscription[i]}));
  }
  function analyse(input) {
    const seen=new Map();
    input.forEach(({date:d,a,b},i)=>{
      if(!/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(d))throw Error('第 '+(i+2)+' 列月份須為 YYYY-MM。');
      if(seen.has(d))throw Error(d+' 重複，請確認是否重複匯入。');
      if(![a,b].every(t=>t===null||(ok(t)&&t>=0&&t<=1e13)))throw Error(d+' 收入欄請填非負數或留空。');
      seen.set(d,{date:d,a,b,total:a===null||b===null?null:a+b});
    });
    if(!seen.size)throw Error('找不到有效月份。');
    const keys=Array.from(seen.keys()).sort();
    const idx=d=>+d.slice(0,4)*12+ +d.slice(5)-1, start=idx(keys[0]),stop=idx(keys.at(-1));
    if(stop-start>=1200)throw Error('單次分析最多 1,200 個月。');
    const rows=[];
    for(let i=start;i<=stop;i++){
      const d=date(i),now=seen.get(d) || {date:d,a:null,b:null,total:null,missing:true};
      const prev=seen.get(date(i-12));
      const pair=ok(now.total)&&ok(prev?.total);
      const rates=['a','b','total'].map(k=>rate(now[k],prev?.[k]));
      const gap=pair?clean(prev.a-now.a):null,gain=pair?clean(now.b-prev.b):null;
      rows.push({...now,prev,pair,rates,gap,gain,net:pair?clean(gain-gap):null,q:i%3===2});
    }
    const pairs=rows.filter(r=>r.pair),falls=pairs.filter(r=>r.gap>0),hits=falls.filter(r=>r.net>=0);
    const all=['a','b','total'].map((key,i)=>{
      const xs=pairs.map(r=>r.rates[i]).filter(ok), qs=pairs.filter(r=>r.q).map(r=>r.rates[i]).filter(ok);
      return {n:xs.length,declines:xs.filter(x=>x<0).length,sd:sd(xs),qn:qs.length,qsd:sd(qs)};
    });
    return {rows,pairs,falls,hits,all,tight:falls.slice().sort((x,y)=>x.net-y.net)[0],
      missing:rows.filter(r=>r.missing).length,blanks:rows.filter(r=>!r.missing&&r.total===null).length};
  }
  function annual(rows, kind='case') {
    return rows.map((row,i)=>{
      const prev=rows[i-1],end=String(row.period_end||'');
      const days=prev?(Date.parse(end)-Date.parse(prev.period_end))/86400000:NaN;
      const reason=!prev?'無上期':prev.scope!==row.scope?'報表範圍改變':
        !(days>=340&&days<=385)?'年度未連續':row.period_start&&Date.parse(row.period_start)-Date.parse(prev.period_end)!==86400000?'期間不銜接':'';
      const m=row.revenue_m,op=row.op_income_m,ni=row.net_income_m,ocf=row.ocf_m,cash=row.cash_m,liab=row.curr_liab_m;
      const monthly=ok(op)&&ok(m)&&(m-op)>1e-9?(m-op)*1000000/12:null;
      const cashCoverage=ok(cash)&&ok(liab)&&liab>1e-9?cash/liab:null;
      const zeroRevRunwayMonths=ok(cash)&&cash>=0&&ok(op)&&ok(m)&&(m-op)>1e-9?(cash*12)/(m-op):null;
      const nonCashHeavy=ok(op)&&op<0&&ok(ocf)&&ok(m)&&(ocf-op)>0.2*Math.max(1,m);
      let earningsQuality={value:null,state:'missing'};
      if(kind==='financial'){
        earningsQuality={value:null,state:'financial'};
      }else if(ok(ocf)&&ok(ni)){
        if(ni<=0&&ocf>0)earningsQuality={value:null,state:'loss_pos_ocf'};
        else if(ni<=0&&ocf<=0)earningsQuality={value:null,state:'loss_neg_ocf'};
        else if(ni>0&&ocf<=0)earningsQuality={value:ocf/ni,state:'profit_neg_ocf'};
        else{
          const ratio=ocf/ni;
          const isLowBase=(ok(m)&&m>0&&ni/m<0.02)||ratio>10;
          earningsQuality={value:ratio,state:isLowBase?'low_base':'normal'};
        }
      }
      return {...row,reason,prev:reason?null:prev, yoy:reason?null:rate(m,prev.revenue_m),
        margin:ok(op)&&ok(m)&&m>0?100*op/m:null,
        monthly,
        cashCoverage,
        zeroRevRunwayMonths,
        nonCashHeavy,
        earningsQuality,
        period:row.fy+(row.scope&&row.scope!=='年報'?' '+row.scope:'')};
    });
  }
  // Build T0=100 transition index series; blocks non-positive bases and flags scope changes
  function opIndexSeries(rows, metric='op_income_m', baseFy=null, endFy=null) {
    if(!Array.isArray(rows)||!rows.length)return null;
    const byEnd=new Map();
    for(const r of rows){
      const key=r.period_end||r.fy;
      if(!byEnd.has(key))byEnd.set(key,[]);
      byEnd.get(key).push(r);
    }
    let primary=[];
    for(const list of byEnd.values()){
      if(list.length===1)primary.push(list[0]);
      else {
        const cons=list.find(x=>x.scope==='合併');
        primary.push(cons||list[0]);
      }
    }
    if(baseFy){
      const sIdx=primary.findIndex(x=>x.fy===baseFy);
      if(sIdx>=0)primary=primary.slice(sIdx);
    }
    if(endFy){
      const eIdx=primary.findIndex(x=>x.fy===endFy);
      if(eIdx>=0)primary=primary.slice(0,eIdx+1);
    }
    if(!primary.length)return null;
    const base=primary[0];
    const baseVal=base?.[metric];
    if(!ok(baseVal)||baseVal<=0)return null;
    const points=primary.map((r,idx)=>{
      const val=r[metric];
      const index=ok(val)?(val/baseVal)*100:null;
      const scopeChanged=idx>0 && Boolean(r.scope && primary[idx-1].scope && r.scope!==primary[idx-1].scope);
      let sameScopePrevIdx=null, sameScopeYoyPct=null;
      if(scopeChanged){
        const prevList=byEnd.get(primary[idx-1].period_end||primary[idx-1].fy)||[];
        const match=prevList.find(x=>x.scope===r.scope && ok(x[metric]) && x[metric]>0);
        if(match){
          sameScopePrevIdx=(match[metric]/baseVal)*100;
          sameScopeYoyPct=((val-match[metric])/match[metric])*100;
        }
      }
      return {
        fy:r.fy,
        period:r.fy+(r.scope&&r.scope!=='年報'?' '+r.scope:''),
        scope:r.scope||'年報',
        value:ok(val)?val:null,
        index,
        index1:+((index??0).toFixed(1)),
        scopeChanged,
        sameScopePrevIdx:sameScopePrevIdx!==null?+(sameScopePrevIdx.toFixed(1)):null,
        sameScopeYoyPct:sameScopeYoyPct!==null?+(sameScopeYoyPct.toFixed(2)):null
      };
    });
    return {metric,baseFy:base.fy,baseVal,points};
  }
  return {
    threshold,repricing,incrementalPricing,forecast,analyse,sd,rate,series,annual,
    opIndexSeries,unitEconomics,normalizePlanForSim,
    switching,monthlyLimit,sensitivity,decisionMatrix,voiPriorities,getEcon
  };
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Finance;
