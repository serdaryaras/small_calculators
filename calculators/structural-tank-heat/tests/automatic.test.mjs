import test from 'node:test';
import assert from 'node:assert/strict';
import {MATERIAL_DATA} from '../src/material-data.mjs';
import {convection,properties,materialProperty,fin,finB,layered,series,solveFace,solveTank,normalizeProject,calculate,heating,cavity,phaseThickness,notesOilCheck,molassesThermal,characteristic,radiation,PAINTED_STEEL,effectiveEmissivity,cargoEmissivity,phaseDefinition} from '../src/engine.mjs';
import {defaultProject,newCargo} from '../src/defaults.mjs';
const close=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
const cargo=id=>defaultProject().cargos.find(c=>c.id===id);

test('General Nu equations independently reproduce SI Gr, Pr and both alpha branches',()=>{
 const c=cargo('glycerol'),r=convection(c,40,30,1),p=properties(c,40),v=p.nu*1e-6,vw=materialProperty(c,30,'nu')*1e-6;
 const gr=9.80665*p.beta*10/v**2,pr=v*p.rho*p.cp*1000/p.lambda;
 close(r.Gr,gr);close(r.Pr,pr);close(r.laminar,.652*(gr*pr)**.25*(v/vw)**.17*p.lambda);close(r.turbulent,.129*(gr*pr)**(1/3)*(v/vw)**.17*p.lambda);
 close(r.nu,v);close(r.nuCSt,p.nu);assert.equal(r.regime,'turbulent');
});
test('Turbulent length cancels; laminar alpha follows l^-1/4',()=>{
 const c=cargo('ppg'),a=convection(c,35,30,.1),b=convection(c,35,30,2);
 close(a.turbulent,b.turbulent);close(a.laminar/b.laminar,20**.25);assert.equal(a.regime,'laminar');assert.equal(b.regime,'turbulent');
});
test('Source table bounds, unavailable properties and liquid phase are enforced',()=>{
 assert.throws(()=>properties(cargo('glycerol'),10),/faz|katılaşma/);
 assert.ok(properties(cargo('dea'),30).lambda>0);assert.throws(()=>properties(cargo('dea'),27),/faz|katılaşma/);
 assert.throws(()=>properties(cargo('ppg'),180),/veri yok/);
 assert.throws(()=>properties(cargo('molasses'),40),/cp|reoloji/);
});
test('Legacy manual alpha and fuel options cannot override database convection',()=>{
 const c=cargo('glycerol'),a=convection(c,40,30,1);Object.assign(c,{alphaMode:'manual',alpha:1e9,viscosityLaw:'fuel50',nu50:1});
 close(convection(c,40,30,1).alpha,a.alpha);
});
test('All generated data have tagged sources, positive defined values and correct cp scale',()=>{
 for(const [id,d] of Object.entries(MATERIAL_DATA)){assert.ok(d.source&&d.url);for(const r of d.rows)for(const k of ['rho','cp','lambda','nu','beta'])if(r[k]!==null)assert.ok(r[k]>0,`${id} ${r.T} ${k}`);}
 const water=properties({id:'water'},20);assert.ok(water.cp>4.1&&water.cp<4.3);assert.ok(water.nu>.9&&water.nu<1.1);
});
test('Each non-oil pure cargo produces finite, distinct convection',()=>{
 const a=['glycerol','dea','ppg'].map(id=>convection(cargo(id),40,35,1));assert.equal(new Set(a.map(r=>r.alpha)).size,3);for(const r of a)assert.ok(r.alpha>0&&r.alpha<1000);
});
test('Stagnant bottom reproduces notes page 15 independently of convection',()=>{
 const ms=[{enabled:true,height:.3,thickness:.02,spacing:3},{enabled:true,height:.2,thickness:.02,spacing:4}],r=layered(.4,.12,48,ms);
 close(r.h,1/(.1/.12+.1/.44+.2/.68));assert.ok(Math.abs(r.h*15*20*50/1000-11.1)<.05);
});
test('Fin root and corrected horizontal factor',()=>{
 for(const x of [.0001,.34,100]){const B=finB(x);close(-Math.expm1(-B)/B**2,x);}
 assert.equal(fin(20,48,.018,.28,.85,'horizontal').c,1.5);assert.equal(fin(20,48,.018,.28,.85,'vertical').c,2);
});
test('Sea boundary equals sea temperature and retains face energy balance',()=>{
 const p=normalizeProject(defaultProject()),s=p.surfaces[0],c=cargo('ppg');s.adjacency='single';s.members.forEach(m=>m.enabled=false);const r=solveFace(p,s,c);
 close(r.wall,p.env.sea,1e-6);close(r.kW,r.details.inside.h*(c.hold-r.wall)*r.A/1000,1e-5);close(r.outerWall,p.env.sea);
 s.externalAlpha=.001;s.plateEnabled=true;s.plate=10;s.insulationEnabled=true;s.insulation=10;s.wax={enabled:true,thickness:.3,lambda:.1};close(solveFace(p,s,c).kW,r.kW);
});
test('Room wall solves near bulk without rejecting an invalid initial guess',()=>{
 const p=normalizeProject(defaultProject()),s=p.surfaces.find(s=>s.id==='fore'),r=solveFace(p,s,cargo('dea'));
 assert.ok(r.wall>32.4&&r.wall<40);assert.equal(r.details.cavity,null);const q=r.kW*1000/r.A;
 close(q,r.details.inside.h*(r.T-r.wall),1e-5);close(q,r.details.outside.h*(r.outerWall-r.E),1e-5);
});
test('Empty double bottom uses parallel steel and lambda_air over gap, not a fixed percentage',()=>{
 const p=normalizeProject(defaultProject()),s=p.surfaces.find(s=>s.id==='bottom'),c=cargo('ppg'),r=solveFace(p,s,c),b=(54-.0333*c.hold)/s.gap*(.01/.8+.015/2);
 const airLambda=materialProperty({id:'air'},(r.wall+r.outerWall)/2,'lambda'),air=airLambda/s.gap;
 close(r.details.cavity.bridge,b);close(r.details.cavity.air,air,1e-7);close(r.details.cavity.h,b+air,1e-7);close(r.U,series(properties(c,c.hold).lambda/s.boundaryDepth,b+air),1e-7);
 s.dbAirRatio=100;close(solveFace(p,s,c).U,r.U);s.members[0].height=.3;assert.throws(()=>solveFace(p,s,c),/tam yüksekliğe/);
});
test('Missing emissivity, missing model and partial results never become a valid total',()=>{
 const p=normalizeProject(defaultProject()),c=cargo('ppg'),r=solveTank(p,c);assert.equal(r.total,null);assert.equal(r.incomplete,true);assert.ok(r.rows.length>0);assert.ok(r.issues.some(x=>/rüzgâr/.test(x.message)));
 p.surfaces[0].cavityContent='ballast';assert.ok(solveFace(p,p.surfaces[0],c).kW>0);
 const out=calculate(p);assert.equal(out.worst,null);assert.equal(out.partial,true);
});
test('Equal-temperature cargo is zero without hidden outside loss',()=>{
 const p=normalizeProject(defaultProject()),s=p.surfaces[0];s.adjacency='double';s.cavityContent='cargo';s.cargoDelta=0;close(solveFace(p,s,cargo('ppg')).kW,0);s.cargoDelta=-5;const r=solveFace(p,s,cargo('ppg'));assert.ok(r.kW>0);assert.equal(r.details.cavity,null);close(r.kW*1000/r.A,r.details.outside.h*(r.outerWall-r.E),1e-5);
});
test('Legacy migration clears fabricated emissivity and wind samples',()=>{
 const p=defaultProject();delete p.methodVersion;for(const s of p.surfaces){s.e1=.8;s.e2=.8;}p.env.wind=17;normalizeProject(p);assert.equal(p.env.wind,null);assert.ok(p.surfaces.every(s=>s.e1===null&&s.e2===null));
});
test('HFO and crude identities and measured viscosity samples are preserved',()=>{
 const p=defaultProject();assert.equal(p.cargos.length,10);assert.deepEqual(cargo('hfo').reference.viscosity.map(r=>r.nu),[322.9,151.1,16.17]);assert.deepEqual(cargo('crude').reference.viscosity.map(r=>r.nu),[10,3]);assert.throws(()=>properties(cargo('hfo'),45),/rho|HFO örneği/);
});
test('Custom material needs source, phase and beta; incomplete heating is blocked',()=>{
 const c=newCargo();c.completeData=true;c.rows=[{T:0,rho:1000,cp:4,lambda:.6,nu:1,beta:.0003},{T:100,rho:960,cp:4.2,lambda:.68,nu:.3,beta:.0007}];assert.throws(()=>properties(c,40));Object.assign(c,{phaseKnown:true,phaseMin:0,source:'Test fixture'});assert.ok(properties(c,40).beta>0);
 const p=normalizeProject(defaultProject());p.heating.enabled=true;assert.throws(()=>heating(p,cargo('ppg')),/bütün yüzeyler/);
});
test('Complete six-face case and sensible-heating energy are finite without losing heat',()=>{
 const p=normalizeProject(defaultProject());
 for(const s of p.surfaces){s.adjacency='double';s.cavityContent='cargo';s.cargoDelta=0;}
 p.surfaces[0].adjacency='single';p.surfaces[0].boundary='sea';p.cargos=p.cargos.filter(c=>c.id==='ppg');p.heating.enabled=true;
 const r=calculate(p);assert.equal(r.partial,false);assert.equal(r.results[0].rows.length,6);assert.ok(r.worst.total>0);assert.ok(r.results[0].heating.energyKWh>8000);assert.ok(r.results[0].heating.energyKWh<8500);
 close(r.results[0].heating.totalAvg,r.results[0].heating.sensibleAvg+r.results[0].heating.lossAvg);
});

