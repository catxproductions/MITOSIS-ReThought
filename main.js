(() => {
  "use strict";
  const canvas=document.getElementById("game"),ctx=canvas.getContext("2d");
  const coordinates=document.getElementById("coordinates"),hint=document.getElementById("centerMessage");
  const world={width:2400,height:1800},cell={x:1200,y:900,vx:0,vy:0,radius:22};
  const cellImage=new Image();
  cellImage.src="assets/images/cells/emptyDEFCell.png";
  const environment=MitosisGeneration.create(world);
  const keys=new Set(); const speed=245,acceleration=11,friction=8;
  let width=0,height=0,lastTime=0;
  function resize(){const r=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);width=r.width;height=r.height;canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);}
  addEventListener("resize",resize);resize();
  const movement=["w","a","s","d","arrowup","arrowdown","arrowleft","arrowright"];
  addEventListener("keydown",e=>{const k=e.key.toLowerCase();if(movement.includes(k)){e.preventDefault();keys.add(k);hint.classList.add("hidden");}});
  addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));addEventListener("blur",()=>keys.clear());
  function update(dt){
    let dx=(keys.has("d")||keys.has("arrowright")?1:0)-(keys.has("a")||keys.has("arrowleft")?1:0);
    let dy=(keys.has("s")||keys.has("arrowdown")?1:0)-(keys.has("w")||keys.has("arrowup")?1:0);
    const len=Math.hypot(dx,dy);if(len){dx/=len;dy/=len;}
    const blend=1-Math.exp(-(len?acceleration:friction)*dt);
    cell.vx+=(dx*speed-cell.vx)*blend;cell.vy+=(dy*speed-cell.vy)*blend;
    cell.x=Math.max(cell.radius,Math.min(world.width-cell.radius,cell.x+cell.vx*dt));
    cell.y=Math.max(cell.radius,Math.min(world.height-cell.radius,cell.y+cell.vy*dt));
    environment.update(dt);
    coordinates.textContent=`X: ${Math.round(cell.x-1200)} · Y: ${Math.round(cell.y-900)}`;
  }
  function draw(t){
    const cx=Math.max(0,Math.min(world.width-width,cell.x-width/2)),cy=Math.max(0,Math.min(world.height-height,cell.y-height/2));
    ctx.fillStyle="#081923";ctx.fillRect(0,0,width,height);
    const step=48,ox=((-cx%step)+step)%step,oy=((-cy%step)+step)%step;
    ctx.strokeStyle="rgba(105,171,176,.075)";ctx.lineWidth=1;ctx.beginPath();
    for(let x=ox;x<width;x+=step){ctx.moveTo(x,0);ctx.lineTo(x,height);}
    for(let y=oy;y<height;y+=step){ctx.moveTo(0,y);ctx.lineTo(width,y);}ctx.stroke();

    for(const p of environment.particles){
      const x=p.x-cx,y=p.y-cy;
      if(x< -4||y< -4||x>width+4||y>height+4)continue;
      const twinkle=.72+.28*Math.sin(t*.0015+p.phase);
      ctx.fillStyle=`rgba(150,213,211,${p.alpha*twinkle})`;
      ctx.beginPath();ctx.arc(x,y,p.radius,0,Math.PI*2);ctx.fill();
    }

    for(const nutrient of environment.nutrients){
      const x=nutrient.x-cx,y=nutrient.y-cy;
      if(x< -nutrient.size||y< -nutrient.size||x>width+nutrient.size||y>height+nutrient.size)continue;
      const image=environment.images.get(nutrient.type);
      if(image&&image.complete&&image.naturalWidth>0){
        const bob=Math.sin(t*.0012+nutrient.phase)*1.5;
        ctx.drawImage(image,x-nutrient.size/2,y-nutrient.size/2+bob,nutrient.size,nutrient.size);
      }
    }

    ctx.save();
    ctx.translate(cell.x-cx,cell.y-cy);
    const pulse=1+Math.sin(t*.0025)*.025;
    ctx.scale(pulse,pulse);
    const glow=ctx.createRadialGradient(0,0,8,0,0,55);
    glow.addColorStop(0,"rgba(79,222,197,.16)");
    glow.addColorStop(1,"rgba(79,222,197,0)");
    ctx.fillStyle=glow;ctx.beginPath();ctx.arc(0,0,55,0,Math.PI*2);ctx.fill();
    if(cellImage.complete&&cellImage.naturalWidth>0){
      const size=64;
      ctx.drawImage(cellImage,-size/2,-size/2,size,size);
    }
    ctx.restore();
  }
  function frame(t){const dt=Math.min((t-(lastTime||t))/1000,.04);lastTime=t;update(dt);draw(t);requestAnimationFrame(frame);}
  requestAnimationFrame(frame);
})();