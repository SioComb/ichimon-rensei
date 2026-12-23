const test = require('node:test');
const assert = require('node:assert/strict');
const B = require('../bandit.js');
const now = Date.parse('2026-08-09T09:00:00+09:00');
const minute = 60000;
const [tea,video,rest] = B.defaults;
const empty = B.read();
const normal = B.context(empty,1,null,now);
const reward = {name:tea,target:3};
const plan = (lab,ctx=normal,rng=()=>.99)=>B.suggest(lab,ctx,now,rng);

test('JST, start of day, return after absence and fatigue',()=>{
  for (const [hour,index] of [[0,3],[5,0],[11,0],[12,1],[17,2],[21,3]]) {
    const ctx = B.context(empty,0,'2026-08-08',now+(hour-9)*60*minute);
    assert.equal(ctx.slot,index);
    assert.equal(ctx.state,'start');
    assert.equal(plan(empty,ctx).target,1);
  }
  assert.equal(B.context(empty,0,'2026-08-06',now).state,'return');
  assert.equal(plan(empty).target,3);
  assert.equal(plan(empty,B.context(empty,1,null,now,1)).target,5);
  const tired = plan(empty,B.context(empty,1,null,now,2));
  assert.equal(tired.name,rest);
  assert.equal(tired.target,1);
});

test('pace ignores gaps under 3s, idle time, deliberate pauses and yesterday',()=>{
  function pace(ago,at=now,pause=0) {
    const times = ago.map((m,n)=>({n,at:at-m*minute}));
    return B.context(B.read({times,pause}),4,null,at);
  }
  assert.equal(pace([3,2,1,0]).base,5);
  assert.equal(pace([5,4,3,0]).base,2);
  assert.equal(pace([.04,.03,.02,0]).base,3);
  assert.equal(pace([30,18,6,0]).long,true);
  assert.equal(pace([30,18,6,0],now,now-7*minute).long,false);
  assert.equal(pace([30,29,28,0]).long,false);
  assert.equal(pace([30,18,6,0],now-9*60*minute).long,false);
});

test('only new answers count, undo retracts return, ratings stay editable',()=>{
  const lab = B.read();
  const t = B.claim(lab,reward,normal,3,now);
  const result = (minutes=0)=>B.results(lab,now+minutes*minute)[0];
  B.answer(lab,3,now);
  assert.equal(result().value,null);
  assert.equal(result(30).value,0);
  B.answer(lab,4,now+minute);
  assert.equal(result(1).result,1);
  t.rating = 0;
  assert.equal(result(1).value,.55);
  B.undo(lab,4);
  assert.equal(result(1).result,null);
  t.rating = 1;
  assert.equal(result(1).value,1);
  B.answer(lab,4,now+30*minute);
  assert.equal(result(30).value,.45);
  assert.equal(lab.times.length,2);
});

test('intentional stops, legacy rest and superseded observations are not failures',()=>{
  const lab = B.read();
  const first = B.claim(lab,reward,normal,1,now);
  B.claim(lab,reward,normal,1,now).finished = true;
  B.answer(lab,2,now+minute);
  B.claim(lab,reward,normal,2,now+40*minute).rest = true;
  assert.equal(first.replaced,true);
  assert.equal(B.summary(B.results(lab,now+80*minute)).tracked,0);
  B.claim(lab,reward,normal,3,now+81*minute).rest = true;
  B.answer(lab,4,now+82*minute);
  assert.equal(B.summary(B.results(lab,now+90*minute)).rate,100);
});

test('cold start rotates untried rewards and alternatives visit each candidate',()=>{
  const lab = B.read();
  B.remember(lab,'ゲーム');
  lab.excluded = [video];
  B.claim(lab,reward,normal,1,now).rating = 1;
  let choice = plan(lab);
  assert.notEqual(choice.name,tea);
  assert.equal(choice.strategy,'初期ルール');
  const seen = new Set();
  for (let i=0;i<B.pool(lab).length;i++) {
    seen.add(choice.name);
    choice = B.suggest(lab,normal,now,Math.random,choice);
  }
  assert.deepEqual(seen,new Set(B.pool(lab)));
  assert(!seen.has(video));
});

