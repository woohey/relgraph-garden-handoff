const fs=require('fs');
const file=n=>'preview/src/garden-'+n+'.ts';
let m=fs.readFileSync(file('model'),'utf8'),s=fs.readFileSync(file('scene'),'utf8');
if(!m.includes('function bambooCourt('))throw Error('Requires Astra 1');
if(m.includes('function dayBank('))process.exit(0);
function replace(t,a,b){if(!t.includes(a))throw Error(a);return t.replace(a,()=>b)}
const M=(a,b)=>m=replace(m,a,b),S=(a,b)=>s=replace(s,a,b);
M('const outline:ScenePoint[]=',`dayBank(court,g,c,f);
 const outline:ScenePoint[]=`);
m+=`
// Local X follows the long side of the surveyed quadrilateral. South is +Z.
function dayBank(q:THREE.Group,g:THREE.BoxGeometry,c:ReturnType<typeof createBuildingMaterials>,f:ReturnType<typeof footprintFrame>){
 let seed=101;const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const stone=['#9a968c','#797974','#b2a897','#827e76','#aaa698'].map(matte);
 const turf=matte('#808451'),shale=new THREE.DodecahedronGeometry(1,0);
 function rock(x:number,y:number,z:number,w:number,h:number,d:number){const p=new THREE.Mesh(shale,stone[Math.floor(r()*stone.length)]);p.scale.set(w,h,d);p.position.set(x,y,z);p.rotation.set(.4*r(),r()*3,.55*r()-.23);p.castShadow=p.receiveShadow=true;q.add(p)}
 // A continuous irregular shelf joins the foot of the plaster wall to the pool.
 function grid(nx:number,nz:number,fn:(u:number,v:number)=>number[],mat:THREE.Material){const p:number[]=[],ix:number[]=[],col:number[]=[];for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
 const pt=fn(i/nx,j/nz);p.push(...pt);const k=p.length/3-1,l=.68+.24*r()+.15*Math.sin(pt[0]*7+pt[2]*4);col.push(l,l,l*.96);if(i&&j)ix.push(k-nx-2,k-1,k,k-nx-2,k,k-nx-1)}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geo.setIndex(ix);geo.computeVertexNormals();mat.side=THREE.DoubleSide;mat.vertexColors=true;const a=new THREE.Mesh(geo,mat);a.receiveShadow=a.castShadow=true;q.add(a)}
 const lip=(x:number)=>2.05+.12*Math.sin(6*x)+.07*Math.cos(11*x)+.1*Math.sin(2*x);
 grid(68,12,(u,v)=>{const x=-2.09+3.49*u;return [x,.183+.092*Math.sin(v*3.14)*(.7+.24*Math.cos(x*6)+r()*.37)-.14*v**4,1.49+(lip(x)-1.49)*v]},turf);
 const inlet:ScenePoint[]=[];for(let i=0;i<=48;i++){const x=-2.07+3.45*i/48;inlet.push([x,lip(x)-.055]);rock(x,.112,lip(x),.054+r()*.152,.056+r()*.131,.079+r()*.146)}
 polygonMesh(q,[...inlet,[1.27,2.38],[.94,2.78],[.32,2.97],[-.55,3.29],[-1.38,3.22],[-2.21,2.85]],WATER+.002,new THREE.MeshStandardMaterial({color:'#3c6061',roughness:.31}));
 addRibbon(q,inlet,.24,.128,matte('#608078'));
 for(let i=0;i<35;i++){const x=r()*2.8-1.89,z=lip(x)+.15+r()*.48;const l=.036+.21*r();addRibbon(q,[[x,z],[x+l*.51,z+.008],[x+l,z-.006]],.004+r()*.009,.134,new THREE.MeshBasicMaterial({color:i%3?'#c5d6bd':'#213c3f',transparent:true,opacity:.12+.18*r()}))}
 for(let i=0;i<28;i++){const x=r()*3.22-2.02;rock(x,.167,1.64+.14*r(),.036+r()*.11,.046+r()*.08,.073)}
 // Tie the outer threshold to the existing southwest walk at (420,853).
 const [a,b]=toScenePoint([420,853]),dx=a-f.center[0],dz=b-f.center[1],cs=Math.cos(f.angle),sn=Math.sin(f.angle);
 const route=new THREE.CatmullRomCurve3([new THREE.Vector3(1.24,0,-1.76),new THREE.Vector3(1.24,0,-2.18),new THREE.Vector3(1.07,0,-2.64),new THREE.Vector3(.32,0,-3.32),new THREE.Vector3(dx*cs-dz*sn,0,dx*sn+dz*cs)]);
 const pts=route.getSpacedPoints(27);addRibbon(q,pts.map(p=>[p.x,p.z] as ScenePoint),.414,.177,stone[1]);
 for(let i=1;i<pts.length;i++){const A=pts[i-1],B=pts[i];const slab=box(q,g,i%3?c.stone:stone[2],.378,.041,A.distanceTo(B)-.004,(A.x+B.x)/2,.161+.003*r(),(A.z+B.z)/2);slab.rotation.y=Math.atan2(B.x-A.x,B.z-A.z)}
 for(let i=0;i<4;i++)box(q,g,stone[i%2?2:4],.572-i*.027,.059+.024*i,.099,1.24,.155+i*.012,-2.063+i*.095);
 grid(39,42,(u,v)=>{const x=1.53+2.9*u,z=-4.23+3.98*v;return [x,.066+Math.sin(Math.PI*u)**1.4*Math.sin(Math.PI*v)**1.3*(.61+.16*Math.sin(4*x+z)+.044*r()),z]},matte('#898d63'));
 for(let i=0;i<47;i++){const u=.22+.61*r(),v=.18+.61*r(),x=1.53+2.9*u,z=-4.23+3.98*v;rock(x,.06+Math.sin(Math.PI*u)**1.4*Math.sin(Math.PI*v)**1.3*(.59+.16*Math.sin(4*x+z)),z,.11+.23*r(),.12+.43*r(),.11+.22*r())}
 const grass:number[]=[];for(let i=0;i<350;i++){const x=-2+3.25*r(),z=1.68+(lip(x)-1.73)*r();for(let j=0;j<5;j++){const X=x+.048*r();grass.push(X,.182,z,X+.021,.182,z+.01,X+.13*r()-.065,.235+.145*r(),z+.094*r()-.05)}}
 const blades=new THREE.BufferGeometry();blades.setAttribute('position',new THREE.Float32BufferAttribute(grass,3));blades.computeVertexNormals();const moss=new THREE.Mesh(blades,new THREE.MeshStandardMaterial({color:'#81884d',side:THREE.DoubleSide}));moss.receiveShadow=true;q.add(moss);
}
`;
M('block(c.stone,w+.07',`const rubbed=matte('#a59b89');
 block(rubbed,w+.109,.036,d+.126,0,.011,0);
 for(const side of [-1,1]){
  block(c.timber,w*1.09,.035,.032,0,h-.049,side*d*.52);
  block(c.beam,w*1.17,.025,.036,0,h-.009,side*d*.594);
  for(let j=-8;j<=8;j++)block(c.beam,.021,.023,d*.22,j*w*.064,h-.027,side*d*.534);
  for(const j of [-.44,.44]){block(c.stone,.076,.069,.076,j*w,.101,side*d*.45);block(c.timber,.132,.045,.104,j*w,h-.083,side*d*.45);block(c.beam,.086,.045,.086,j*w,h-.122,side*d*.45)}
 }
 if(!gate)for(let j=0;j<3;j++)block(j===1?rubbed:c.stone,w*.323,.028*(3-j),.082,0,.014*(3-j),d/2+.086+j*.078);
 else {for(const side of [-1,1]){block(c.timber,.046,h-.08,d*.89,side*w*.44,h*.5+.04,0);block(c.beam,.055,h*.79,d*.64,side*w*.389,h*.49,0);for(let k=0;k<4;k++)block(c.timber,.018,.017,d*.68,side*w*.35,.156+k*.069,0)}block(c.timber,.33,.084,.021,0,h-.083,-d*.5)}
 block(c.stone,w+.07`);
