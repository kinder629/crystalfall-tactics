// Crystalfall Tactics v2 — main entry (TypeScript source of the game in index.html)
// Original turn-based tactics game. Open index.html in a desktop browser to play offline.
// This file contains the full game logic; it runs in the browser against the DOM in index.html.
// v2: animated terrain + combat FX, hero portrait cards, attack-range targeting,
// synthesized WebAudio SFX, and the Crystal Resonance -> Crystal Nova mechanic.

"use strict";
/* ================================================================
   Crystalfall Tactics v2 — original turn-based tactics, single file,
   fully offline. v2 adds: rich animated terrain, hero portrait
   cards, attack-range targeting rings, combat animation (lunge /
   projectiles / explosions / sparkles / floating numbers), fully
   synthesized WebAudio SFX (no audio files), and the signature
   Crystal Resonance -> Crystal Nova mechanic.
   ================================================================ */
const W=12,H=9,CELL=60,GAP=3,PAD=10;
const MAP=["....FF....W.",".F....~~.F..","..H.W.~~..H.","....W..F....",".F...CC...F.",
           "....W..F....","..H.W.~~..H.",".F....~~.F..","....FF....W."];
const COST={".":1,F:2,H:2,C:1},ICON={F:"🌲",H:"⛰️",W:"🧱","~":"🌊",C:"💎"};
const CRYSTALS=[];MAP.forEach((row,y)=>[...row].forEach((t,x)=>{if(t==="C")CRYSTALS.push({x,y})}));
let units=[],round=1,score=0,sel=null,mode="move",busy=false,over=false,diff=1,idSeq=1,spawned={},reso=0;
const $=id=>document.getElementById(id),key=(x,y)=>x+","+y,
      dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),
      center=(x,y)=>{try{const wr=$("boardWrap").getBoundingClientRect(),
        bd=$("board").getBoundingClientRect(),cw=bd.width/W,ch=bd.height/H;
        if(cw>10)return[bd.left-wr.left+(x+.5)*cw,bd.top-wr.top+(y+.5)*ch]}catch(e){}
        return[PAD+x*(CELL+GAP)+CELL/2,PAD+y*(CELL+GAP)+CELL/2]};

/* ---------------- synthesized sound (WebAudio, no files) ---------------- */
let AC=null,muted=false;
function audio(){if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){}}
 if(AC&&AC.state==="suspended")AC.resume();return AC}
function tone(f0,f1,dur,type,vol,delay){const ac=audio();if(!ac||muted)return;
 const t=ac.currentTime+(delay||0),o=ac.createOscillator(),g=ac.createGain();
 o.type=type||"sine";o.frequency.setValueAtTime(f0,t);
 o.frequency.exponentialRampToValueAtTime(Math.max(30,f1),t+dur);
 g.gain.setValueAtTime(vol||.15,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
 o.connect(g).connect(ac.destination);o.start(t);o.stop(t+dur+.02)}
function noise(dur,vol,freq,delay){const ac=audio();if(!ac||muted)return;
 const t=ac.currentTime+(delay||0),len=ac.sampleRate*dur,buf=ac.createBuffer(1,len,ac.sampleRate),
 d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);
 const src=ac.createBufferSource();src.buffer=buf;
 const f=ac.createBiquadFilter();f.type="lowpass";f.frequency.value=freq||1200;
 const g=ac.createGain();g.gain.value=vol||.2;
 src.connect(f).connect(g).connect(ac.destination);src.start(t)}
function sfx(name){if(muted)return;switch(name){
 case "click":tone(650,500,.07,"triangle",.1);break;
 case "select":tone(520,780,.1,"triangle",.12);break;
 case "move":tone(240,170,.12,"sine",.1);tone(200,150,.12,"sine",.08,.09);break;
 case "melee":noise(.14,.3,900);tone(160,60,.16,"square",.14);break;
 case "bow":tone(1100,350,.16,"sawtooth",.07);noise(.1,.08,3000);break;
 case "magic":tone(900,1400,.2,"sine",.12);tone(1350,1800,.22,"sine",.07,.05);break;
 case "fireball":noise(.45,.35,600);tone(300,50,.45,"sawtooth",.12);break;
 case "heal":[660,880,1100].forEach((f,i)=>tone(f,f,.22,"sine",.11,i*.09));break;
 case "miss":tone(500,900,.14,"sine",.06);break;
 case "death":tone(420,60,.5,"triangle",.16);noise(.3,.12,500);break;
 case "hurt":tone(300,140,.15,"square",.1);break;
 case "nova":[523,659,784,1047].forEach((f,i)=>tone(f,f*1.01,.5,"triangle",.14,i*.07));
   noise(.6,.25,900,.05);break;
 case "charge":tone(880,1320,.25,"sine",.12);tone(1320,1760,.3,"sine",.1,.1);break;
 case "victory":[523,659,784,1047,1319].forEach((f,i)=>tone(f,f,.4,"triangle",.15,i*.14));break;
 case "defeat":[392,330,262,196].forEach((f,i)=>tone(f,f*.97,.45,"triangle",.14,i*.2));break;
 case "horn":tone(196,196,.35,"sawtooth",.09);tone(294,294,.4,"sawtooth",.09,.12);break;
}}

