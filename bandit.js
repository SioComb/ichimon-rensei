// Local, contextual ε-greedy bandit. The action is a (reward, question count) pair.
const Bandit = (() => {
  const minute = 60000;
  const windowMs = 30*minute;
  const restWindowMs = 60*minute;
  const dayIndex = now => Math.floor((now+9*60*minute)/86400000);
  const slots = ['朝','昼','夕方','夜'];
  const moods = ['いつも通り','元気','疲れぎみ'];
  const slot = now => {
    const h = new Date(now+9*60*minute).getUTCHours();
    return h<5 || h>=21 ? 3 : h<12 ? 0 : h<17 ? 1 : 2;
  };
  // Keep the original four in order for saves that still use preset keys.
  const groups = {
    '定番': ['好きな飲み物','好きな動画を1本','気兼ねなく5分休憩','おやつタイム'],
    'ひと息': ['好きな曲を1曲','目を閉じて1分','のびのびストレッチ','外で深呼吸'],
    '遊び': ['マンガを1話','ゲームを1戦','推しの写真を眺める','5分だけ落書き'],
    'おいしい': ['チョコをひとかけ','アイスを食べる','とっておきの紅茶','好きな果物をひと皿'],
    '締め': ['今日はもう寝る','ゆっくりお風呂','映画を1本','趣味に30分没頭'],
    'SNS': ['SNSを5分見る','SNSを10分見る','友だちに返信','勉強記録を投稿']
  };
  const defaults = Object.values(groups).flat();
  const validName = name => typeof name==='string' && name.trim() && name.length<=48;
  function read(data) {
    const list = value => Array.isArray(value) ? value : [];
    const custom = [...new Set(list(data?.custom).filter(validName))];
    const excluded = list(data?.excluded).filter(validName);
    // Respect a previously curated shortlist. End-of-day ideas are opt-in.
    if (data?.catalogSize!==defaults.length) {
      const previous = defaults.slice(0,data?.catalogSize || 4);
      const curated = excluded.some(name=>!groups['締め'].includes(name)) ||
        previous.some(name=>groups['締め'].includes(name) && !excluded.includes(name));
      const added = defaults.slice(previous.length);
      excluded.push(...added.filter(name=>!custom.includes(name) && (curated || groups['締め'].includes(name))));
    }
    const savedCustom = custom.filter(name=>!defaults.includes(name)).slice(-12);
    return {
      catalogSize: defaults.length,
      fixedInterval: Number.isInteger(data?.fixedInterval) && data.fixedInterval>=1 && data.fixedInterval<=10
        ? data.fixedInterval : null,
      trials: list(data?.trials).filter(t=>validName(t?.name) && Number.isFinite(t.at) &&
        Number.isInteger(t.target) && t.target>0 && t.target<=999).slice(-200).map(t=>({
          ...t, rating:[0,.5,1].includes(t.rating) ? t.rating : null
        })),
      times: list(data?.times).filter(t=>Number.isFinite(t?.at) && Number.isInteger(t.n)).slice(-500),
      custom: savedCustom,
      excluded: [...new Set(excluded)].filter(name=>defaults.includes(name) || savedCustom.includes(name)),
      epsilon: Number.isInteger(data?.epsilon) && data.epsilon>=0 && data.epsilon<=50 ? data.epsilon : 15,
      pause: Number.isFinite(data?.pause) ? data.pause : 0
    };
  }
  function pool(lab) {
    const all = [...new Set([...defaults,...lab.custom])];
    const on = all.filter(name=>!lab.excluded.includes(name));
    return on.length ? on : all;
  }
  function remember(lab,name) {
    if (defaults.includes(name)) return;
    lab.custom = [...lab.custom.filter(n=>n!==name),name].slice(-12);
    lab.excluded = lab.excluded.filter(n=>defaults.includes(n) || lab.custom.includes(n));
  }

  function context(lab, today, previousDay, now, mood=0) {
    const gaps = [];
    let first = now;
    for (let i=lab.times.length-1; i>=0; --i) {
      const t = lab.times[i].at;
      if (t<=lab.pause || first-t>15*minute || t>first || dayIndex(t)!==dayIndex(now)) break;
      if (i<lab.times.length-1 && first-t>=3000) gaps.unshift(first-t);
      first = t;
    }
    const long = now-first>=25*minute;
    const recent = gaps.slice(-5);
    const slow = recent.length>=3 && recent.at(-1) >
      1.6*recent.slice(0,-1).reduce((sum,x)=>sum+x,0)/(recent.length-1);
    const gapDays = dayIndex(now) - Date.parse(previousDay)/86400000;
    let state = 'normal', base = 3, reason = 'まずは無理のない量で試そか。';
    if (!today) {
      state = gapDays>=3 ? 'return' : 'start';
      base = 1;
      reason = state==='return' ? '久しぶりやな。復帰の1問にごほうびや！' : '今日の最初は小さく始めよ。';
    } else if (long || mood===2) {
      state = 'rest'; base = 1;
      reason = long ? '25分以上続いたで。先にひと休みしよか。' : '疲れてる日は短めに。今すぐ休んでもええで。';
    } else if (slow) {
      state = 'slow'; base = 2;
      reason = '直近の1問は少し長めやったな。小刻みにいこ。';
    } else if (recent.length>=2 || mood===1) {
      state = 'steady'; base = 5;
      reason = '調子がええ時は、少し長めにいこか。';
    }
    return {slot:slot(now), mood, state, base, reason, long, slow};
  }

  function deadline(t) {
    return t.rest && Number.isFinite(t.restAt) ? t.restAt+restWindowMs : t.at+windowMs;
  }
  function outcome(t, now) {
    if (t.finished || t.replaced) return null;
    if (t.back) return 1;
    // Older versions stopped recording returns after 30 minutes. Missing
    // answers from those breaks cannot tell us whether the hour elapsed.
    if (t.rest && !Number.isFinite(t.restAt)) return null;
    return now<deadline(t) ? null : 0;
  }
  function longBreak(t, now) {
    return !!t?.rest && outcome(t,now)===0;
  }
  function score(t, now) {
    const back = outcome(t,now);
    if (![0,.5,1].includes(t.rating)) return back;
    return back===null ? t.rating : .55*back + .45*t.rating;
  }
  function results(lab, now) {
    return lab.trials.map(t=>({...t, result:outcome(t,now), value:score(t,now)}));
  }

  // Pool sparse observations across similar arms. Two neutral observations
  // shrink small samples; matching time, mood and study pace carry more weight.
  function estimate(rows, ctx, name, target) {
    let points = 1, weight = 2;
    for (const t of rows) {
      const sameName = t.name===name, sameTarget = t.target===target;
      if (!sameName && !sameTarget) continue;
      const similarity = 1 + (t.slot===ctx.slot) + (t.mood===ctx.mood) + (t.state===ctx.state);
      const w = similarity * (sameName && sameTarget ? 1 : sameName ? .35 : .22);
      points += t.value*w;
      weight += w;
    }
    return points/weight;
  }
  function suggest(lab, ctx, now, random=Math.random, avoid=null) {
    const rows = results(lab,now).filter(t=>t.value!==null);
    const trained = rows.length>=3;
    const last = lab.trials.at(-1);
    const available = pool(lab);
    // Diversify the next automatic choice even on cold start or exploration.
    // Explicit alternatives and one-item pools remain available.
    const rotate = !avoid && longBreak(last,now) && available.length>1 && available.includes(last.name);
    const names = rotate ? available.filter(name=>name!==last.name) : available;
    const base = ctx.base;
    const safe = ctx.mood===2 || ctx.long || ctx.state==='start' || ctx.state==='return';
    const targets = lab.fixedInterval ? [lab.fixedInterval] :
      !trained || safe ? [base] : ctx.slow ? [2,1] : [base,1,2,3,5];
    const arms = [];
    const tried = new Set(lab.trials.map(t=>t.name));
    for (const name of names) {
      for (const target of new Set(targets)) {
        const bias = (target===base ? .08 : 0) +
          (!trained && !tried.has(name) ? .05 : 0) +
          (name===defaults[2] && (ctx.long || ctx.mood===2 || ctx.slow) ? .16 : 0);
        const value = (trained ? estimate(rows,ctx,name,target) : .5) + bias;
        arms.push({name,target,value});
      }
    }
    arms.sort((a,b)=>b.value-a.value);
    const explore = !avoid && trained && arms.length>1 && random()<lab.epsilon/100;
    let chosen = explore ? arms[1+Math.floor(random()*(arms.length-1))] : arms[0];
    if (avoid) {
      // Cycle through each reward once, using its highest-scoring interval.
      const order = [...new Set(arms.map(a=>a.name))];
      const next = order[(order.indexOf(avoid.name)+1)%order.length];
      chosen = arms.find(a=>a.name===next);
    }
    const strategy = avoid ? '別の候補' : !trained ? '初期ルール' : explore ? '探索' : '活用';
    const {name,target} = chosen;
    const same = rows.filter(t=>t.name===name);
    let reason = lab.fixedInterval ? '間隔は'+target+'問ごとに固定中。ごほうびはルーンが選ぶで。' : ctx.reason;
    if (rotate) reason = '前の休憩は長めやったな。今回は別のごほうびを試そか。';
    else if (explore) reason = 'いつもと違う組み合わせも試してみよか。';
    else if (trained && !safe && !ctx.slow) reason = '今の時間帯や調子に近い記録を重視したで。';
    if (same.length && trained) {
      const {rate,tracked} = summary(same);
      if (rate!==null) reason += ' このごほうびの再開率は'+rate+'%（過去'+tracked+'回）。';
    }
    return {name,target,strategy,reason,state:ctx.state,mood:ctx.mood,slot:ctx.slot};
  }

  function claim(lab, mission, ctx, count, now) {
    const prev = lab.trials.at(-1);
    if (prev && !prev.back && now<deadline(prev)) prev.replaced = true;
    const {name,target,auto,plan} = mission;
    const t = {at:now, n:count, name, target, slot:ctx.slot,
      mood:plan?.mood ?? null, state:plan?.state ?? ctx.state,
      strategy:auto ? plan?.strategy || 'おまかせ' : '手動'};
    lab.trials.push(t);
    if (lab.trials.length>200) lab.trials.shift();
    return t;
  }
  // A claim records the lifetime high-water count, including any answers
  // undone before the claim. Only subsequent answers can earn another reward.
  function claimedToday(lab, previousTotal, now) {
    const last = lab.trials.at(-1);
    if (!last || dayIndex(last.at)!==dayIndex(now) || !Number.isSafeInteger(last.n)) return 0;
    return Math.max(0,last.n-previousTotal);
  }
  function answer(lab, n, now) {
    lab.times.push({n,at:now});
    if (lab.times.length>500) lab.times.shift();
    const t = lab.trials.at(-1);
    if (t && !t.finished && !t.replaced && !t.back && n>t.n && now>=t.at && now<deadline(t)) {
      t.back = {n,at:now};
    }
  }
  function undo(lab,n) {
    if (lab.times.at(-1)?.n===n) lab.times.pop();
    for (const t of lab.trials) {
      if (t.back?.n!==n) continue;
      delete t.back;
      if (t!==lab.trials.at(-1)) t.replaced = true;
    }
  }
  function summary(rows) {
    const tracked = rows.filter(t=>t.result!==null);
    const rated = rows.filter(t=>Number.isFinite(t.rating));
    const returns = tracked.filter(t=>t.result===1).length;
    return {total:rows.length, tracked:tracked.length, returns,
      rate:tracked.length ? Math.round(100*returns/tracked.length) : null,
      satisfaction:rated.length ? Math.round(100*rated.reduce((sum,t)=>sum+t.rating,0)/rated.length) : null};
  }
  return {read, pool, deadline, longBreak, groups, defaults, remember, slots, moods, context, suggest, claim, claimedToday, answer, undo, results, summary};
})();
if (typeof module!=='undefined') module.exports = Bandit;