M('const blades:number[]=[],colors', 'const blades:number[]=[],colors');M('j<11;j++','j<6+Math.floor(7*Math.abs(Math.sin(4*cx+cz)));j++');M('b(cane,.012,h,.012','b(cane,.008,h,.008');M('[.17,-1.73,1.44]','[-.04,-1.76,1.16]');M('[2.11,-.91,1.31]','[2.13,-.73,1.11]');M('rand()*.215','rand()*.169');M('>3.12','>4.95');
M('const profiles = [',`const profiles = [`);
M('const ridge = new THREE.Mesh',`const caps:number[]=[];
  for(const sign of [-1,1])for(const layer of [0,1])for(let i=0;i<48;i++){
   const pt=(j:number,y:number)=>{const u=j/24-1;return [u*profiles[0].width,profiles[0].corner*Math.abs(u)-layer*.021+y,sign*(profiles[0].depth+.012-layer*.01)]};
   caps.push(...pt(i,0),...pt(i,-.016),...pt(i+1,-.016),...pt(i,0),...pt(i+1,-.016),...pt(i+1,0))}
  const lip=new THREE.BufferGeometry();lip.setAttribute('position',new THREE.Float32BufferAttribute(caps,3));lip.computeVertexNormals();const fascia=new THREE.Mesh(lip,new THREE.MeshStandardMaterial({color:'#383b40',side:THREE.DoubleSide}));fascia.position.y=eaveHeight;fascia.castShadow=fascia.receiveShadow=true;parent.add(fascia);
  const ridge = new THREE.Mesh`);