/* ---------------- visual effects layer ---------------- */
function fxEl(cls,x,y,text){const[cx,cy]=center(x,y),d=document.createElement("div");
 d.className=cls;d.style.left=cx+"px";d.style.top=cy+"px";if(text)d.textContent=text;
 $("fx").appendChild(d);return d}
function floatNum(u,text,color){const d=fxEl("floatnum",u.x,u.y,text);
 d.style.color=color||"#fde68a";setTimeout(()=>d.remove(),1100)}
function projectile(src,tgt,emoji){const d=fxEl("proj",src.x,src.y,emoji);
 const[sx,sy]=center(src.x,src.y),[tx,ty]=center(tgt.x,tgt.y);
 requestAnimationFrame(()=>{d.style.transform=
  `translate(calc(-50% + ${tx-sx}px),calc(-50% + ${ty-sy}px)) rotate(20deg) scale(1.25)`});
 setTimeout(()=>d.remove(),340)}
function ring(x,y,color){const d=fxEl("ring",x,y);if(color)d.style.borderColor=color;
 setTimeout(()=>d.remove(),580)}
function sparkles(x,y,emoji,color){for(let i=0;i<9;i++){const d=fxEl("spark",x,y,emoji||"✦");
  const a=Math.random()*Math.PI*2,r=34+Math.random()*30;
  d.style.setProperty("--sx",Math.cos(a)*r+"px");d.style.setProperty("--sy",Math.sin(a)*r-14+"px");
  if(color)d.style.color=color;setTimeout(()=>d.remove(),850)}}
function unitEl(u){return document.querySelector(`[data-uid="${u.id}"]`)}
function lungeFx(src,tgt){setTimeout(()=>{const el=unitEl(src);if(!el)return;
 const dx=Math.sign(tgt.x-src.x)*15,dy=Math.sign(tgt.y-src.y)*15;
 el.style.setProperty("--lx",dx+"px");el.style.setProperty("--ly",dy+"px");
 el.classList.add("lunge");setTimeout(()=>el.classList.remove("lunge"),340)},30)}
function hitFx(tgt){setTimeout(()=>{const el=unitEl(tgt);if(!el)return;
 el.classList.add("hitshake");setTimeout(()=>el.classList.remove("hitshake"),400)},120)}
function deathFx(u){const d=fxEl("ghost",u.x,u.y,u.icon);sparkles(u.x,u.y,"💀");
 setTimeout(()=>d.remove(),920)}
function banner(big,sub){const b=$("banner");b.querySelector(".big").textContent=big;
 b.querySelector(".sub").textContent=sub||"";b.classList.remove("show");
 void b.offsetWidth;b.classList.add("show")}

/* ---------------- game state ---------------- */
function mk(side,kind,name,icon,x,y,hp,move,range,atk,def,skill){
 return{id:idSeq++,side,kind,name,icon,x,y,hp:0,
  maxhp:Math.round(hp*(side==="enemy"?diff:1)),move,range,
  atk:Math.round(atk*(side==="enemy"?diff:1)),def,skill,
  cd:0,moved:false,acted:false,stun:0,burn:0,poison:0}}
