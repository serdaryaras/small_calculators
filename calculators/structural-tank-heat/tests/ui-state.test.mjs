import test from 'node:test';
import assert from 'node:assert/strict';
import {displayNumber,parseNumber,synchronizeSurfaces} from '../src/ui-state.mjs';
import {defaultProject} from '../src/defaults.mjs';

test('Millimeter entry round-trips SI values and Turkish decimal commas',()=>{
 for(const value of [.01,.0125,.8,1.1,2.1])assert.equal(parseNumber(displayNumber(value,1000),1000),value);
 assert.equal(displayNumber(.0125,1000),'12.5');assert.equal(parseNumber('12,5',1000),.0125);
 assert.equal(parseNumber('-15'),-15);assert.equal(parseNumber(''),null);assert.equal(parseNumber('bad'),null);
});
test('Port settings mirror every structural and environment field without sharing objects',()=>{
 const p=defaultProject(),port=p.surfaces.find(s=>s.id==='port');
 port.gap=.75;port.adjacency='double';port.cavityContent='ballast';port.temperature=17;
 port.members[0].thickness=.012;port.members[0].orientation='vertical';port.members[1].enabled=false;
 synchronizeSurfaces(p);const star=p.surfaces.find(s=>s.id==='starboard');
 assert.deepEqual(star,{...port,id:'starboard'});star.members[0].thickness=.5;assert.equal(port.members[0].thickness,.012);
 port.gap=.9;synchronizeSurfaces(p);assert.equal(p.surfaces.find(s=>s.id==='starboard').gap,.9);
});
test('Double-bottom full-height steel follows the void height while cargo-side fins retain their geometry',()=>{
 const p=defaultProject(),bottom=p.surfaces.find(s=>s.id==='bottom');bottom.gap=1.1;
 bottom.members[0].height=1.2;bottom.members[1].side='cargo';bottom.members[1].height=.18;
 synchronizeSurfaces(p);assert.equal(bottom.members[0].height,1.1);assert.equal(bottom.members[1].height,.18);
 bottom.gap=1.35;synchronizeSurfaces(p);assert.equal(bottom.members[0].height,1.35);
});
test('Ballast cavity members and other surfaces are not resized by the full-height air model',()=>{
 const p=defaultProject(),bottom=p.surfaces.find(s=>s.id==='bottom'),deck=p.surfaces.find(s=>s.id==='deck');
 bottom.cavityContent='ballast';bottom.gap=1.1;bottom.members[0].height=.2;const deckBefore=structuredClone(deck);
 synchronizeSurfaces(p);assert.equal(bottom.members[0].height,.2);assert.deepEqual(deck,deckBefore);
});
test('Surface mirroring uses identities after project import rather than array positions',()=>{
 const p=defaultProject();p.surfaces.reverse();p.surfaces.find(s=>s.id==='port').boundary='air';synchronizeSurfaces(p);
 assert.equal(p.surfaces.find(s=>s.id==='starboard').boundary,'air');assert.equal(p.surfaces.length,6);
});