test('ε-greedy learns the reward and interval, constrained on first question and fatigue',()=>{
  const lab = B.read();
  for (const [name,target,rating] of [[video,2,1],[tea,3,0],[video,3,0],[tea,2,0]]) {
    B.claim(lab,{name,target},normal,1,now).rating = rating;
  }
  const choice = plan(lab);
  assert.equal(choice.strategy,'活用');
  assert.equal(choice.name,video);
  assert.equal(choice.target,2);
  const other = plan(lab,normal,()=>0);
  assert.equal(other.strategy,'探索');
  assert(other.name!==video || other.target!==2);
  lab.epsilon = 0;
  assert.deepEqual(plan(lab,normal,()=>0),choice);
  for (const state of ['start','return']) {
    assert.equal(plan(lab,{...normal,state,base:1}).target,1);
  }
  assert.equal(plan(lab,B.context(lab,3,null,now,2)).target,1);
  lab.excluded = [video];
  assert.notEqual(plan(lab).name,video);
});

test('similar time slots receive more weight',()=>{
  const lab = B.read();
  for (const slot of [0,3]) {
    for (const name of [tea,video]) {
      B.claim(lab,{name,target:3},{...normal,slot},1,now).rating = +(slot===0 ? name===tea : name===video);
    }
  }
  assert.equal(plan(lab).name,tea);
  assert.equal(plan(lab,{...normal,slot:3}).name,video);
});

test('storage is bounded and accepts old or incomplete saves',()=>{
  assert.deepEqual(B.read({epsilon:-1,trials:[null,{}],custom:['']}),empty);
  const lab = B.read();
  for (let i=0;i<510;i++) {
    B.answer(lab,i,now);
    B.claim(lab,reward,normal,i,now);
    B.remember(lab,'お菓子'+i);
  }
  assert.equal(lab.times.length,500);
  assert.equal(lab.trials.length,200);
  assert.equal(lab.custom.length,12);
});

test('undo across two claims retracts the first return without inventing a failure',()=>{
  const lab = B.read();
  B.claim(lab,reward,normal,3,now);
  B.answer(lab,4,now+minute);
  B.claim(lab,{name:tea,target:1},normal,4,now+minute);
  B.undo(lab,4);
  B.answer(lab,4,now+2*minute);
  const results = B.results(lab,now+35*minute);
  assert.equal(results[0].result,null);
  assert.equal(results[1].result,0);
});

test('end-of-day presets are opt-in and long exclusion lists survive reload',()=>{
  const lab = B.read();
  assert.equal(new Set(B.defaults).size,24);
  for (const name of B.groups['締め']) assert(!B.pool(lab).includes(name));
  for (let i=0;i<12;i++) B.remember(lab,'手作り'+i);
  lab.excluded = [...B.defaults,...lab.custom.slice(0,-1)];
  assert.deepEqual(B.pool(B.read(JSON.parse(JSON.stringify(lab)))),['手作り11']);
  lab.excluded = [];
  assert.equal(B.pool(B.read(lab)).length,B.defaults.length+12);
});

test('a curated legacy pool stays intact even when a custom reward becomes a preset',()=>{
  const name = B.groups['遊び'][0];
  const lab = B.read({excluded:B.groups['定番'].slice(1),custom:[name,'ねる！']});
  assert.deepEqual(B.pool(lab),[tea,name,'ねる！']);
  assert.deepEqual(lab.custom,['ねる！']);
  assert.deepEqual(B.read(lab),lab);
});

function startRest(lab, start=now, at=start) {
  const trial = B.claim(lab,reward,normal,3,at);
  trial.rest = true;
  trial.restAt = start;
  return trial;
}

test('rest window runs from the button, persists, and ends at exactly 60 minutes',()=>{
  const lab = B.read();
  startRest(lab,now,now-10*minute);
  const end = now+60*minute;
  const saved = B.read(JSON.parse(JSON.stringify(lab)));
  assert.equal(B.results(saved,end-1)[0].result,null);
  B.answer(saved,4,end-1);
  assert.equal(B.results(saved,end)[0].result,1);
  B.undo(saved,4);
  B.answer(saved,4,end);
  assert.equal(B.results(saved,end)[0].result,0);
  assert.equal(B.results(saved,end)[0].value,0);
  saved.trials[0].rating = 1;
  assert.equal(B.results(saved,end)[0].value,.45);
});

test('a fresh reward during rest supersedes it, while a past timeout stays scored',()=>{
  for (const [minutes,result] of [[45,null],[61,0]]) {
    const lab = B.read();
    startRest(lab);
    B.claim(lab,reward,normal,3,now+minutes*minute);
    assert.equal(B.results(lab,now+120*minute)[0].result,result);
  }
});

test('one long break rotates even a top choice, including exploration and cold start',()=>{
  for (const prior of [0,5]) {
    const lab = B.read();
    for (let i=0;i<prior;i++) B.claim(lab,reward,normal,3,now-90*minute).rating = 1;
    assert.equal(plan(lab).name,tea);
    startRest(lab,now-70*minute);
    for (const rng of [()=>0,()=>.99]) {
      assert.notEqual(plan(lab,normal,rng).name,tea);
    }
    lab.excluded = B.defaults.filter(name=>name!==tea);
    assert.equal(plan(lab).name,tea);
  }
});