function reset(){units=[];round=1;score=0;sel=null;mode="move";busy=false;over=false;
 spawned={};idSeq=1;reso=0;
 units.push(mk("hero","knight","Knight","🛡️",1,4,30,3,1,8,3,"Shield Bash — 5 dmg + stun"));
 units.push(mk("hero","archer","Archer","🏹",0,2,20,4,4,7,1,"Piercing Shot — range 5, 8 dmg"));
 units.push(mk("hero","mage","Mage","🔮",0,6,18,3,3,9,0,"Fireball — 3×3, 6 dmg + burn"));
 units.push(mk("hero","cleric","Cleric","✨",0,4,22,4,3,5,1,"Mend — heal ally 9, cleanse"));
 units.push(mk("enemy","goblin","Goblin","👺",10,2,14,5,1,6,0,""));
 units.push(mk("enemy","goblin","Goblin","👺",10,6,14,5,1,6,0,""));
 units.push(mk("enemy","orc","Orc","👹",9,4,24,3,1,8,2,""));
 units.push(mk("enemy","orc","Orc","👹",11,4,24,3,1,8,2,""));
 units.push(mk("enemy","cultist","Cultist","🧙",11,1,16,3,4,7,0,""));
 units.push(mk("enemy","brute","Brute","👿",10,4,40,2,1,11,3,""));
 units.forEach(u=>u.hp=u.maxhp);
 sel=units[0];
 $("log").innerHTML="";
 log("⚔️ Slay the Brute 👿 before round 12 ends!","sys");
 log("💎 End turns by the crystals to charge Crystal Resonance.","magic");
 render()}
function log(s,cls){const d=document.createElement("div");if(cls)d.className=cls;
 d.textContent=s;$("log").appendChild(d);$("log").scrollTop=1e9}
function at(x,y){return units.find(u=>u.hp>0&&u.x===x&&u.y===y)}
function terrain(x,y){return MAP[y][x]}
function reachable(u){const seen={[key(u.x,u.y)]:0},q=[[u.x,u.y,0]],out={};
 while(q.length){const[x,y,c]=q.shift();
  for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;
   if(nx<0||ny<0||nx>=W||ny>=H)continue;const t=terrain(nx,ny);
   if(!(t in COST)||at(nx,ny))continue;const nc=c+COST[t];
   if(nc>u.move||(seen[key(nx,ny)]!==undefined&&seen[key(nx,ny)]<=nc))continue;
   seen[key(nx,ny)]=nc;out[key(nx,ny)]=nc;q.push([nx,ny,nc])}}return out}
function los(a,b){const steps=Math.max(Math.abs(b.x-a.x),Math.abs(b.y-a.y));
 for(let i=1;i<steps;i++){const x=Math.round(a.x+(b.x-a.x)*i/steps),
  y=Math.round(a.y+(b.y-a.y)*i/steps);if(terrain(x,y)==="W")return false}return true}
function rangeOf(u){return u.range+(terrain(u.x,u.y)==="H"&&u.range>1?1:0)}
function canHit(a,b,range){return dist(a,b)<=range&&(range<=1||los(a,b))}
function preview(a,b,base){let hit=85-(terrain(b.x,b.y)==="F"?20:0)+(terrain(a.x,a.y)==="H"?10:0);
 hit=Math.max(50,Math.min(95,hit));
 const dmg=Math.max(1,(base||a.atk)+(terrain(a.x,a.y)==="H"&&a.range>1?1:0)-b.def-(terrain(b.x,b.y)==="F"?2:0));
 return{hit,dmg}}

/* ---------------- resonance / nova ---------------- */
function gainReso(n,why){if(over)return;const was=reso;reso=Math.min(100,reso+n);
 if(reso>was)log(`💎 Resonance +${reso-was}${why?" ("+why+")":""} → ${reso}%`,"magic");
 if(reso>=100&&was<100){log("💥 CRYSTAL NOVA READY — press N or the Nova button!","magic");
  sfx("charge");CRYSTALS.forEach(c=>{ring(c.x,c.y,"#e879f9");sparkles(c.x,c.y,"💎")})}}
function nearCrystal(u){return CRYSTALS.some(c=>dist(u,c)<=1)}
function nova(){if(busy||over||reso<100)return;reso=0;sfx("nova");
 banner("💥 CRYSTAL NOVA!","The shrine answers your call");
 log("💥 CRYSTAL NOVA unleashed!","magic");
 CRYSTALS.forEach(c=>{ring(c.x,c.y,"#e879f9");sparkles(c.x,c.y,"💎")});
 units.filter(u=>u.side==="enemy"&&u.hp>0&&CRYSTALS.some(c=>dist(u,c)<=2))
  .forEach(e=>rawDamage(e,8,"nova"));
 units.filter(u=>u.side==="hero"&&u.hp>0).forEach(h=>{
  const healed=Math.min(6,h.maxhp-h.hp);h.hp+=healed;
  if(healed>0)floatNum(h,"+"+healed,"#86efac");sparkles(h.x,h.y,"✚","#4ade80")});
 checkEnd();render()}
function rawDamage(tgt,dmg,srcKind){tgt.hp-=dmg;floatNum(tgt,"-"+dmg,"#e879f9");hitFx(tgt);
 log(`💎 Nova blasts ${tgt.name} for ${dmg}.`,"magic");
 if(tgt.hp<=0)kill(tgt,{side:"hero",kind:srcKind})}
