(() => {
"use strict";
const canvas=document.getElementById("game"),ctx=canvas.getContext("2d"),coordinates=document.getElementById("coordinates"),hint=document.getElementById("centerMessage");
const world={width:2400,height:1800};
const cell={x:1200,y:900,vx:0,vy:0,ax:0,ay:0,radius:32,mass:3,maxSpeed:245,drag:5.5};
const cellImage=new Image();cellImage.src="assets/images/cells/emptyDEFcell.png";
const environment=MitosisGeneration.create(world);
const physics=MitosisPhysics.create(world);
const softCell=physics.createSoftBody(cell,{nodes:40,radius:32,stiffness:.2,shapeStrength:.075,pressure:.11,damping:.88});
const bodies=[...environment.nutrients,...environment.particles],keys=new Set();
let width=0,height=0,lastTime=0;
function resize(){const rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);width=rect.width;height=rect.height;canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);}
addEventListener("resize",resize);resize();
const movement=["w","a","s","d","arrowup","arrowdown","arrowleft","arrowright"];
addEventListener("keydown",e=>{const k=e.key.toLowerCase();if(movement.includes(k)){e.preventDefault();keys.add(k);hint.classList.add("hidden");}});
addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));addEventListener("blur",()=>keys.clear());
function update(dt){const x=(keys.has("d")||keys.has("arrowright")?1:0)-(keys.has("a")||keys.has("arrowleft")?1:0),y=(keys.has("s")||keys.has("arrowdown")?1:0)-(keys.has("w")||keys.has("arrowup")?1:0);physics.drive(cell,x,y);physics.step(bodies,dt,softCell);coordinates.textContent=`X: ${Math.round(cell.x-1200)} · Y: ${Math.round(cell.y-900)}`;}
function drawCell(cx,cy){const nodes=softCell.nodes;ctx.save();ctx.translate(-cx,-cy);ctx.beginPath();nodes.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.save();ctx.clip();if(cellImage.complete&&cellImage.naturalWidth)ctx.drawImage(cellImage,cell.x-32,cell.y-32,64,64);else{ctx.fillStyle="#66d8c9";ctx.fill();}ctx.restore();ctx.beginPath();nodes.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.strokeStyle="rgba(126,238,218,.62)";ctx.lineWidth=1.5;ctx.stroke();ctx.restore();}
function draw(){const cx=Math.max(0,Math.min(world.width-width,cell.x-width/2)),cy=Math.max(0,Math.min(world.height-height,cell.y-height/2));ctx.fillStyle="#081923";ctx.fillRect(0,0,width,height);const grid=48,ox=(( -cx%grid)+grid)%grid,oy=(( -cy%grid)+grid)%grid;ctx.strokeStyle="rgba(105,171,176,.075)";ctx.beginPath();for(let x=ox;x<width;x+=grid){ctx.moveTo(x,0);ctx.lineTo(x,height);}for(let y=oy;y<height;y+=grid){ctx.moveTo(0,y);ctx.lineTo(width,y);}ctx.stroke();
for(const p of environment.particles){const x=p.x-cx,y=p.y-cy;if(x< -4||y< -4||x>width+4||y>height+4)continue;ctx.fillStyle=`rgba(150,213,211,${p.alpha})`;ctx.beginPath();ctx.arc(x,y,p.radius,0,Math.PI*2);ctx.fill();}
for(const item of environment.nutrients){const x=item.x-cx,y=item.y-cy;if(x< -item.size||y< -item.size||x>width+item.size||y>height+item.size)continue;const image=environment.images.get(item.type);if(image&&image.complete&&image.naturalWidth)ctx.drawImage(image,x-item.size/2,y-item.size/2,item.size,item.size);}
drawCell(cx,cy);}
function frame(time){const dt=Math.min((time-(lastTime||time))/1000,1/30);lastTime=time;update(dt);draw();requestAnimationFrame(frame);}requestAnimationFrame(frame);
})();