test('Lecture page 4 single-bottom example: U=8.8 and U=22',()=>{
 for(const [depth,expected]of [[.15,8.8],[.06,22]]){
  const m=[{enabled:true,height:depth,thickness:.008,spacing:.4},{enabled:true,height:depth,thickness:.008,spacing:1.6}];close(layered(depth,.12,48,m).h,expected);
 }
});
test('Lecture page 5 double-bottom example: U≈0.175, inner plate≈40 °C',()=>{
 const air=1.1*48/1.2/200,U=series(.12/.15,air);close(air,.22);assert.ok(Math.abs(U-.175)<.003);assert.ok(Math.abs(50-U/(.12/.15)*46-40)<.1);
});
test('Lecture page 16 oil alpha: 100 cSt50, T=50, wall=5, l=.85 gives 21.5',()=>{
 assert.ok(Math.abs(notesOilCheck(100,50,5,.85)-21.5)<.05);
});
test('Lecture page 12 automatic phase front reproduces the four tabulated thicknesses',()=>{
 const vals=[10,20,25,30].map(W=>phaseThickness(.15,.12,.24,50,W,30));for(let i=0;i<4;i++)close(vals[i],[.1,.075,.05,0][i]);
 assert.throws(()=>phaseThickness(.15,.12,.24,25,10,30));
});
test('Vertical ballast films have a balanced computed bulk temperature and no radiation',()=>{
 const p=normalizeProject(defaultProject()),s=p.surfaces[0];s.cavityContent='ballast';const r=cavity(p,s,35,10,48),M=r.bulk;
 assert.ok(M>10&&M<35);close(r.hot.alpha*(35-M),r.cold.alpha*(M-10),1e-4);close(r.rad,0);assert.ok(r.h>0);
});
test('Stable double-bottom water uses conduction; unstable horizontal water is not misclassified',()=>{
 const p=normalizeProject(defaultProject()),s=p.surfaces.find(s=>s.id==='bottom');s.cavityContent='ballast';const r=cavity(p,s,35,10,48);
 assert.equal(r.stable,true);close(r.h,r.bridge+r.air);assert.throws(()=>cavity(p,s,10,35,48),/yatay/);
});
test('Two deck cavities require independent radiation pairs and close their energy balances',()=>{
 const p=normalizeProject(defaultProject()),s=p.surfaces.find(s=>s.id==='deck'),c=cargo('ppg');s.adjacency='double';p.env.wind=8;
 s.e1=.8;s.e2=.8;assert.equal(solveFace(p,s,c).details.inside.radiationBasis.bound,true);
 c.emissivity=.96;c.emissivitySource='Analytical test fixture';const r=solveFace(p,s,c),q=r.kW*1000/r.A;
 assert.ok(r.kW>0);close(q,r.details.inside.h*(r.T-r.wall),1e-5);close(q,r.details.cavity.h*(r.wall-r.outerWall),1e-5);close(q,r.details.outside.h*(r.outerWall-r.E),1e-5);
});
test('Automatic phase layer reduces side flux and is not a manual wax switch',()=>{
 const p=normalizeProject(defaultProject()),s=p.surfaces[0],c=structuredClone(cargo('ppg'));s.adjacency='single';s.members.forEach(m=>m.enabled=false);
 const no=solveFace(p,s,c);c.phase={kind:'paraffin',onset:20,lambda:.24,source:'Analytical test fixture'};const yes=solveFace(p,s,c);
 assert.equal(yes.details.inside.phase.active,true);assert.ok(yes.details.inside.phase.thickness>0);assert.ok(yes.kW<no.kW);
 close(yes.details.inside.h,yes.details.inside.base*(35-20)/(35-5),1e-6);
});
test('Melas thermal properties retain DS and temperature bounds without inventing viscosity',()=>{
 const r=molassesThermal(40,77.7),rho=1100-.43*313.15+5.257*77.7;close(r.rho,rho);close(r.beta,.43/rho);assert.ok(r.lambda>.3&&r.lambda<.4);assert.equal(r.nu,undefined);assert.throws(()=>molassesThermal(40,90));
});
test('Measured petroleum curves are usable only inside their actual measured range',()=>{
 close(materialProperty(cargo('hfo'),50,'nu'),151.1,1e-8);assert.ok(materialProperty(cargo('hfo'),45,'nu')>151.1);assert.throws(()=>materialProperty(cargo('hfo'),5,'nu'));
 close(materialProperty(cargo('crude'),39.85,'nu'),10,1e-8);assert.throws(()=>materialProperty(cargo('crude'),20,'nu'));
});

