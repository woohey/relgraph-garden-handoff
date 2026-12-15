const fs=require('fs');
const file=n=>'preview/src/garden-'+n+'.ts';
let m=fs.readFileSync(file('model'),'utf8'),s=fs.readFileSync(file('scene'),'utf8');
if(m.includes('function riverSilk'))process.exit(0);
function cut(a,b,text){let i=m.indexOf(a),j=m.indexOf(b,i+1);if(i<0||j<0)throw Error(a+' / '+b);m=m.slice(0,i)+text+m.slice(j)}
cut('function rock(', 'function grid(', `const vertices:number[]=[],pigment:number[]=[];
 // Fractured stone: tapering strata share a pitched bedding plane, with an inset joint.
 function rock(x:number,y:number,z:number,w:number,h:number,d:number){
 const N=7,angle=r()*2.5,lean=(r()-.5)*.45,shade=new THREE.Color(['#77756e','#888477','#a09a8d','#726e64','#918d85'][Math.floor(r()*5)]);
 const radii=Array.from({length:N},()=>.72+.42*r());
 const rings=[[-1,.83],[-.18,1],[.12,.97],[.17,.86],[.23,1],[.72,.88],[.94,.62]].map(([v,size])=>radii.map((rad,i)=>{
 const a=angle+i*6.283185/N,xx=Math.cos(a)*rad*size,zz=Math.sin(a)*rad*size;
 return [x+w*(xx+lean*v),y+h*(v+.21*xx-.12*zz+.036*r()),z+d*zz]}));
 function face(A:number[],B:number[],C:number[],light:number){const k=light*(.88+.17*r());for(const p of [A,B,C]){vertices.push(...p);const wet=THREE.MathUtils.smoothstep(p[1],.12,.196),l=k*(.39+.61*wet);pigment.push(shade.r*l,shade.g*l*(1.06-.06*wet),shade.b*l*(1.12-.12*wet))}}
 for(let i=0;i<N;i++){const j=(i+1)%N;for(let t=1;t<rings.length;t++){const a=rings[t-1],b=rings[t],l=[0,.68,.84,.39,.65,.94,1.06][t];face(a[i],b[i],a[j],l);face(a[j],b[i],b[j],l)}face(rings[6][i],[x+w*lean,y+h,z],rings[6][j],1.11)}
 }
 function strata(){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(pigment,3));geo.computeVertexNormals();const stoneMesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.91,side:THREE.DoubleSide}));stoneMesh.castShadow=stoneMesh.receiveShadow=true;q.add(stoneMesh)}
 `);
cut('const inlet:', 'polygonMesh(',`const inlet:ScenePoint[]=[];
 for(let i=0;i<=64;i++){const x=-2.07+3.45*i/64;inlet.push([x,lip(x)-.084])}
 for(let x=-2.04;x<1.4;){const w=.062+.23*r()**1.6,h=.045+w*(.33+.4*r()),z=lip(x)-.051;rock(x,.129,z,w,h,.1+w*.54);for(let j=0;j<5;j++)rock(x+(r()-.5)*w*2,.125,z+.09+.105*r(),.022+.067*r(),.016+.044*r(),.031+.054*r());x+=w*(.9+1.09*r())}
 for(const [x,z,size] of [[-1.84,1.88,.28],[-.62,1.76,.21],[.84,1.84,.23],[1.29,1.66,.19]])rock(x,.135,z,size,.68*size,size*.55);
 grid(84,6,(u,v)=>{const x=-2.08+3.49*u;return [x,.205-.113*v+.01*r(),lip(x)-.24+.385*v]},matte('#776748'));
 `);
