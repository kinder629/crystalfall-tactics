// Crystalfall Tactics — main entry (TypeScript source of the game in index.html)
// Original turn-based tactics game. Open index.html in a desktop browser to play offline.
// This file contains the full game logic; it runs in the browser against the DOM in index.html.

"use strict";
const W=12,H=9,MAP=["....FF....W.",".F....~~.F..","..H.W.~~..H.","....W..F....",".F...CC...F.","....W..F....","..H.W.~~..H.",".F....~~.F..","....FF....W."];
const COST={".":1,F:2,H:2,C:1},ICON={F:"🌲",H:"⛰",W:"🧱","~":"🌊",C:"💎"};
let units=[],round=1,score=0,sel=null,mode="move",busy=false,over=false,diff=1,idSeq=1,spawned={};
const $=id=>document.getElementById(id),key=(x,y)=>x+","+y,dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
function mk(side,kind,name,icon,x,y,hp,move,range,atk,def,skill){return{id:idSeq++,side,kind,name,icon,x,y,hp,maxhp:Math.round(hp*(side==="enemy"?diff:1)),move,range,atk:Math.round(atk*(side==="enemy"?diff:1)),def,skill,cd:0,moved:false,acted:false,stun:0,burn:0,poison:0}}
function reset(){units=[];round=1;score=0;sel=null;mode="move";busy=false;over=false;spawned={};idSeq=1;
 units.push(mk("hero","knight","Knight","🛡",1,4,30,3,1,8,3,"Shield Bash: 5 dmg + stun"));
 units.push(mk("hero","archer","Archer","🏹",0,2,20,4,4,7,1,"Piercing Shot: range 5, 8 dmg"));
 units.push(mk("hero","mage","Mage","🔮",0,6,18,3,3,9,0,"Fireball: 3x3, 6 dmg + burn"));
 units.push(mk("hero","cleric","Cleric","✨",0,4,22,4,3,5,1,"Mend: heal ally 9"));
 units.push(mk("enemy","goblin","Goblin","👺",10,2,14,5,1,6,0,""));
 units.push(mk("enemy","goblin","Goblin","👺",10,6,14,5,1,6,0,""));
 units.push(mk("enemy","orc","Orc","👹",9,4,24,3,1,8,2,""));
 units.push(mk("enemy","orc","Orc","👹",11,4,24,3,1,8,2,""));
 units.push(mk("enemy","cultist","Cultist","🧙",11,1,16,3,4,7,0,""));
 units.push(mk("enemy","brute","Brute (Boss)","👹",10,4,40,2,1,11,3,""));
 units.forEach(u=>u.hp=u.maxhp);$("log").innerHTML="";log("Kill the Brute before round 12 ends!");render()}
function log(s){$("log").innerHTML+=s+"<br>";$("log").scrollTop=1e9}
function at(x,y){return units.find(u=>u.hp>0&&u.x===x&&u.y===y)}
function terrain(x,y){return MAP[y][x]}
function reachable(u){let seen={[key(u.x,u.y)]:0},q=[[u.x,u.y,0]],out={};
 while(q.length){let[x,y,c]=q.shift();for(let[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){let nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=W||ny>=H)continue;let t=terrain(nx,ny);if(!(t in COST)||at(nx,ny))continue;let nc=c+COST[t];if(nc>u.move||(seen[key(nx,ny)]!==undefined&&seen[key(nx,ny)]<=nc))continue;seen[key(nx,ny)]=nc;out[key(nx,ny)]=nc;q.push([nx,ny,nc])}}return out}
function los(a,b){let steps=Math.max(Math.abs(b.x-a.x),Math.abs(b.y-a.y));for(let i=1;i<steps;i++){let x=Math.round(a.x+(b.x-a.x)*i/steps),y=Math.round(a.y+(b.y-a.y)*i/steps);if(terrain(x,y)==="W")return false}return true}
function rangeOf(u){return u.range+(terrain(u.x,u.y)==="H"&&u.range>1?1:0)}
function canHit(a,b,range){return dist(a,b)<=range&&(range<=1||los(a,b))}
function preview(a,b,base){let hit=85-(terrain(b.x,b.y)==="F"?20:0)+(terrain(a.x,a.y)==="H"?10:0);hit=Math.max(50,Math.min(95,hit));
 let dmg=Math.max(1,(base||a.atk)+(terrain(a.x,a.y)==="H"&&a.range>1?1:0)-b.def-(terrain(b.x,b.y)==="F"?2:0));return{hit,dmg}}