test('Only members on the actual flow side determine characteristic length',()=>{
 const p=normalizeProject(defaultProject()),s=p.surfaces[0];close(characteristic(p,s),p.tank.H);close(characteristic(p,s,'adjacent'),.8);
 s.members[0].side='cargo';close(characteristic(p,s),.8);close(characteristic(p,s,'adjacent'),p.tank.H);
});
test('Lecture page 20 leaves metal fin heat paths parallel to the paraffin-covered fluid',()=>{
 const p=normalizeProject(defaultProject()),s=p.surfaces[0],c=structuredClone(cargo('ppg'));s.adjacency='single';s.members[0].side='cargo';s.members[1].enabled=false;c.phase={kind:'paraffin',onset:20,lambda:.24,source:'Analytical test fixture'};
 const r=solveFace(p,s,c),d=r.details.inside;assert.ok(d.fins.length);close(d.h,d.base*d.phase.correction+d.fins.reduce((a,f)=>a+f.h,0),1e-6);
});
test('Painted steel property is sourced and cannot silently become the liquid emissivity',()=>{
 const p=normalizeProject(defaultProject()),s=p.surfaces.find(s=>s.id==='deck'),c=cargo('ppg');p.env.wind=8;close(p.coating.emissivity,.90);assert.ok(PAINTED_STEEL.source.includes('A9.4.2-2'));
 const upper=solveFace(p,s,c);assert.equal(upper.details.inside.radiationBasis.bound,true);close(upper.details.inside.radiationBasis.epsilon,1);
 c.emissivity=.96;c.emissivitySource='Analytical test fixture';const r=solveFace(p,s,c);close(r.details.inside.rad,radiation(c.hold,r.wall,.96,.9),1e-5);
});
test('NOAA oleic reference is calculated only in the intersection of the measured curves',()=>{
 const c=cargo('fatty');assert.equal(c.materialId,'oleic');assert.equal(c.hold,28);const r=convection(c,28,25,1);assert.ok(r.alpha>0);assert.ok(r.nuCSt>20&&r.nuCSt<50);
 assert.throws(()=>properties(c,40),/cp/);assert.throws(()=>convection(c,28,15,1),/nu/);
});

