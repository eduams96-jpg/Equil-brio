'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{performance}=require('node:perf_hooks'),F=require('../finance.js'),current=require('../reports-model.js'),baseline=require('../../historico/baselines/baseline-0.41.2/reports-model.js');
const d=F.empty();
d.ledgerCoreVersion=1;
d.accounts=Array.from({length:100},(_,i)=>({id:'a'+i,name:'Conta '+i,type:'Banco',openingBalance:1000,balance:1000}));
d.transactions=Array.from({length:50000},(_,i)=>({id:'t'+i,date:'2026-'+String(i%9+1).padStart(2,'0')+'-01',type:i%2?'income':'expense',amount:(i%99+1)/100,account:'Conta '+i%100,description:'Movimento '+i,category:'Casa / '+i%8}));
F.refreshBalances(d);
const before=JSON.stringify(d),options={year:'2026',asOf:'2026-09-10'};
// The historical implementation reads its clock directly.
F.today=()=>options.asOf;
require('../../historico/baselines/baseline-0.41.2/finance.js').today=F.today;
const time=fn=>{const at=performance.now(),result=fn(d,options);return {ms:performance.now()-at,result};};
const oldSamples=[],newSamples=[];
for(let i=0;i<3;i++){
 const old=time(baseline.analyse),now=time(current.analyse);
 const {months,accounts,startBalanceAt,...common}=now.result;
 assert.equal(startBalanceAt,'2025-12-31');
 const baselineMonths=months.map(({status,hasData,...row},index)=>{
  assert.equal(status,index<8?'complete':index===8?'partial':'future');
  assert.equal(hasData,index<9);
  return row;
 });
 const baselineAccounts=accounts.map(({startBalance,balanceChange,...row})=>{
  assert.equal(startBalance,1000);
  assert.equal(balanceChange,F.money(row.balance-startBalance));
  return row;
 });
 assert.deepEqual({...common,months:baselineMonths,accounts:baselineAccounts},old.result);
 oldSamples.push(old.ms);
 newSamples.push(now.ms);
}
assert.equal(JSON.stringify(d),before);
const median=a=>a.slice().sort((a,b)=>a-b)[1],out=path.resolve(__dirname,'../validacao/benchmark-0413');
fs.mkdirSync(out,{recursive:true});
const report={passed:true,baselineVersion:'0.41.2',movements:50000,accounts:100,baselineMs:median(oldSamples),currentMs:median(newSamples),baselineSamples:oldSamples,currentSamples:newSamples,equivalent:true,readOnly:true};
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report));