function kill(tgt,src){tgt.hp=0;deathFx(tgt);sfx("death");
 log(`💀 ${tgt.name} falls!`,tgt.side==="enemy"?"good":"bad");
 if(src&&src.side==="hero"&&tgt.side==="enemy"){
  score+=tgt.kind==="brute"?300:50;gainReso(30,"kill")}}

/* ---------------- combat ---------------- */
function attackFx(src,tgt){lungeFx(src,tgt);
 if(dist(src,tgt)>1){projectile(src,tgt,
  src.kind==="archer"?"🏹":src.kind==="mage"?"🔮":src.kind==="cultist"?"🟣":"✨");
  sfx(src.kind==="archer"?"bow":"magic")}
 else sfx("melee")}
function damage(src,tgt,base,label){attackFx(src,tgt);const p=preview(src,tgt,base);
 if(Math.random()*100>p.hit){sfx("miss");
  log(`${src.name} misses ${tgt.name} (${p.hit}% hit).`);floatNum(tgt,"MISS","#cbd5e1");return false}
 let dmg=p.dmg;const crit=Math.random()<.1;if(crit)dmg=Math.round(dmg*1.5);
 tgt.hp-=dmg;hitFx(tgt);
 floatNum(tgt,"-"+dmg+(crit?" CRIT!":""),crit?"#facc15":tgt.side==="hero"?"#f87171":"#fde68a");
 if(tgt.side==="hero")sfx("hurt");
 log(`${src.name} ${label||"hits"} ${tgt.name} for ${dmg}${crit?" — CRITICAL!":""}.`,
     tgt.side==="enemy"?"good":"bad");
 if(tgt.hp<=0)kill(tgt,src);
 checkEnd();return true}
function checkEnd(){if(over)return;const brute=units.find(u=>u.kind==="brute");
 if(brute&&brute.hp<=0)return end(true);
 if(!units.some(u=>u.side==="hero"&&u.hp>0))return end(false);
 if(round>12)return end(false)}
function end(win){over=true;busy=false;
 if(win){score+=Math.max(0,(13-round)*25)+
  units.filter(u=>u.side==="hero").reduce((s,u)=>s+Math.max(0,u.hp),0);sfx("victory")}
 else sfx("defeat");
 let best=0;try{best=+localStorage.getItem("crystalfall-best")||0;
  if(score>best){best=score;localStorage.setItem("crystalfall-best",score)}}catch(e){}
 const ov=$("overlay");ov.style.display="flex";
 ov.innerHTML=`<div class="card"><h1>${win?"🏆 VICTORY!":"💀 DEFEAT"}</h1>
  <p class="tag">${win?"The Brute has fallen and the crystals sing again. 💎✨"
                     :"The crystal light fades over the river..."}</p>
  <p style="font-size:20px">⭐ Score <b>${score}</b> &nbsp;·&nbsp; 🏆 Best <b>${best}</b>
  &nbsp;·&nbsp; Rounds ${Math.min(round,12)}/12</p>
  <button class="primary bigbtn" id="againBtn">▶ Play Again</button></div>`;
 $("againBtn").onclick=()=>{sfx("click");ov.style.display="none";reset();
  banner("ROUND 1","Slay the Brute!")};
 if(win){const card=ov.querySelector(".card");
  for(let i=0;i<70;i++){const c=document.createElement("div");c.className="confetti";
   c.textContent=["💎","✨","⭐","🔮","🎉"][i%5];
   c.style.left=Math.random()*96+"%";c.style.animationDuration=2.2+Math.random()*2.4+"s";
   c.style.animationDelay=Math.random()*1.2+"s";card.appendChild(c)}}
 render()}