function damage(src,tgt,base,label){let p=preview(src,tgt,base);if(Math.random()*100>p.hit){log(`${src.name} misses ${tgt.name} (${p.hit}%)`);float(tgt,"MISS");return false}
 let dmg=p.dmg,crit=Math.random()<.1;if(crit)dmg=Math.round(dmg*1.5);tgt.hp-=dmg;float(tgt,"-"+dmg+(crit?" CRIT":""));
 log(`${src.name} ${label||"hits"} ${tgt.name} for ${dmg}${crit?" CRITICAL":""}.`);
 if(tgt.hp<=0){tgt.hp=0;log(`💀 ${tgt.name} falls!`);if(src.side==="hero")score+=tgt.kind==="brute"?300:50}checkEnd();return true}
function float(u,s){setTimeout(()=>{let c=document.querySelector(`[data-x="${u.x}"][data-y="${u.y}"]`);if(c){let f=document.createElement("span");f.className="float";f.textContent=s;c.appendChild(f)}},30)}
function checkEnd(){if(over)return;let brute=units.find(u=>u.kind==="brute");
 if(brute&&brute.hp<=0)return end(true);if(!units.some(u=>u.side==="hero"&&u.hp>0))return end(false);if(round>12)return end(false)}
function end(win){over=true;busy=false;if(win)score+=Math.max(0,(13-round)*25)+units.filter(u=>u.side==="hero").reduce((s,u)=>s+Math.max(0,u.hp),0);
 try{let best=+localStorage.getItem("crystalfall-best")||0;if(score>best)localStorage.setItem("crystalfall-best",score)}catch(e){}
 $("overlay").style.display="flex";$("overlay").innerHTML=`<div class="card"><h1>${win?"🏆 Victory!":"💀 Defeat"}</h1><p>${win?"The Brute has fallen.":"The crystal fades..."}</p><p>Score: <b>${score}</b> · Rounds: ${Math.min(round,12)}</p><button class="primary" style="font-size:20px" onclick="document.getElementById('overlay').style.display='none';reset()">▶ Play Again</button></div>`;render()}
function select(u){sel=u;mode="move";render()}
function finishAction(u){u.acted=true;if(u.moved||true){}mode="move";if(sel===u&&u.moved)sel=null;render()}
function useSkill(target,x,y){let u=sel;if(!u||u.cd>0||u.acted)return;
 if(u.kind==="knight"){if(!target||target.side!=="enemy"||dist(u,target)>1)return log("Shield Bash: click an adjacent enemy.");damage(u,target,5,"bashes");if(target.hp>0)target.stun=1}
 else if(u.kind==="archer"){if(!target||target.side!=="enemy"||!canHit(u,target,5))return log("Piercing Shot: click an enemy within 5.");damage(u,target,8,"pierces")}
 else if(u.kind==="mage"){if(dist(u,{x,y})>3)return log("Fireball: click a tile within 3.");log("🔥 Fireball!");units.filter(t=>t.hp>0&&Math.abs(t.x-x)<=1&&Math.abs(t.y-y)<=1).forEach(t=>{damage(u,t,6,"burns");if(t.hp>0)t.burn=2})}
 else if(u.kind==="cleric"){if(!target||target.side!=="hero"||dist(u,target)>3)return log("Mend: click an ally within 3.");target.hp=Math.min(target.maxhp,target.hp+9);target.burn=target.poison=0;float(target,"+9");log(`✨ Cleric heals ${target.name} +9.`)}
 u.cd=u.kind==="mage"?4:u.kind==="cleric"?2:3;finishAction(u)}
function clickCell(x,y){if(busy||over)return;let t=at(x,y);
 if(mode==="skill"&&sel)return useSkill(t,x,y);
 if(t&&t.side==="hero"){if(t.acted&&t.moved)return log(t.name+" is done this turn.");return select(t)}
 if(!sel)return log("Select a blue hero first.");
 if(t&&t.side==="enemy"){if(sel.acted)return log(sel.name+" already acted.");if(!canHit(sel,t,rangeOf(sel)))return log("Out of range or blocked by a wall.");damage(sel,t);if(sel.kind==="cultist"){}return finishAction(sel)}
 if(!sel.moved&&reachable(sel)[key(x,y)]!==undefined){sel.x=x;sel.y=y;sel.moved=true;log(`${sel.name} moves.`);if(sel.acted)sel=null;return render()}
 log("Cannot move there.")}