M('function matte(color: string) {',`function matte(color: string) {`);
M('return new THREE.MeshStandardMaterial({ color, roughness: 0.9 });',`const mat=new THREE.MeshStandardMaterial({color,roughness:.89});
  if([MATERIALS.stone,MATERIALS.timber,MATERIALS.beam,'#e7dcc5','#a59b89',MATERIALS.court,MATERIALS.lane].includes(color)){
    mat.onBeforeCompile=shader=>{shader.vertexShader='varying vec3 patina;\\n'+shader.vertexShader.replace('#include <project_vertex>',\
    '#include <project_vertex>\\nvec4 pat=vec4(transformed,1.);\\n#ifdef USE_INSTANCING\\npat=instanceMatrix*pat;\\n#endif\\npatina=(modelMatrix*pat).xyz;');
    shader.fragmentShader='varying vec3 patina;\\n'+shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\\nfloat grit=fract(sin(dot(floor(patina*136.),vec3(17.7,83.1,7.2)))*1276.4);diffuseColor.rgb*=.924+.082*grit+.037*sin(patina.x*12.+sin(patina.y*33.)+patina.z*8.)-.095*(1.-smoothstep(.1,.34,patina.y));');};
  }return mat;`);
M('addWaterLines(scene, waters);',`addWaterLines(scene, waters);
  lakeMaterials.surface.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 lakeXY;\\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\\nlakeXY=position.xz;');
    shader.fragmentShader='varying vec2 lakeXY;\\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\\nfloat swell=sin(74.*lakeXY.y+2.7*sin(lakeXY.x*4.)+sin(lakeXY.x*14.));float ripple=sin(113.*lakeXY.y+lakeXY.x*8.);diffuseColor.rgb*=.95+.085*sin(lakeXY.x*1.7+sin(lakeXY.y*2.2))+.044*swell;diffuseColor.rgb+=vec3(.039,.05,.047)*pow(max(.0,.55*swell+.45*ripple),6.);');};
  const shelf=new THREE.MeshStandardMaterial({color:'#85a395',transparent:true,opacity:.34,depthWrite:false,side:THREE.DoubleSide});
  for(const w of waters)for(const ring of [w.points,...w.holes])addRibbon(scene,[...ring,ring[0]],.29,.125,shelf);`);
