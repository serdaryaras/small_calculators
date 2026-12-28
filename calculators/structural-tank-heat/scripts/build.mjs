import {readFile,writeFile,mkdir} from 'node:fs/promises';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
const [shell,css,material,phaseData,uiState,resultStatus,numericSelect,engine,defaults,app]=await Promise.all(['src/shell.html','src/style.css','src/material-data.mjs','src/phase-data.mjs','src/ui-state.mjs','src/result-status.mjs','src/select-numeric-inputs.js','src/engine.mjs','src/defaults.mjs','src/app.mjs'].map(read));
const js=[material,phaseData,uiState,resultStatus,numericSelect,engine,defaults,app].map(s=>s.replace(/^import .*;\s*$/gm,'').replace(/^export /gm,'')).join('\n');
if(js.includes('</script'))throw Error('Unsafe inline closing script');
let html=shell.replace('/*STYLE*/',css).replace('/*APP*/',js);
for(const [name,mime] of [['arti-logo.png','image/png'],['archivo-latin.woff2','font/woff2'],['archivo-ext.woff2','font/woff2'],['spline-latin.woff2','font/woff2'],['spline-ext.woff2','font/woff2']]){const data=await readFile(new URL('../src/assets/'+name,import.meta.url));html=html.replaceAll('asset:'+name,'data:'+mime+';base64,'+data.toString('base64'));}
await mkdir(new URL('../dist',import.meta.url),{recursive:true});await writeFile(new URL('../dist/index.html',import.meta.url),html);
console.log('dist/index.html built ('+Buffer.byteLength(html)+' bytes)');