async function enemyTurn(){if(over)return;busy=true;sel=null;render();log("— Enemy turn —");
 for(let u of units.filter(u=>u.side==="enemy"&&u.hp>0)){if(over)break;await sleep(420);if(u.hp<=0)continue;
  if(u.stun>0){u.stun--;log(u.name+" is stunned.");continue}
  aiAct(u);render();checkEnd()}
 if(over)return;round++;startRound()}
function aiAct(u){let heroes=units.filter(h=>h.side==="hero"&&h.hp>0);if(!heroes.length)return;
 let spots=[[u.x,u.y],...Object.keys(reachable(u)).map(k=>k.split(",").map(Number))],best=null;
 for(let[x,y]of spots){let ghost={...u,x,y};for(let h of heroes){if(canHit(ghost,h,rangeOf(ghost))){let p=preview(ghost,h);
   let s=p.dmg*p.hit/100+(h.hp<=p.dmg?12:0)+(h.kind==="cleric"||h.kind==="mage"?3:0)+(terrain(x,y)==="F"||terrain(x,y)==="H"?1:0)-(u.kind==="cultist"&&dist(ghost,h)<3?4:0);
   if(!best||s>best.s)best={s,x,y,h}}}}
 if(best){u.x=best.x;u.y=best.y;
  if(u.kind==="brute"&&heroes.filter(h=>dist(u,h)<=1).length>=2&&u.cd<=0){u.cd=3;heroes.filter(h=>dist(u,h)<=1).forEach(h=>damage(u,h,7,"smashes"))}
  else{let hit=damage(u,best.h);if(hit&&u.kind==="cultist"&&best.h.hp>0)best.h.poison=2}return}
 let target=heroes.sort((a,b)=>dist(u,a)-dist(u,b))[0];
 let opts=spots.sort((a,b)=>(Math.abs(a[0]-target.x)+Math.abs(a[1]-target.y))-(Math.abs(b[0]-target.x)+Math.abs(b[1]-target.y)));
 if(opts.length){u.x=opts[0][0];u.y=opts[0][1];log(u.name+" advances.")}}
function startRound(){busy=false;mode="move";
 for(let u of units.filter(u=>u.hp>0)){u.moved=u.acted=false;if(u.cd>0)u.cd--;
  if(u.burn>0){u.hp-=3;u.burn--;log(`🔥 ${u.name} burns -3.`)}if(u.poison>0){u.hp-=2;u.poison--;log(`☠ ${u.name} poison -2.`)}
  if(u.side==="hero"&&terrain(u.x,u.y)==="C"&&u.hp>0){u.hp=Math.min(u.maxhp,u.hp+4);log(`💎 ${u.name} +4 HP.`)}}
 units=units.filter(u=>u.hp>0||u.kind==="brute");
 if(round===4&&!spawned[4]){spawned[4]=1;spawn("goblin",11,0);spawn("goblin",11,8)}
 if(round===7&&!spawned[7]){spawned[7]=1;spawn("orc",11,3);spawn("cultist",11,5)}
 log(`— Round ${round} —`);checkEnd();render()}
function spawn(kind,x,y){if(at(x,y)){log("Reinforcements delayed.");return}
 let s={goblin:["Goblin","👺",14,5,1,6,0],orc:["Orc","👹",24,3,1,8,2],cultist:["Cultist","🧙",16,3,4,7,0]}[kind];
 let u=mk("enemy",kind,s[0],s[1],x,y,s[2],s[3],s[4],s[5],s[6],"");u.hp=u.maxhp;units.push(u);log("⚠ Enemy reinforcement: "+s[0])}
