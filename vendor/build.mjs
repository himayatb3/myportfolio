// Builds vendor/three.min.js. In an empty folder: npm i three@0.187.0 postprocessing@6.39.6 n8ao@2.1.2 esbuild
// then, from that folder: node <this repository>/vendor/build.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const here = import.meta.dirname, deps = process.cwd(), esbuild = createRequire(deps + '/')('esbuild');
// n8ao can divide by zero on edges seen exactly side on. One such pixel would black out the frame once it is blurred.
const guard = { name: 'guard', setup(b) { b.onLoad({ filter: /n8ao[\\/]dist[\\/]N8AO\.js$/ }, a => {
  let s = fs.readFileSync(a.path, 'utf8');
  s = s.replaceAll(/(gl_FragColor = vec4\((?:occ|occlusion), 0\.5 \+ 0\.5 \* normal\);)/g, '$1 if(!(gl_FragColor.r>=0.&&gl_FragColor.r<=1.)) gl_FragColor.r=1.; if(!(dot(gl_FragColor.gba,vec3(1.))<9.)) gl_FragColor.gba=vec3(.5,1.,.5);')
    .replace('gl_FragColor = sRGBTransferOETF(gl_FragColor);', 'gl_FragColor = sRGBTransferOETF(gl_FragColor);').replaceAll('1.0 - finalAo)', '1.0 - (finalAo >= 0.0 && finalAo <= 1.0 ? finalAo : 1.0))');
  return { contents: s, loader: 'js' };
}); } };
await esbuild.build({ entryPoints: [path.join(here, 'three-entry.js')], bundle: true, minify: true, format: 'iife', globalName: 'THREE', outfile: path.join(here, 'three.min.js'), nodePaths: [path.join(deps, 'node_modules')], plugins: [guard], logLevel: 'info' });
