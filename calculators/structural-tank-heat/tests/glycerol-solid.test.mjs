import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultProject} from '../src/defaults.mjs';
import {normalizeProject,solveTank,phaseDefinition,materialProperty} from '../src/engine.mjs';
import {synchronizeSurfaces} from '../src/ui-state.mjs';
const close=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
function coldTank(){
 const p=normalizeProject(defaultProject());p.tank={L:55,W:13,H:6,fill:100};p.env={sea:-5,air:-25,fore:0,aft:0,wind:13};
 p.surfaces.find(s=>s.id==='port').gap=.8;
 const bottom=p.surfaces.find(s=>s.id==='bottom');bottom.gap=1.1;bottom.boundaryDepth=.3;
 const deck=p.surfaces.find(s=>s.id==='deck');deck.adjacency='double';deck.gap=3;deck.members[0].spacing=.6;deck.members[1].spacing=2.1;deck.members[1].height=.5;
 return synchronizeSurfaces(p);
}
test('Crystalline glycerol has a sourced 290K conductivity estimate, not a liquid property copied to the solid',()=>{
 const p=defaultProject(),c=p.cargos.find(c=>c.id==='glycerol'),ph=phaseDefinition(c);
 close(ph.lambda,138*290**(-.95));assert.ok(ph.lambda>.63&&ph.lambda<.64);assert.equal(ph.lambdaReferenceK,290);
 assert.ok(ph.lambdaSource.includes('1.4941335'));assert.ok(ph.lambdaSource.includes('Doğrudan atmosfer basıncı ölçümü değildir'));
 assert.ok(ph.lambda>2*materialProperty(c,40,'lambda'));
});
test('Previously blocked cold glycerol tank closes all six surfaces and both phase-front heat balances',()=>{
 const p=coldTank(),c=p.cargos.find(c=>c.id==='glycerol'),r=solveTank(p,c);assert.equal(r.incomplete,false);assert.equal(r.issues.length,0);assert.equal(r.rows.length,6);
 const bottom=r.rows.find(x=>x.id==='bottom'),ph=bottom.details.inside.phase,q=bottom.kW*1000/bottom.A,depth=p.surfaces.find(s=>s.id==='bottom').boundaryDepth;
 assert.equal(ph.active,true);assert.ok(ph.thickness>0&&ph.thickness<depth);
 close(q,materialProperty(c,c.hold,'lambda')*(c.hold-ph.onset)/(depth-ph.thickness));
 close(q,ph.lambda*(ph.onset-bottom.wall)/ph.thickness);
 close(q,bottom.details.cavity.h*(bottom.wall-bottom.outerWall));
 close(r.total,r.rows.reduce((a,x)=>a+x.kW,0));assert.ok(r.total>380&&r.total<390);
 assert.equal(r.materialAssumptions.length,1);assert.ok(r.materialAssumptions[0].includes('290 K'));
});
test('Solid reference assumption is reported only when solidification is active',()=>{
 const p=coldTank(),c=p.cargos.find(c=>c.id==='glycerol');p.env.sea=15;p.env.air=15;p.env.fore=20;p.env.aft=20;
 const r=solveTank(p,c);assert.equal(r.incomplete,false);assert.equal(r.materialAssumptions.length,0);
 assert.ok(r.rows.every(x=>!x.details.inside.phase?.active));
});