function select(u){sel=u;mode="move";sfx("select");render()}
function finishAction(u){u.acted=true;mode="move";if(sel===u&&u.moved)sel=null;render()}
function useSkill(target,x,y){const u=sel;if(!u||u.cd>0||u.acted)return;
 if(u.kind==="knight"){if(!target||target.side!=="enemy"||dist(u,target)>1)
   return log("🛡️ Shield Bash: click an adjacent enemy.","sys");
  damage(u,target,5,"bashes");if(target.hp>0){target.stun=1;floatNum(target,"STUNNED","#93c5fd")}}
 else if(u.kind==="archer"){if(!target||target.side!=="enemy"||!canHit(u,target,5))
   return log("🏹 Piercing Shot: click an enemy within range 5.","sys");
  damage(u,target,8,"pierces")}
 else if(u.kind==="mage"){if(dist(u,{x,y})>3||!los(u,{x,y}))
   return log("🔮 Fireball: click a tile within range 3.","sys");
  log("🔥 Fireball!","magic");sfx("fireball");projectile(u,{x,y},"🔥");
  setTimeout(()=>{ring(x,y,"#f97316");sparkles(x,y,"🔥")},280);
  units.filter(t=>t.hp>0&&Math.abs(t.x-x)<=1&&Math.abs(t.y-y)<=1)
   .forEach(t=>{damage(u,t,6,"burns");if(t.hp>0)t.burn=2})}
 else if(u.kind==="cleric"){if(!target||target.side!=="hero"||dist(u,target)>3)
   return log("✨ Mend: click an ally within range 3.","sys");
  const healed=Math.min(9,target.maxhp-target.hp);target.hp+=healed;
  target.burn=target.poison=0;sfx("heal");projectile(u,target,"✚");
  sparkles(target.x,target.y,"✚","#4ade80");floatNum(target,"+"+healed,"#86efac");
  log(`✨ Cleric heals ${target.name} +${healed}.`,"good")}
 u.cd=u.kind==="mage"?4:u.kind==="cleric"?2:3;finishAction(u)}
function clickCell(x,y){if(busy||over)return;audio();const t=at(x,y);
 if(mode==="skill"&&sel)return useSkill(t,x,y);
 if(t&&t.side==="hero"){if(t.acted&&t.moved)return log(t.name+" is done this turn.","sys");
  return select(t)}
 if(!sel)return log("Select a hero first (click a portrait card).","sys");
 if(t&&t.side==="enemy"){if(sel.acted)return log(sel.name+" already acted.","sys");
  if(!canHit(sel,t,rangeOf(sel)))
   return log("🎯 Out of range or blocked by a wall — red-ringed enemies can be attacked.","sys");
  damage(sel,t);return finishAction(sel)}
 if(!sel.moved&&reachable(sel)[key(x,y)]!==undefined){
  sel.x=x;sel.y=y;sel.moved=true;sfx("move");
  log(`${sel.icon} ${sel.name} moves${nearCrystal(sel)?" beside the crystal 💎":""}.`);
  if(nearCrystal(sel))sparkles(x,y,"💎");
  if(sel.acted)sel=null;return render()}
 log("Cannot move there.","sys")}

/* ---------------- enemy turn / rounds ---------------- */
async function enemyTurn(){if(over)return;
 units.filter(u=>u.side==="hero"&&u.hp>0&&nearCrystal(u)).forEach(h=>{
  gainReso(20,h.name+" by the crystal");sparkles(h.x,h.y,"💎")});
 busy=true;sel=null;mode="move";banner("👿 ENEMY TURN","Hold the line!");sfx("horn");
 log("— Enemy turn —","sys");render();await sleep(650);
 for(const u of units.filter(u=>u.side==="enemy"&&u.hp>0)){if(over)break;
  await sleep(480);if(u.hp<=0)continue;
  if(u.stun>0){u.stun--;log(`💫 ${u.name} is stunned.`);floatNum(u,"STUNNED","#93c5fd");
   render();continue}
  aiAct(u);render();checkEnd()}
 if(over)return;round++;startRound()}
function aiAct(u){const heroes=units.filter(h=>h.side==="hero"&&h.hp>0);
 if(!heroes.length)return;
 const spots=[[u.x,u.y],...Object.keys(reachable(u)).map(k=>k.split(",").map(Number))];
 let best=null;
 for(const[x,y]of spots){const ghost={...u,x,y};
  for(const h of heroes){if(canHit(ghost,h,rangeOf(ghost))){const p=preview(ghost,h);
   const s=p.dmg*p.hit/100+(h.hp<=p.dmg?12:0)+
    (h.kind==="cleric"||h.kind==="mage"?3:0)+
    (terrain(x,y)==="F"||terrain(x,y)==="H"?1:0)-
    (u.kind==="cultist"&&dist(ghost,h)<3?4:0);
   if(!best||s>best.s)best={s,x,y,h}}}}
 if(best){const moved=best.x!==u.x||best.y!==u.y;u.x=best.x;u.y=best.y;
  if(moved)sfx("move");
  if(u.kind==="brute"&&heroes.filter(h=>dist(u,h)<=1).length>=2&&u.cd<=0){
   u.cd=3;log("👿 Brute SLAM!","bad");ring(u.x,u.y,"#ef4444");sfx("fireball");
   heroes.filter(h=>dist(u,h)<=1).forEach(h=>damage(u,h,7,"smashes"))}
  else{const hit=damage(u,best.h);
   if(hit&&u.kind==="cultist"&&best.h.hp>0){best.h.poison=2;
    floatNum(best.h,"POISONED","#a3e635")}}return}
 const target=[...heroes].sort((a,b)=>dist(u,a)-dist(u,b))[0];
 const opts=[...spots].sort((a,b)=>
  (Math.abs(a[0]-target.x)+Math.abs(a[1]-target.y))-
  (Math.abs(b[0]-target.x)+Math.abs(b[1]-target.y)));
 if(opts.length&&(opts[0][0]!==u.x||opts[0][1]!==u.y)){
  u.x=opts[0][0];u.y=opts[0][1];sfx("move");log(`${u.icon} ${u.name} advances.`)}}
