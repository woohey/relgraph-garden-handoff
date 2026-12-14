const fs=require('fs'),exec=require('child_process').execFileSync;
if(process.env.GITHUB_ACTIONS){
 const dir=require('os').homedir()+'/.local/share/fonts';fs.mkdirSync(dir,{recursive:true});
 exec('curl',['-fsSL','--retry','3','https://raw.githubusercontent.com/notofonts/noto-cjk/main/Sans/OTF/SimplifiedChinese/NotoSansCJKsc-Regular.otf','-o',dir+'/NotoSansCJKsc-Regular.otf']);exec('fc-cache',['-f',dir]);
}
const path='preview/src/garden-model.ts';let m=fs.readFileSync(path,'utf8');
const R=(a,b)=>{if(!m.includes(a))throw Error(a);m=m.replace(a,()=>b)};
R('if(paths.some(r=>distanceToLine(p,r)<.41)',`const localX=(x+11.08)*.767+(z-12.45)*.642,localZ=-(x+11.08)*.642+(z-12.45)*.767;
   if(localX>-2.32&&localX<1.67&&localZ>1.39&&localZ<3.81)continue;
   if(paths.some(r=>distanceToLine(p,r)<.41)`);
R('[1.27,2.38],[.94,2.78],[.32,2.97],[-.55,3.29],[-1.38,3.22],[-2.21,2.85]',`[1.31,2.39],[1.19,2.66],[.94,2.91],[.68,3.23],[.45,3.62],[-.61,3.81],[-1.38,3.76],[-2.46,3.23],[-2.35,2.49]`);
R('WATER+.002,new THREE.MeshStandardMaterial({color:\'#3c6061\',roughness:.31})',`WATER+.009,new THREE.MeshStandardMaterial({color:'#355c60',roughness:.31})`);
R('inlet,.24,.128','inlet,.19,.131');R('i<47;i++','i<26;i++');R('.12+.43*r()','.084+.27*r()');R('.11+.23*r()','.1+.18*r()');R('new THREE.DodecahedronGeometry(1,0);\n function rock','new THREE.DodecahedronGeometry(1,1);\n function rock');
R('const grass:number[]=[];',`// Low ground cover, clustered at the path shoulders, never across the paving.
 const shrub=new THREE.IcosahedronGeometry(1,1);const palette=['#485d3c','#768345','#556d45','#889152','#657848'].map(matte);
 const leaves:number[]=[];const hues:number[]=[];
 function tuft(x:number,z:number,y:number,size:number){
  for(let k=0;k<8;k++){const a=r()*6.283,h=size*(.47+.54*r()),X=x+size*Math.cos(a)*r(),Z=z+size*Math.sin(a)*r();const crown=new THREE.Mesh(shrub,palette[Math.floor(r()*5)]);crown.position.set(X,y+h*.25,Z);crown.scale.set(h*.7,h*.52,h*.76);crown.rotation.y=a;crown.castShadow=crown.receiveShadow=true;q.add(crown);
  for(let j=0;j<42;j++){const t=r()*6.28,b=r()*.98,dx=Math.cos(t),dz=Math.sin(t),v=h*.63*b,Y=y+h*(.25+.49*Math.sqrt(1-b*b)),L=.028+.077*r(),u=X+dx*v,w=Z+dz*v,co=new THREE.Color(['#788a45','#536d3e','#a2a659','#617346'][j%4]);leaves.push(u,Y,w,u+L*.5*dx-.016*dz,Y+.032,w+L*.5*dz+.016*dx,u+L*dx,Y+.008,w+L*dz);for(let l=0;l<3;l++)hues.push(co.r,co.g,co.b)}
  }
 }
 for(const [x,z,y,h] of [[-2.4,-1.1,.09,.4],[-2.51,-1.44,.1,.25],[-2.34,.35,.08,.38],[-2.18,1.32,.1,.31],[-1.91,1.77,.18,.19],[-1.62,1.78,.19,.13],[-.79,1.71,.19,.12],[.78,1.71,.17,.13],[1.44,1.52,.09,.3],[1.84,1.31,.08,.39],[1.96,1.73,.08,.22],[1.02,2.87,.08,.31],[1.24,2.55,.08,.2],[2.43,.16,.08,.3],[2.78,-.73,.26,.26],[2.13,-2.36,.35,.26],[2.22,-2.76,.32,.24],[2.3,-3.14,.22,.21],[1.5,-2.64,.09,.2],[.53,-2.26,.08,.19],[-.33,-2.06,.08,.32],[-.71,-2.39,.08,.18],[-1.37,-2.14,.08,.27],[-1.43,.71,.21,.14],[-1.02,.51,.23,.16],[1.32,.5,.2,.121]])tuft(x,z,y,h);
 const scatter=new THREE.BufferGeometry();scatter.setAttribute('position',new THREE.Float32BufferAttribute(leaves,3));scatter.setAttribute('color',new THREE.Float32BufferAttribute(hues,3));scatter.computeVertexNormals();const herbs=new THREE.Mesh(scatter,new THREE.MeshStandardMaterial({side:THREE.DoubleSide,vertexColors:true}));herbs.receiveShadow=true;q.add(herbs);
 // Broken, low-contrast reflections of the wall and dark foliage on the inlet.
 const reflections:number[]=[];for(let j=0;j<380;j++){const x=r()*3.06-1.86,z=lip(x)+.08+r()**2*.51,d=.024+r()*.125;reflections.push(x,.135,z,x+d,.135,z+.009,x+.036,.135,z+.014+r()*.017)}
 const ref=new THREE.BufferGeometry();ref.setAttribute('position',new THREE.Float32BufferAttribute(reflections,3));q.add(new THREE.Mesh(ref,new THREE.MeshBasicMaterial({color:'#162e2a',opacity:.23,transparent:true,side:THREE.DoubleSide,depthWrite:false})));
 const grass:number[]=[];`);
R('const gardenMaterial = matte(MATERIALS.garden);',`const gardenMaterial = matte('#8d956c');
  gardenMaterial.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec2 field;\\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\\nfield=position.xz;');
   shader.fragmentShader='varying vec2 field;\\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\\nfloat grain=fract(718.3*sin(dot(floor(field*78.),vec2(37.2,16.9))));float patchy=sin(field.x*3.8+sin(field.y*7.))+cos(field.y*4.6+sin(field.x*3.));diffuseColor.rgb*=.88+.18*grain+.065*patchy+.06*sin(field.y*21.+field.x*13.);');};`);
// R('const spill', 'const spill');
fs.writeFileSync(path,m);
