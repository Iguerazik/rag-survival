const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');

test('V27.1: as 6 terceiras classes — só skills da própria classe, todas são lançadas e acertam (ou curam/buffam), sem NaN',async()=>{
 const A=await import(path.join(root,'authoritative-world.mjs'));const C=await import(path.join(root,'engine/core.mjs'));
 const cat=JSON.parse(fs.readFileSync(path.join(root,'online-skills.json'),'utf8'));
 const STAT={sword:{str:90,agi:60,vit:80,int:20,dex:50,luk:20},mage:{str:10,agi:40,vit:50,int:99,dex:80,luk:10},archer:{str:20,agi:70,vit:50,int:30,dex:99,luk:30},acolyte:{str:20,agi:40,vit:60,int:90,dex:60,luk:20},merchant:{str:90,agi:50,vit:80,int:20,dex:60,luk:30},thief:{str:70,agi:99,vit:50,int:10,dex:60,luk:40}};
 const problems=[];
 for(const [line,route] of Object.entries(cat.classes)){
  const cid=route[5],pool=cat.stages[5].flatMap(t=>cat.lines[line][t]||[]);
  const w0=A.makeWorld('orc','normal',[{id:'a',profile:{job:line,classId:cid,name:'T'},character:{base:99,stage:5,stats:STAT[line]}}],{seed:1});
  const p0=w0.players.get('a');
  assert.equal(p0.stage,5,cid);
  assert.deepEqual([...p0.pool].sort(),[...pool].sort(),cid+': pool');
  for(const id of Object.keys(p0.skills))assert.ok(pool.includes(id),cid+': skill inicial de fora '+id);
  for(const id of pool){
   const def=cat.skills[id];if(def.boon||def.k==='passive')continue;
   if(def.req)assert.ok(pool.includes(def.req),cid+' '+id+' pede '+def.req);
   assert.ok(fs.existsSync(path.join(root,'assets/ro/skill-'+def.ic+'.png')),id+' ícone');
   const w=A.makeWorld('orc','normal',[{id:'a',profile:{job:line,classId:cid,name:'T'},character:{base:99,stage:5,stats:STAT[line]}},{id:'b',profile:{job:'sword',classId:'knight',name:'B'},character:{base:60,stage:1,stats:STAT.sword}}],{seed:5});
   const p=w.players.get('a'),ally=w.players.get('b');
   p.skills={};if(def.req)p.skills[def.req]=1;p.skills[id]=def.max;p.slots=[id];p.sp=p.maxSp=9999;
   w.mobs.length=0;for(let i=0;i<6;i++)C.testing.spawn(w,['orc_zombie','orc_skeleton'][i%2],{near:p});
   w.mobs.forEach((m,i)=>{m.x=p.x+Math.cos(i)*90;m.y=p.y+Math.sin(i)*70;m.hp=m.max=50000;});
   ally.x=p.x+40;ally.y=p.y;
   const seen=new Set();let casts=0,hits=0,heal=0;
   for(let t=0;t<60*7;t++){
    C.command(w,'a',{auto:true});C.command(w,'b',{});
    p.hp=p.max;ally.hp=Math.min(ally.hp,ally.max*.5);for(const m of w.mobs){m.hp=Math.max(m.hp,1000);m.contactAt=w.time+99;m.patternAt=w.time+99;}
    A.tickWorld(w,1/60);
    for(const e of w.events){if(seen.has(e.seq))continue;seen.add(e.seq);
     if(e.type==='skillCast'&&e.skill===id)casts++;if(e.type==='hit'&&e.by==='a'&&e.skill===id)hits++;if(e.type==='healed'&&e.by==='a')heal+=e.amount;}
   }
   const nan=[p,...w.mobs].some(o=>Object.values(o).some(v=>typeof v==='number'&&!Number.isFinite(v)));
   if(!casts)problems.push(cid+' '+id+': nunca lançada');
   else if(['melee','bolt','ball','area','zone','self','trap'].includes(def.k)&&!hits)problems.push(cid+' '+id+': sem dano');
   else if((def.k==='heal'||def.k==='healzone')&&!heal)problems.push(cid+' '+id+': não curou');
   else if(def.k==='buff'&&!p.buffs.has(id))problems.push(cid+' '+id+': buff não aplicado');
   if(nan)problems.push(cid+' '+id+': NaN');
  }
 }
 assert.deepEqual(problems,[]);
});

test('V27.1: skills da mesma 3ª classe com o mesmo desenho de ícone ganham variação de cor (icv)',()=>{
 const cat=JSON.parse(fs.readFileSync(path.join(root,'online-skills.json'),'utf8'));
 for(const [line,route] of Object.entries(cat.classes)){
  const pool=cat.stages[5].flatMap(t=>cat.lines[line][t]||[]).filter(id=>!cat.skills[id].boon&&cat.skills[id].k!=='passive');
  const keys=pool.map(id=>cat.skills[id].ic+'|'+(cat.skills[id].icv||0));
  assert.equal(new Set(keys).size,keys.length,route[5]+': ícones repetidos '+keys);
 }
 assert.match(fs.readFileSync(path.join(root,'game.js'),'utf8'),/function iconVariant\(ic,hue\)/);
});