cut('const reflections:', 'const grass:',`strata();\n  `);
// One world-space field for the inset pool, the canal and the distant lakes.
cut('addWaterLines(scene, waters);','const shelf =',`riverSilk(lakeMaterials.surface);\n  `);
m=m.replace(/WATER\s*\+\s*0\.009,\s*new THREE.MeshStandardMaterial\(\{[^}]*\}\)/,'WATER + .003,riverSilk(new THREE.MeshStandardMaterial())');
cut('addRibbon(q, inlet,','for (let i = 0; i < 28;',`addRibbon(q,inlet,.104,.127,new THREE.MeshStandardMaterial({color:'#769082',transparent:true,opacity:.36,depthWrite:false}));\n `);
m+=`\nfunction riverSilk(mat:THREE.MeshStandardMaterial){
 mat.color.set('#375860');mat.roughness=.36;mat.metalness=.04;
 mat.onBeforeCompile=shader=>{
 shader.vertexShader='varying vec2 reach;\\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\\nreach=(modelMatrix*vec4(position,1.)).xz;');
 shader.fragmentShader='varying vec2 reach;\\n'+shader.fragmentShader.replace('#include <color_fragment>',\x60#include <color_fragment>
 vec2 uvR=reach; float bend=sin(uvR.x*3.6+uvR.y*.6)+.61*sin(uvR.x*8.5-uvR.y*2.1);
 float aR=sin(uvR.y*59.+uvR.x*9.+bend*2.1);float bR=sin(uvR.y*83.-uvR.x*2.+bend*3.);
 float att=1.-smoothstep(.017,.084,fwidth(uvR.y));float glint=pow(max(.0,aR*.48+bR*.52),5.);
 vec2 rel=uvR-vec2(-11.08,12.45);float across=dot(rel,vec2(.767,.642));float depth=dot(rel,vec2(-.642,.767));
 float shelfR=(1.-smoothstep(1.66,2.24,abs(across)))*(1.-smoothstep(.04,.74,abs(depth-2.04+.064*bend+.035*aR)));
 float veil=.5+.5*sin(11.*across+2.*bend+.45*bR);
 diffuseColor.rgb*=.94+.046*bend+.045*aR*att; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.109,.18,.134),shelfR*.6);diffuseColor.rgb*=1.-shelfR*(.18+.32*veil);diffuseColor.rgb+=vec3(.033,.042,.046)*glint*att;\x60);
 };return mat;
}\n`;
cut('const blades: number[] = [],','function dayBank(',`const foliage:number[]=[],tints:number[]=[];
 const cane=matte('#67763c'),node=matte('#929453');
 const origin=new THREE.Vector3(),axis=new THREE.Vector3(0,1,0);
 function stick(a:THREE.Vector3,b:THREE.Vector3,width:number,color:THREE.Material){const v=b.clone().sub(a),p=a.clone().lerp(b,.5);const obj=box(court,g,color,width,v.length,width,p.x,p.y,p.z);obj.quaternion.setFromUnitVectors(axis,v.normalize())}
 for(const [cx,cz,H,count] of [[-2.14,-.57,1.33,12],[-2.18,.16,1.66,13],[-2.08,1.09,1.16,8],[-1.83,1.66,.82,4],[-.51,-1.82,1.21,8],[-.08,-1.78,1.48,7],[2.16,-.74,1.21,6],[2.17,.08,1.52,12],[1.95,.78,1.14,9],[1.42,1.44,.92,6],[.94,1.79,.67,4],[-1.33,.21,.82,4]]){
 for(let j=0;j<count;j++){
 const x=cx+(rand()-.5)*.38,z=cz+(rand()-.5)*.45,h=H*(.58+.56*rand()),lx=(rand()-.5)*.38,lz=(rand()-.5)*.27;
 const pt=(t:number)=>new THREE.Vector3(x+lx*t,.079+h*t,z+lz*t);
 stick(pt(0),pt(1),.0078,cane);
 for(let k=1;k<=9;k++){const t=k/10;stick(pt(t),pt(t+.006),.011,node);if(k<4||rand()<.16)continue;
 const a=j*1.34+k*2.41+rand(),len=(.19+rand()*.2)*(1.48-t),start=pt(t),end=start.clone().add(new THREE.Vector3(Math.cos(a)*len,len*.48,Math.sin(a)*len));stick(start,end,.0038,cane);
 for(let n=0;n<13;n++){const p=start.clone().lerp(end,.18+.82*rand()),angle=a+(rand()-.5)*2.6,L=.105+rand()*.14,dx=L*Math.cos(angle),dz=L*Math.sin(angle),w=.006+rand()*.007,dy=L*(rand()-.82),X=p.x,Y=p.y,Z=p.z;
 const A=[X,Y,Z],B=[X+.42*dx-w*Math.sin(angle),Y+.043+.4*dy,Z+.42*dz+w*Math.cos(angle)],C=[X+dx,Y+dy,Z+dz],D=[X+.42*dx+w*Math.sin(angle),Y+.036+.4*dy,Z+.42*dz-w*Math.cos(angle)];foliage.push(...A,...B,...C,...A,...C,...D);const color=new THREE.Color(['#788942','#566c36','#7b9145','#93a557','#a0ae5b'][Math.floor(rand()*5)]).multiplyScalar(.62+t*.49);for(let l=0;l<6;l++)tints.push(color.r,color.g,color.b)}
 }} }
 const leaf=new THREE.BufferGeometry();leaf.setAttribute('position',new THREE.Float32BufferAttribute(foliage,3));leaf.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));leaf.computeVertexNormals();const leaves=new THREE.Mesh(leaf,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.97}));leaves.castShadow=leaves.receiveShadow=true;court.add(leaves);
}
\n`);
const i=m.indexOf('addRoof(q, w, d, h');if(i<0)throw Error('house roof');m=m.slice(0,i)+`const slate=matte('#6e7370'),rail=matte('#542d23');
 for(const side of [-1,1]){
  block(rail,w*1.17,.024,.032,0,h-.036,side*d*.577);
  for(let j=-10;j<=10;j++)block(c.stone,.015,.014,.019,j*w*.054,h-.022,side*d*.61);
  for(const col of [-.44,.44]){block(slate,.094,.016,.094,col*w,.088,side*d*.45);block(c.stone,.068,.018,.068,col*w,.14,side*d*.45)}
  if(!gate)for(const bay of [-.31,0,.31])for(const v of [.43,.74])block(rail,w*.248,.013,.012,w*bay,h*v,side*d*.45);
 }
 if(gate)for(let i=0;i<4;i++)block(slate,.58-i*.026,.012,.084,0,-.005+i*.024,-.579+i*.095);
 `+m.slice(i);