test('Unknown liquid emissivity produces an explicitly tagged radiation bound, not fabricated material data',()=>{
 close(effectiveEmissivity(.9,.9),.8181818181818181);close(effectiveEmissivity(1,.9),.9);
 const c=cargo('ppg');assert.equal(cargoEmissivity(c).bound,true);assert.equal(c.emissivity,null);
 for(const e of [.1,.5,.95])assert.ok(radiation(50,10,e,.9)<=radiation(50,10,1,.9));
 const p=normalizeProject(defaultProject());p.env.wind=8;const upper=solveTank(p,c);assert.equal(upper.incomplete,false);assert.equal(upper.radiationBound,true);
 c.emissivity=.5;c.emissivitySource='Analytical comparison fixture';const actual=solveTank(p,c);assert.equal(actual.radiationBound,false);assert.ok(actual.total<=upper.total);
 c.emissivity=null;p.env.air=50;const mixed=solveTank(p,c);assert.equal(mixed.boundHasGains,true);
});

test('Sourced phase points are independent of liquid property table limits',()=>{
 close(phaseDefinition(cargo('glycerol')).onset,17.9);close(phaseDefinition(cargo('dea')).onset,28);close(phaseDefinition(cargo('ppg')).onset,-59);close(phaseDefinition(cargo('fatty')).onset,14);
 const c=cargo('glycerol');c.phase={kind:'unknown'};close(phaseDefinition(c).onset,17.9);
 c.customProperties=true;c.completeData=true;assert.equal(phaseDefinition(c).kind,'unknown');
 const old=cargo('tallow');old.customProperties=true;old.phase={kind:'paraffin',onset:null};assert.equal(phaseDefinition(old).status,'reference');
});
test('Intervals, titre and pour point cannot silently become WAT or onset',()=>{
 for(const id of ['tallow','palm','creosote','molasses','hfo','crude']){const ph=phaseDefinition(cargo(id));assert.equal(ph.kind,'unknown');assert.equal(ph.onset,undefined);assert.ok(ph.source&&ph.url&&ph.missing);}
 const c=cargo('glycerol');c.phase={kind:'solidification',onset:19,lambda:.2,source:'Analytical fixture'};close(phaseDefinition(c).onset,19);
});
