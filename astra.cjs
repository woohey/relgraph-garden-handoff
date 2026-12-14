const fs=require('node:fs'), path=n=>'preview/src/garden-'+n+'.ts',read=n=>fs.readFileSync(path(n),'utf8');
let m=read('model'),s=read('scene');
if(m.includes('function bambooCourt('))process.exit(0);
function edit(t,a,b){if(!t.includes(a))throw Error('Baseline mismatch: '+a);return t.replace(a,()=>b)}
const M=(a,b)=>m=edit(m,a,b),S=(a,b)=>s=edit(s,a,b);
M('if (footprint.id === "daguan-hall-compound")',`if (footprint.id === "xiaoxiang-yard") { bambooCourt(scene,unitBox,building,frame); continue; }
    if (footprint.id === "daguan-hall-compound")`);
m+=`
function bambooCourt(root:THREE.Group,g:THREE.BoxGeometry,c:ReturnType<typeof createBuildingMaterials>,f:ReturnType<typeof footprintFrame>){
 const court=new THREE.Group();root.add(court);court.name='有凤来仪';court.userData.placeId='xiaoxiang';court.position.set(f.center[0],0,f.center[1]);court.rotation.y=f.angle;
 const b=(m:THREE.Material,w:number,h:number,d:number,x:number,y:number,z:number)=>box(court,g,m,w,h,d,x,y,z);
 const ink=matte('#394047'),paper=matte('#e7dcc5'),rock=matte('#86867b'),pond=matte('#2a4748'),sill=matte('#a19582');
 const outline:ScenePoint[]=[[-1.96,-1.55],[1.96,-1.55],[1.96,.55],[1.26,1.55],[-1.96,1.55]];
 polygonMesh(court,outline,.19,c.court);
 function wall(a:ScenePoint,d:ScenePoint){const len=Math.hypot(d[0]-a[0],d[1]-a[1]),ang=-Math.atan2(d[1]-a[1],d[0]-a[0]);for(const [m,h,y,t] of [[sill,.16,.16,.118],[paper,.34,.405,.095],[ink,.028,.587,.15],[c.roof,.031,.615,.105]] as const)b(m,len+.025,h,t,(a[0]+d[0])/2,y,(a[1]+d[1])/2).rotation.y=ang}
 for(let i=1;i<5;i++)wall(outline[i],outline[(i+1)%5]);wall(outline[0],[.92,-1.55]);wall([1.56,-1.55],outline[1]);
 addRibbon(court,[[1.24,-1.94],[1.24,-.96],[1.03,-.48],[.97,.26],[.42,.26]],.34,.204,sill);
 const stream:ScenePoint[]=[[1.73,-1.48],[1.71,-.42],[1.55,.41],[1.1,1.05],[.72,.97],[.62,.51],[.63,-.64],[.29,-.96],[-.77,-.94],[-1.51,-.52],[-1.72,.13],[-1.53,.84],[-1.18,1.53]];
 addRibbon(court,stream,.19,.21,rock);addRibbon(court,stream,.135,.217,pond);b(c.stone,.47,.043,.28,.65,.26,.26);
 for(let i=0;i<6;i++)b(c.stone,.29,.019,.135,1.24,.221,-1.77+i*.15);
 function house(x:number,z:number,w:number,d:number,h:number,angle:number,gate=false){const q=new THREE.Group();court.add(q);q.position.set(x,.195,z);q.rotation.y=angle;
 const block=(m:THREE.Material,W:number,H:number,D:number,X:number,Y:number,Z:number)=>box(q,g,m,W,H,D,X,Y,Z);
 block(c.stone,w+.07,.082,d+.085,0,.041,0);block(c.beam,w+.045,.053,d+.03,0,h-.026,0);
 if(!gate)block(paper,w*.88,h-.12,d*.78,0,h/2+.025,0);
 for(const s of [-1,1]){for(const u of gate?[-.44,.44]:[-.46,-.16,.16,.46])block(c.timber,.042,h-.08,.042,u*w,h/2+.04,s*d*.45);
 if(!gate){for(const k of [-.31,0,.31]){block(c.timber,w*.27,h*.52,.019,k*w,h*.57,s*d*.402);block(sill,w*.226,h*.398,.018,k*w,h*.59,s*d*.422);for(let j=-2;j<=2;j++)block(c.beam,.009,h*.41,.012,w*(k+j*.041),h*.59,s*d*.44);for(const j of [.52,.66])block(c.beam,w*.23,.011,.014,k*w,h*j,s*d*.44)}
 block(c.timber,.018,h*.6,d*.81,s*w*.45,h*.55,0);for(let j=-3;j<=3;j++)block(paper,.012,h*.34,d*.075,s*w*.462,h*.605,j*d*.099);block(c.beam,.025,.02,d*.8,s*w*.47,h*.61,0)} }
 addRoof(q,w,d,h,h*.48,c.roof,c.edges);
 }
 house(-.02,.19,1.84,.88,.735,Math.PI/2);house(-1.35,-1.09,.91,.625,.563,0);house(1.24,-1.48,.69,.46,.531,0,true);
 for(let i=0;i<7;i++){const x=-.57-.101*i;b(c.stone,.112,.067,.283,x,.241,-1.185);if(i%3===0)b(c.timber,.031,.363,.031,x,.45,-1.04)}
 const t=new THREE.Group();t.position.set(-.8,0,-1.19);court.add(t);addRoof(t,.75,.26,.625,.091,c.roof,c.edges);
 let seed=912;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const geo=new THREE.DodecahedronGeometry(1,0);for(let i=0;i<21;i++){const m=new THREE.Mesh(geo,i%2?rock:sill);m.position.set(-1.13+rand()*.46,.22,.17+rand()*.7);m.rotation.set(rand(),rand(),rand());m.scale.set(.09+rand()*.16,.08+rand()*.36,.11+rand()*.13);m.castShadow=m.receiveShadow=true;court.add(m)}
 const blades:number[]=[],colors:number[]=[];const cane=matte('#80834a');
 for(const [cx,cz,H] of [[-2.09,-.62,1.28],[-2.11,.11,1.46],[-2.03,.86,1.15],[-1.8,1.51,.88],[-.45,-1.72,1.13],[.17,-1.73,1.44],[2.11,-.91,1.31],[2.14,-.12,1.49],[1.94,.72,1.1],[1.54,1.29,.94],[.98,1.74,.71],[-1.33,.21,.78]]){
 for(let j=0;j<11;j++){const x=cx+(rand()-.5)*.36,z=cz+(rand()-.5)*.44,h=H*(.62+.46*rand()),lean=(rand()-.5)*.25;b(cane,.012,h,.012,x,.095+h/2,z).rotation.z=lean;
 for(let k=0;k<30;k++){const t=rand()*.46+.53,a=rand()*6.283,l=.105+rand()*.215,X=x-(t-.5)*h*Math.sin(lean),Z=z,Y=.095+t*h,dx=l*Math.cos(a),dz=l*Math.sin(a),u=(rand()-.42)*.28,co=new THREE.Color(['#556639','#7b8848','#a1a95b','#455b3d'][k%4]);blades.push(X,Y,Z,X+.42*dx-.067*dz,Y+.6*u+.047,Z+.42*dz+.067*dx,X+dx,Y+u-.07,Z+dz,X,Y,Z,X+dx,Y+u-.07,Z+dz,X+.42*dx+.067*dz,Y+.6*u+.047,Z+.42*dz-.067*dx);for(let n=0;n<6;n++)colors.push(co.r,co.g,co.b)} }}
 const leaf=new THREE.BufferGeometry();leaf.setAttribute('position',new THREE.Float32BufferAttribute(blades,3));leaf.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));leaf.computeVertexNormals();const leaves=new THREE.Mesh(leaf,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.94}));leaves.castShadow=leaves.receiveShadow=true;court.add(leaves);
}
`;
for(const [a,b] of Object.entries({'#465752':'#505661','#334742':'#292d36','#e0cba8':'#e7dcca','#7e4d39':'#753728','#8f593f':'#93513b','#749e9b':'#395d63','#698a77':'#606e61','#a39b82':'#873f2e','#bdb193':'#dbd1bf','#aab590':'#919d73','#d4c4a0':'#c9bfac','#ede0bd':'#e0d7c7','#b0ae98':'#afa99e','#cbb995':'#d0c4ae','#81816d':'#85827b','#d7ccae':'#c5bbab'}))m=m.replaceAll(a,b);
M('[-0.68, -0.44, -0.22, 0, 0.22, 0.44, 0.68]','Array.from({length:25},(_,i)=>(i-12)/13)');
M('const edgePositions: number[] = [];',`const edgePositions: number[] = [];
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(.018,.02,width*.635,8),tile);ridge.rotation.z=Math.PI/2;ridge.position.y=eaveHeight+rise+.012;ridge.castShadow=true;parent.add(ridge);
  const ribs:number[]=[];
  for(const sign of [-1,1])for(let j=-12;j<=12;j++)for(let k=0;k<3;k++){
     const pt=(i:number,dx:number)=>{const p=profiles[i],u=j/13;return [u*p.width+dx,p.height+p.corner*Math.abs(u)+.006+(dx===0 ? .009 : 0),sign*p.depth]};
     for(const d of [-.009,.009])ribs.push(...pt(k,d),...pt(k,0),...pt(k+1,0),...pt(k,d),...pt(k+1,0),...pt(k+1,d));
  }
  const channels=new THREE.BufferGeometry();channels.setAttribute('position',new THREE.Float32BufferAttribute(ribs,3));channels.computeVertexNormals();const rolls=new THREE.Mesh(channels,tile);rolls.position.y=eaveHeight;rolls.receiveShadow=true;parent.add(rolls);`);
