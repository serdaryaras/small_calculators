import test from 'node:test';
import assert from 'node:assert/strict';
import {steelProperties,steelConductivity,solveFace,cavity,normalizeProject,materialProperty,solveTank} from '../src/engine.mjs';
import {defaultProject} from '../src/defaults.mjs';
import {assessResult} from '../src/result-status.mjs';
const close=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);

test('Carbon steel follows the sourced temperature law and explicitly identifies the 20C reference',()=>{
 close(steelConductivity(40),52.668);close(steelConductivity(55),52.1685);close(steelConductivity(35),52.8345);
 close(steelConductivity(800),27.3);close(steelConductivity(1200),27.3);
 const cold=steelProperties(-15);close(cold.value,53.334);assert.equal(cold.evaluatedT,20);assert.equal(cold.lowTemperatureReference,true);assert.ok(cold.note);
 assert.throws(()=>steelConductivity(1201),/1200/);assert.throws(()=>steelConductivity(null),/sıcaklığı/);
});
test('Every face uses cargo-temperature steel rather than the legacy fixed project number',()=>{
 const p=normalizeProject(defaultProject()),c=p.cargos.find(c=>c.id==='ppg');p.env.wind=8;p.steel=1;
 const a=solveTank(p,c,35),b=solveTank(p,c,45);assert.equal(a.incomplete,false);assert.equal(b.incomplete,false);
 for(const row of a.rows)close(row.details.steel.value,52.8345);
 for(const row of b.rows)close(row.details.steel.value,52.5015);
 const r=solveFace(p,p.surfaces.find(s=>s.id==='bottom'),c);p.steel=999;close(solveFace(p,p.surfaces.find(s=>s.id==='bottom'),c).U,r.U);
});
test('Air conduction in an empty double bottom is temperature dependent and remains when steel is absent',()=>{
 const p=normalizeProject(defaultProject()),s=p.surfaces.find(s=>s.id==='bottom');s.members.forEach(m=>m.enabled=false);s.gap=1.2;
 const r=cavity(p,s,35,5,52.668);close(r.bridge,0);close(r.air,materialProperty({id:'air'},20,'lambda')/1.2);close(r.h,r.air);
 const warmer=cavity(p,s,55,25,52.668);assert.ok(warmer.air>r.air);assert.equal(r.rad,0);close(r.airTemperature,20);
});
test('Unsolved faces expose grouped reasons and cannot receive a preliminary-use label',()=>{
 const r={rows:[{},{},{},{},{}],issues:[{surface:'Dip',message:'Katı tabaka iletkenliği gerekli.'}],incomplete:true,total:null};
 const a=assessResult(r);assert.equal(a.complete,false);assert.equal(a.label,'5/6 yüzey hesaplandı');assert.equal(a.blockers[0].surfaces[0],'Dip');assert.ok(a.blockers[0].message.includes('iletkenliği'));assert.ok(a.use.includes('kullanılamaz'));
 const b=assessResult({rows:[],incomplete:true,issues:[{surface:'İskele',message:'Faz bilgisi yok'},{surface:'Sancak',message:'Faz bilgisi yok'}]});assert.equal(b.blockers.length,1);assert.equal(b.blockers[0].surfaces.length,2);
});
test('Radiation bounds are qualified and do not become an invented accuracy guarantee',()=>{
 const r={rows:Array.from({length:6},()=>({})),total:100,incomplete:false,radiationBound:true,boundHasGains:false};
 const a=assessResult(r);assert.equal(a.complete,true);assert.ok(a.label.includes('Muhafazakâr'));assert.ok(a.use.includes('hata aralığı mevcut değildir'));
 const b=assessResult({...r,boundHasGains:true});assert.ok(!b.label.includes('Muhafazakâr'));assert.ok(b.basis.includes('üst sınır olduğu söylenemez'));
 assert.equal(assessResult({...r,rows:r.rows.slice(1)}).complete,false);
});