function startRound(){busy=false;mode="move";
 for(const u of units.filter(u=>u.hp>0)){u.moved=u.acted=false;if(u.cd>0)u.cd--;
  if(u.burn>0){u.hp-=3;u.burn--;log(`🔥 ${u.name} burns -3.`,"bad");floatNum(u,"-3 🔥","#fb923c");
   if(u.hp<=0)kill(u,null)}
  if(u.hp>0&&u.poison>0){u.hp-=2;u.poison--;log(`☠️ ${u.name} poison -2.`,"bad");
   floatNum(u,"-2 ☠️","#a3e635");if(u.hp<=0)kill(u,null)}
  if(u.side==="hero"&&terrain(u.x,u.y)==="C"&&u.hp>0){
   const healed=Math.min(4,u.maxhp-u.hp);u.hp+=healed;
   if(healed>0){log(`💎 ${u.name} +${healed} HP from the crystal.`,"good");
    floatNum(u,"+"+healed,"#86efac");sparkles(u.x,u.y,"✚","#4ade80")}}}
 units=units.filter(u=>u.hp>0||u.kind==="brute");
 if(round===4&&!spawned[4]){spawned[4]=1;spawn("goblin",11,0);spawn("goblin",11,8)}
 if(round===7&&!spawned[7]){spawned[7]=1;spawn("orc",11,3);spawn("cultist",11,5)}
 if(round<=12){banner("ROUND "+round,round===12?"Last chance — slay the Brute!":"Your turn");
  log(`— Round ${round} —`,"sys")}
 const first=units.find(u=>u.side==="hero"&&u.hp>0);sel=first||null;
 checkEnd();render()}
function spawn(kind,x,y){if(at(x,y)){log("⚠️ Reinforcements delayed.","sys");return}
 const s={goblin:["Goblin","👺",14,5,1,6,0],orc:["Orc","👹",24,3,1,8,2],
          cultist:["Cultist","🧙",16,3,4,7,0]}[kind];
 const u=mk("enemy",kind,s[0],s[1],x,y,s[2],s[3],s[4],s[5],s[6],"");
 u.hp=u.maxhp;units.push(u);ring(x,y,"#ef4444");
 log("⚠️ Enemy reinforcement: "+s[0]+"!","bad");sfx("horn")}
function sleep(ms){return new Promise(r=>setTimeout(r,ms))}

/* ---------------- rendering ---------------- */
function statusIcons(u){let s="";if(u.stun>0)s+="💫";if(u.burn>0)s+="🔥";
 if(u.poison>0)s+="☠️";return s}