M('new THREE.IcosahedronGeometry(1, 0)','new THREE.IcosahedronGeometry(1, 1)');M('const canPlant = (point: ScenePoint) => contains(point, garden)','const canPlant = (point: ScenePoint) => Math.hypot(point[0]+11.08,point[1]-12.42)>3.12 && contains(point, garden)');M('const rise = major ? 0.37 : 0.22','const rise = major ? 0.52 : 0.31');M('opacity: 0.36','opacity: 0.17');
M('const building = createBuildingMaterials();',`const building = createBuildingMaterials();
  const blocks:THREE.Matrix4[]=[];const peb=new THREE.Object3D();
  for(const w of waters)for(const chain of [w.points,...w.holes])chain.forEach((a,i)=>{const b=chain[(i+1)%chain.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(L/.32);for(let k=0;k<n;k++){
   const u=(k+.5)/n,x=a[0]+(b[0]-a[0])*u,z=a[1]+(b[1]-a[1])*u,p:ScenePoint=[x,z];if(paths.some(r=>distanceToLine(p,r)<.41)||data.gardenGeometry.footprints.some(r=>contains(p,r.points.map(toScenePoint)))||data.gardenGeometry.bridges.some(r=>distanceToLine(p,r.points.map(toScenePoint))<.52))continue;
   const v=.5+.5*Math.sin(i*29+k*125);peb.position.set(x,.104,z);peb.rotation.set(.16*v,-Math.atan2(b[1]-a[1],b[0]-a[0]),.32*v);peb.scale.set(.13+.105*v,.055+.137*v,.105+.078*v);peb.updateMatrix();blocks.push(peb.matrix.clone())}});
  const shore=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1),matte('#a39d90'),blocks.length);blocks.forEach((a,i)=>{shore.setMatrixAt(i,a);shore.setColorAt(i,new THREE.Color().setScalar(.67+.29*Math.abs(Math.sin(i*23))))});shore.receiveShadow=shore.castShadow=true;scene.add(shore);
  for(const side of [447,647]){const walk=new THREE.Group();scene.add(walk);const [x,z]=toScenePoint([side,535]);walk.position.set(x+(side===447 ? .36 : -.36),0,z);walk.rotation.y=Math.PI/2;for(let i=-8;i<=8;i++)for(const sign of [-1,1])box(walk,unitBox,building.timber,.055,.68,.055,i*.95,.49,sign*.27);for(let i=-3;i<=3;i++){const bay=new THREE.Group();bay.position.x=i*2.21;walk.add(bay);addRoof(bay,1.84,.61,.825,.214,building.roof,building.edges)}}`);