function sleep(ms){return new Promise(r=>setTimeout(r,ms))}
function render(){$("status").textContent=over?"Game over":`Round ${Math.min(round,12)}/12 · ${busy?"Enemy turn":"Your turn"}`;$("score").textContent="Score "+score;
 $("endBtn").disabled=busy||over;$("skillBtn").disabled=busy||over||!sel||sel.acted||sel.cd>0;$("waitBtn").disabled=busy||over||!sel;
 let moves=sel&&!sel.moved&&!busy?reachable(sel):{};
 let b=$("board");b.innerHTML="";
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let t=terrain(x,y),c=document.createElement("div");c.className="cell "+(t==="~"?"R":t);c.dataset.x=x;c.dataset.y=y;
  c.title={F:"Forest",H:"High ground",W:"Wall","~":"River",C:"Crystal"}[t]||"Plain";
  if(moves[key(x,y)]!==undefined)c.classList.add("move");
  if(mode==="skill"&&sel&&dist(sel,{x,y})<=(sel.kind==="archer"?5:3))c.classList.add("skillrange");
  c.innerHTML=ICON[t]?`<span style="opacity:.55">${ICON[t]}</span>`:"";
  let u=at(x,y);if(u){let d=document.createElement("div");d.className="unit "+u.side+(u.kind==="brute"?" brute":"")+((u.acted&&u.moved&&u.side==="hero")?" done":"")+(sel===u?" sel":"");
   d.innerHTML=`<span>${u.icon}</span><span class="hp"><i style="width:${100*u.hp/u.maxhp}%"></i></span>`;
   d.title=`${u.name} HP ${u.hp}/${u.maxhp} ATK ${u.atk} DEF ${u.def} Range ${rangeOf(u)}`+(sel&&u.side==="enemy"?` · Hit ${preview(sel,u).hit}% Dmg ${preview(sel,u).dmg}`:"");
   c.innerHTML="";c.appendChild(d)}
  c.onclick=()=>clickCell(x,y);b.appendChild(c)}
 if(sel){$("selName").textContent=`${sel.icon} ${sel.name} · HP ${sel.hp}/${sel.maxhp}`;
  $("selInfo").innerHTML=`Move ${sel.move} · Range ${rangeOf(sel)} · ATK ${sel.atk} · DEF ${sel.def}<br>Skill: ${sel.skill} ${sel.cd>0?`(cooldown ${sel.cd})`:"(ready)"}<br>${sel.moved?"Moved ✓":"Can move"} · ${sel.acted?"Acted ✓":"Can act"}${mode==="skill"?"<br><b>Click a target for the skill.</b>":""}`}
 else{$("selName").textContent=busy?"Enemy turn…":"Select a hero";$("selInfo").textContent="Click a blue hero. Blue tiles = move. Hover an enemy to see hit chance and damage. Kill the Brute 👹 before round 12 ends!"}}
$("startBtn").onclick=()=>{$("overlay").style.display="none";reset()};
$("restartBtn").onclick=()=>{$("overlay").style.display="none";reset()};
$("endBtn").onclick=()=>{if(busy||over)return;let left=units.filter(u=>u.side==="hero"&&u.hp>0&&!(u.moved&&u.acted)).length;
 if(left)log(left+" hero(es) had actions left.");enemyTurn()};
$("skillBtn").onclick=()=>{if(sel&&sel.cd<=0&&!sel.acted){mode="skill";render()}};
$("waitBtn").onclick=()=>{if(sel){sel.moved=sel.acted=true;sel=null;render()}};
document.querySelectorAll("[data-diff]").forEach(b=>b.onclick=()=>{diff=+b.dataset.diff;$("overlay").style.display="none";reset();log("Difficulty set. Good luck!")});
document.addEventListener("keydown",e=>{if(over||busy)return;
 if(e.key>="1"&&e.key<="4"){let h=units.filter(u=>u.side==="hero"&&u.hp>0)[+e.key-1];if(h)select(h)}
 else if(e.key==="q"||e.key==="Q")$("skillBtn").click();
 else if(e.key===" "){e.preventDefault();$("endBtn").click()}
 else if(e.key==="Escape"){mode="move";sel=null;render()}
 else if(e.key==="r"||e.key==="R")$("restartBtn").click();
 else if(e.key==="Tab"){e.preventDefault();let h=units.filter(u=>u.side==="hero"&&u.hp>0&&!(u.moved&&u.acted));if(h.length)select(h[(h.indexOf(sel)+1)%h.length])}});
reset();

export {};