m=m.replace('0.47) * (layer','0.39) * (layer').replace('0.46) * (layer','0.38) * (layer').replace('0.082 * k','0.116 * k').replace('0.29 + 0.17','0.36 + 0.21').replace('1.47],','1.58],').replace('1.04],','0.91],').replaceAll('1.7, 0.71','1.7, 0.83').replaceAll('1.7, 0.73','1.7, 0.61');
m=m.replace('const rocky = item.name.includes',`if(item.id==='south-grotto')return addHill(scene,item.points.map(toScenePoint),grass,true);\n    const rocky = item.name.includes`);
m=m.replace('const canopy = new THREE.InstancedMesh(',`const canopy = new THREE.InstancedMesh(`);
m=m.replace('parent.add(bark, canopy);',`for(const mesh of [canopy,sprays]){const pos=mesh.geometry.getAttribute('position');for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),k=.92+.12*Math.sin(13*x+8*z)+.1*Math.sin(17*y+7*x);pos.setXYZ(i,x*k,y*k*.91,z*k)}mesh.geometry.computeVertexNormals()}
 parent.add(bark,canopy);`);
s=s.replace('if (entrance) {',`if(location.hash==='#bank'){
 next.x-=1.34*Math.sin(a);next.z+=1.34*Math.cos(a);next.y=.46;
 delta.set(-.29,.345,1).applyAxisAngle(new THREE.Vector3(0,1,0),-a).normalize().multiplyScalar(166);
 }else if (entrance) {`).replace('close ? 7.9','close ? (location.hash==="#bank"?5.8:7.9)').replace('entrance ? 5.1 : 5.6','location.hash==="#bank"?3.64:entrance ? 5.1 : 5.6').replace('renderer.capabilities.maxTextureSize, 4096','renderer.capabilities.maxTextureSize, window.innerWidth<700?2048:4096');
if(!m.includes('riverSilk(new THREE')||!s.includes('#bank'))throw Error('Missing V3 bindings');
fs.writeFileSync(file('model'),m);fs.writeFileSync(file('scene'),s);