S('1.18;','1.02;');S('"#fff5df", "#929a82", 2.15','"#e9f2ff", "#a39983", 1.63');S('"#fff1d5", 2.3','"#fff0da", 2.76');S('(-44, 92, 8)','(58, 81, 57)');S('0.074;','0.024;');S('controls.maxZoom = 4.6','controls.maxZoom = 42');S('offset: THREE.Vector3;','offset: THREE.Vector3; endOffset: THREE.Vector3;');S('add(transition.offset);','add(projected.lerpVectors(transition.offset,transition.endOffset,ease));');S('const next = aim.copy(point).setY(0.75);',`const next = aim.copy(point).setY(0.75);
    const delta=camera.position.clone().sub(controls.target);const close=id==='xiaoxiang';
    if(close){const yard=map.gardenGeometry.footprints.find(p=>p.id==='xiaoxiang-yard');if(yard){const pts=yard.points.map(toScenePoint),a=Math.atan2(pts[2][1]-pts[1][1],pts[2][0]-pts[1][0]);const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]);next.set((Math.min(...xs)+Math.max(...xs))/2,.43,(Math.min(...zs)+Math.max(...zs))/2);delta.set(-Math.sin(a),.95,Math.cos(a)).normalize().multiplyScalar(166)}}`);S('zoomFrom: camera.zoom,','endOffset:delta, zoomFrom: camera.zoom,');S('Math.max(camera.zoom, fitBounds === estateBounds ? 2.35 : 1.64)','Math.min(controls.maxZoom,Math.min(camera.right*2/(close?7.9:17),camera.top*2/(close?5.6:14)))');S('const portion = Math.min(1, (now - transition.started) / 315);','const portion = THREE.MathUtils.clamp((now - transition.started) / 525,0,1);');S('const visible = projected.z','const visible = !(camera.zoom>5 && id==="xiaoxiang") && projected.z');
fs.writeFileSync(path('model'),m);fs.writeFileSync(path('scene'),s);
fs.appendFileSync('README.md','\n## 精修说明\n原位斜向院界内重建潇湘馆主屋、门房、偏屋、临水折墙及水沟；竹丛、石岸、瓦垄、廊架均程序化生成。底图、地点和导出接口不变。截图见 screenshots/astra-*。自动检查不代替人工检查穿插与遮挡。\n');