test('long breaks change learned preference after rotation expires',()=>{
  const lab = B.read();
  lab.excluded = B.defaults.filter(n=>n!==tea && n!==video);
  for (let i=6;i>0;i--) startRest(lab,now-i*90*minute);
  B.claim(lab,{name:video,target:3},normal,3,now).finished = true;
  assert.equal(plan(lab).strategy,'活用');
  assert.equal(plan(lab).name,video);
  assert.equal(B.summary(B.results(lab,now)).tracked,6);
});

test('old breaks without a start timestamp and intentional stops remain exempt',()=>{
  const lab = B.read();
  B.claim(lab,reward,normal,3,now-300*minute).rest = true;
  startRest(lab,now-100*minute).finished = true;
  assert.equal(B.summary(B.results(B.read(lab),now)).tracked,0);
});

test('a saved interval overrides mood, day, fatigue, exploration and alternative choices',()=>{
  const contexts = [
    normal, B.context(empty,0,'2026-08-03',now), B.context(empty,3,null,now,1),
    B.context(empty,3,null,now,2), {...normal,long:true}, {...normal,slow:true}
  ];
  for (let fixedInterval=1;fixedInterval<=10;fixedInterval++) {
    const lab = B.read({fixedInterval});
    assert.equal(plan(lab).target,fixedInterval);
    for (let i=0;i<3;i++) B.claim(lab,reward,normal,i,now).rating = 1;
    const saved = B.read(JSON.parse(JSON.stringify(lab)));
    for (const ctx of contexts) {
      const choice = plan(saved,ctx);
      assert.equal(choice.target,fixedInterval);
      assert.equal(plan(saved,ctx,()=>0).target,fixedInterval);
      const other = B.suggest(saved,ctx,now,()=>0,choice);
      assert.notEqual(other.name,choice.name);
      assert.equal(other.target,fixedInterval);
    }
  }
});

test('adaptive intervals remain the default and reject invalid saved values',()=>{
  for (const fixedInterval of [undefined,null,0,-1,11,1.1,'4']) {
    const lab = B.read({fixedInterval});
    assert.equal(lab.fixedInterval,null);
    assert.equal(plan(lab,B.context(lab,0,null,now)).target,1);
    assert.equal(plan(lab,B.context(lab,4,null,now,1)).target,5);
  }
});

test('SNS is available with default settings and respects previous shortlists',()=>{
  const old = {catalogSize:20,excluded:[...B.groups['締め']]};
  const updated = B.read(old);
  assert.equal(B.groups.SNS.length,4);
  for (const name of B.groups.SNS) assert(B.pool(updated).includes(name));
  const shortlist = B.read({...old,excluded:[...old.excluded,tea]});
  for (const name of B.groups.SNS) assert(!B.pool(shortlist).includes(name));
  const chosen = B.groups.SNS[0];
  shortlist.excluded = B.defaults.filter(n=>n!==chosen);
  assert.equal(plan(B.read(shortlist)).name,chosen);
  const duplicate = B.read({...old,custom:[chosen]});
  assert.deepEqual(duplicate.custom,[]);
  assert.equal(B.pool(duplicate).filter(n=>n===chosen).length,1);
});

test('switching from 3 to 5 after claiming a batch starts at zero, including v12 saves',()=>{
  const lab = B.read();
  const prior = 56;
  B.claim(lab,reward,normal,prior+250,now);
  lab.fixedInterval = 5;
  const restored = B.read(JSON.parse(JSON.stringify(lab)));
  const start = B.claimedToday(restored,prior,now+minute);
  assert.equal(start,250);
  const goal = plan(restored).target;
  assert.equal(goal,5);
  assert.ok(254-start<goal);
  assert.equal(255-start,goal);
  B.claim(restored,{...reward,target:goal},normal,prior+255,now+2*minute);
  assert.equal(B.claimedToday(restored,prior,now+3*minute),255);
});

test('the claim boundary survives undo and expires at midnight in Japan',()=>{
  const lab = B.read();
  const midnight = Date.parse('2026-08-10T00:00:00+09:00');
  assert.equal(B.claimedToday(lab,10,now),0);
  B.claim(lab,reward,normal,18,midnight-1000);
  B.undo(lab,18);
  assert.equal(B.claimedToday(lab,10,midnight-1),8);
  assert.equal(B.claimedToday(lab,18,midnight),0);
  assert.equal(B.claimedToday(lab,10,midnight),0);
});
