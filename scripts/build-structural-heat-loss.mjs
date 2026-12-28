import {execFileSync} from 'node:child_process';
import {copyFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const calculator=new URL('../calculators/structural-tank-heat/',import.meta.url);
execFileSync(process.execPath,['scripts/build.mjs'],{cwd:fileURLToPath(calculator),stdio:'inherit'});
await mkdir(new URL('../public/',import.meta.url),{recursive:true});
await copyFile(new URL('dist/index.html',calculator),new URL('../public/structural-tank-heat.html',import.meta.url));
console.log('Structural Tank Heat Loss v0.6.1 prepared for /structural-heat-loss');