function render(){
 $("status").innerHTML=over?"🏁 Game over":
  `Round <b>${Math.min(round,12)}/12</b> · ${busy?"👿 Enemy turn":"🦸 Your turn"}`;
 $("score").textContent=score;
 try{$("best").textContent=Math.max(score,+localStorage.getItem("crystalfall-best")||0)}catch(e){}
 $("endBtn").disabled=busy||over;
 const allDone=!busy&&!over&&units.some(u=>u.side==="hero"&&u.hp>0)&&
  units.filter(u=>u.side==="hero"&&u.hp>0).every(u=>u.moved&&u.acted);
 $("endBtn").classList.toggle("pulse",allDone);
 $("skillBtn").disabled=busy||over||!sel||sel.acted||sel.cd>0;
 $("skillBtn").textContent=sel?`✨ ${sel.skill.split(" —")[0]} (Q)`:"✨ Skill (Q)";
 $("waitBtn").disabled=busy||over||!sel;
 $("resoFill").style.width=reso+"%";$("resoNum").textContent=reso+"%";
 const nb=$("novaBtn");nb.disabled=busy||over||reso<100;
 nb.classList.toggle("ready",reso>=100&&!busy&&!over);
 nb.textContent=reso>=100?"💥 CRYSTAL NOVA — FIRE! (N)":`💥 CRYSTAL NOVA ${reso}% (N)`;

 const moves=sel&&!sel.moved&&!busy&&!over?reachable(sel):{};
 const targets=new Set();
 if(sel&&!busy&&!over&&!sel.acted){
  if(mode==="skill"){
   if(sel.kind==="knight")units.filter(u=>u.side==="enemy"&&u.hp>0&&dist(sel,u)<=1)
     .forEach(u=>targets.add(u.id));
   else if(sel.kind==="archer")units.filter(u=>u.side==="enemy"&&u.hp>0&&canHit(sel,u,5))
     .forEach(u=>targets.add(u.id));
   else if(sel.kind==="cleric")units.filter(u=>u.side==="hero"&&u.hp>0&&dist(sel,u)<=3)
     .forEach(u=>targets.add(u.id));
  }else units.filter(u=>u.side==="enemy"&&u.hp>0&&canHit(sel,u,rangeOf(sel)))
     .forEach(u=>targets.add(u.id))}
 const b=$("board");b.innerHTML="";
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const t=terrain(x,y),c=document.createElement("div");
  c.className="cell "+(t==="~"?"R":t==="."?"plain"+((x+y)%2?" alt":""):t);
  c.dataset.x=x;c.dataset.y=y;
  c.title={F:"Forest — cover: -20% enemy hit, -2 dmg",H:"High ground — +1 range/dmg for ranged",
   W:"Wall — blocks line of sight","~":"River — impassable",
   C:"Crystal — +4 HP/round, charges Resonance"}[t]||"Plain";
  if(moves[key(x,y)]!==undefined)c.classList.add("move");
  if(mode==="skill"&&sel&&sel.kind==="mage"&&dist(sel,{x,y})<=3)c.classList.add("skillrange");
  const u=at(x,y);
  if(u&&targets.has(u.id))c.classList.add("targetable");
  if(ICON[t]){const s=document.createElement("span");s.className="terr";
   s.textContent=ICON[t];c.appendChild(s)}
  if(u){const d=document.createElement("div");d.dataset.uid=u.id;
   d.className=`unit ${u.side}-${u.kind}`+
    ((u.acted&&u.moved&&u.side==="hero")?" done":"")+(sel===u?" sel":"");
   const pct=Math.max(0,100*u.hp/u.maxhp),low=pct<=35;
   d.innerHTML=(u.kind==="brute"?'<span class="crown">👑</span>':"")+
    (statusIcons(u)?`<span class="statusicons">${statusIcons(u)}</span>`:"")+
    (targets.has(u.id)&&u.side==="enemy"&&sel?
     `<span class="hitbadge">🎯 ${preview(sel,u,mode==="skill"?(sel.kind==="knight"?5:8):undefined).hit}%</span>`:"")+
    `<span class="uicon">${u.icon}</span>`+
    `<span class="hp${low?" low":""}"><i style="width:${pct}%"></i></span>`+
    `<span class="uname${low?" low":""}">${u.kind==="brute"?"👿 BRUTE":u.name} · <b>${u.hp}</b></span>`;
   d.title=`${u.name} — HP ${u.hp}/${u.maxhp} · ATK ${u.atk} · DEF ${u.def} · Range ${rangeOf(u)}`+
    (sel&&u.side==="enemy"?` · Hit ${preview(sel,u).hit}% · Dmg ${preview(sel,u).dmg}`:"");
   c.innerHTML="";c.appendChild(d)}
  c.onclick=()=>clickCell(x,y);b.appendChild(c)}

 /* hero portrait cards */
 const hc=$("heroes");hc.innerHTML="";
 units.filter(u=>u.side==="hero").forEach(u=>{
  const card=document.createElement("div");
  card.className="herocard"+(sel===u?" sel":"")+(u.hp<=0?" dead":"")+
   ((u.moved&&u.acted&&u.hp>0)?" done":"");
  const pct=Math.max(0,100*u.hp/u.maxhp);
  card.innerHTML=`<div class="portrait hero-${u.kind}">${u.hp<=0?"💀":u.icon}</div>
   <div class="info"><span class="nm">${u.name}</span>
   <span style="float:right;font-weight:800;color:${pct<=35?"#f87171":"#4ade80"}">${Math.max(0,u.hp)}/${u.maxhp} HP</span>
   <div class="hpbar${pct<=35?" low":""}"><i style="width:${pct}%"></i></div>
   <div class="sk">✨ ${u.skill} · ${u.hp<=0?'<span class="cdwait">FALLEN</span>':
     u.cd>0?`<span class="cdwait">cooldown ${u.cd}</span>`:'<span class="cdready">READY</span>'}</div>
   <div class="meta">${u.hp<=0?"":`${u.moved?"🚶 moved ✓":"🚶 can move"} · ${u.acted?"⚔️ acted ✓":"⚔️ can act"} ${statusIcons(u)}`}</div></div>`;
  card.onclick=()=>{if(busy||over||u.hp<=0)return;
   if(u.acted&&u.moved)return log(u.name+" is done this turn.","sys");select(u)};
  hc.appendChild(card)});

 if(sel&&sel.hp>0){$("selName").textContent=`${sel.icon} ${sel.name} · HP ${sel.hp}/${sel.maxhp}`;
  $("selInfo").innerHTML=
   `🚶 Move ${sel.move} · 🎯 Range ${rangeOf(sel)} · ⚔️ ATK ${sel.atk} · 🛡️ DEF ${sel.def}<br>`+
   `✨ ${sel.skill} ${sel.cd>0?`(cooldown ${sel.cd})`:"(ready — press Q)"}<br>`+
   `${sel.moved?"Moved ✓":"<b>Blue tiles: click to move</b>"} · `+
   `${sel.acted?"Acted ✓":"<b>Red-ringed enemy: click to attack</b>"}`+
   (mode==="skill"?"<br><b style='color:#e879f9'>✨ Skill armed — click a highlighted target!</b>":"")}
 else{$("selName").textContent=busy?"👿 Enemy turn…":"Select a hero";
  $("selInfo").innerHTML=busy?"The enemy moves… watch your heroes!":
   "Click a hero or portrait card. Blue tiles = move, <b style='color:#f87171'>red ring = attack</b>. "+
   "Hover any unit for stats. Slay the Brute 👿 before round 12 ends!"}
}