M('const tree = new THREE.Object3D();',`const tree = new THREE.Object3D();
  const sprays=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),matte('#ffffff'),treePositions.length*5);
  sprays.castShadow=sprays.receiveShadow=true;parent.add(sprays);`);
M('const trunk = size * (bamboo ? 1.39 : 0.84);',`const trunk=size*(bamboo?1.39:.84+.22*Math.sin(23*i));
    for(let k=0;k<5;k++){const a=i*17+k*2.4,rad=size*(.29+.17*Math.sin(a*2)),w=size*(.24+.09*Math.sin(a*3));tree.scale.set(w*1.26,w*(.82+.36*Math.sin(i)),w);tree.rotation.set(.32,a,.15);tree.position.set(x+rad*Math.cos(a),height+trunk+size*(.22+.082*k),z+rad*Math.sin(a));tree.updateMatrix();sprays.setMatrixAt(i*5+k,tree.matrix);sprays.setColorAt(i*5+k,new THREE.Color(greens[(i+k)%greens.length]).multiplyScalar(.71+.07*k))}`);
M('0.29 : 0.63','0.29 : 0.47');M('0.68 : 0.60','0.68 : 0.46');M('4.8, 3.1, 1.22','5.04, 3.42, 1.47');M('3.4, 2.6, 0.87','3.68, 2.44, 1.04');M('const scale = footprint.id === "daguan-hall" ? 1.25 : 0.83;',`if(footprint.id==='daguan-hall'){
        const loft=addPavilion(scene,unitBox,building,{center:frame.center,width:1.96,depth:1.61,elevation:1.63},1.23);loft.userData.placeId='daguan-tower';}
      const scale = footprint.id === 'daguan-hall' ? 1.25 : (footprint.id==='daoxiang-village'?.63:.84);`);
S('const resolution = window.devicePixelRatio > 1.5 ? 1024 : 2048;',`const resolution=Math.min(renderer.capabilities.maxTextureSize,4096);`);
S('shadow.normalBias = 0.024;',`shadow.normalBias=.012;shadow.bias=-.000045;shadow.radius=2;`);
S('const delta=camera.position.clone()',`const entrance=location.hash==='#entrance';
    const delta=camera.position.clone()`);
S('delta.set(-Math.sin(a),.95,Math.cos(a)).normalize().multiplyScalar(166)',`delta.set(-Math.sin(a),.95,Math.cos(a)).normalize().multiplyScalar(166);
      if(entrance){next.x+=.48*Math.cos(a)+.91*Math.sin(a);next.z+=.48*Math.sin(a)-.91*Math.cos(a);delta.set(-.43,.61,-1).applyAxisAngle(new THREE.Vector3(0,1,0),-a).normalize().multiplyScalar(166)}`);
S('close?5.6:14','close?(entrance?5.1:5.6):14');
fs.writeFileSync(file('model'),m);fs.writeFileSync(file('scene'),s);
fs.appendFileSync('README.md',`\n## 第二轮 · 日光与动线\n本分支 preview 已编译，直接启动即可。第一轮构建使用的基准为 25e6e80。保留院界、锚点、坐标变换和原交互。新增园路支线接至 (420,853)，墙外缓坡、窄岸和局部浅水为渲染层补景，不回写底图。增加檐板、椽头、柱础、踏步、石木材质、冠层及大观楼重檐。新增资源均为程序化生成。水光为近似表现，非实时平面反射。入口视图：打开 http://127.0.0.1:4173/#entrance 后选潇湘馆。\n`);