/* ---------------- controls ---------------- */
$("startBtn").onclick=()=>{audio();sfx("horn");$("overlay").style.display="none";
 reset();banner("ROUND 1","Slay the Brute 👿!")};
$("restartBtn").onclick=()=>{audio();sfx("click");$("overlay").style.display="none";
 reset();banner("ROUND 1","Slay the Brute 👿!")};
$("endBtn").onclick=()=>{if(busy||over)return;audio();
 const left=units.filter(u=>u.side==="hero"&&u.hp>0&&!(u.moved&&u.acted)).length;
 if(left)log(`⏭️ Ending turn with ${left} hero(es) still able to act.`,"sys");
 enemyTurn()};
$("skillBtn").onclick=()=>{if(sel&&sel.cd<=0&&!sel.acted&&!busy&&!over){
 mode=mode==="skill"?"move":"skill";sfx("select");
 if(mode==="skill")log(`✨ ${sel.name}: ${sel.skill} — click a target.`,"magic");render()}};
$("waitBtn").onclick=()=>{if(sel&&!busy&&!over){sfx("click");
 log(`⏳ ${sel.name} waits.`);sel.moved=sel.acted=true;sel=null;render()}};
$("novaBtn").onclick=()=>{audio();nova()};
$("muteBtn").onclick=()=>{muted=!muted;$("muteBtn").textContent=muted?"🔇":"🔊";
 if(!muted)sfx("click")};
document.querySelectorAll("[data-diff]").forEach(btn=>btn.onclick=()=>{
 diff=+btn.dataset.diff;audio();sfx("click");
 document.querySelectorAll("[data-diff]").forEach(x=>x.classList.toggle("on",x===btn));
 $("overlay").style.display="none";reset();
 log("Difficulty: "+btn.textContent.trim()+". Good luck!","sys");
 banner("ROUND 1","Slay the Brute 👿!")});
document.addEventListener("keydown",e=>{if(over||busy)return;audio();
 const k=e.key.toLowerCase();
 if(k>="1"&&k<="4"){const h=units.filter(u=>u.side==="hero"&&u.hp>0)[+k-1];
  if(h)select(h)}
 else if(k==="q")$("skillBtn").click();
 else if(k==="n")nova();
 else if(k==="m")$("muteBtn").click();
 else if(k===" "){e.preventDefault();$("endBtn").click()}
 else if(k==="escape"){mode="move";sel=null;render()}
 else if(k==="r")$("restartBtn").click();
 else if(k==="tab"){e.preventDefault();
  const h=units.filter(u=>u.side==="hero"&&u.hp>0&&!(u.moved&&u.acted));
  if(h.length)select(h[(h.indexOf(sel)+1)%h.length])}});
reset();

export {};
