const get = id => document.getElementById(id);
const key = 'ichimon-rensei-v1';
const clock = new Intl.DateTimeFormat('sv-SE', {
  timeZone:'Asia/Tokyo', year:'numeric', month:'2-digit', day:'2-digit'
});
const day = () => clock.format(new Date());
const ideas = Object.fromEntries(['tea','video','break','snack'].map((id,i)=>[id,Bandit.defaults[i]]));

function read(suffix, fallback) {
  try {
    const raw = localStorage.getItem(key + suffix);
    return raw === null ? fallback : raw;
  } catch {
    get('storage').hidden = false;
    return fallback;
  }
}
function load(suffix, fallback) {
  try { return JSON.parse(read(suffix,'null')) ?? fallback; }
  catch { return fallback; }
}
function save(suffix, value) {
  try { localStorage.setItem(key + suffix, value); }
  catch { get('storage').hidden = false; }
}

function readEntries() {
  const saved = load('', []);
  return Array.isArray(saved) ? saved.filter(x=>typeof x==='string') : [];
}
let entries = readEntries();
let date = day();
const today = () => entries.filter(x=>x===date).length;
function readMission(old) {
  const lab = Bandit.read(old.lab);
  // v12 spent only the target, leaving excess answers available for reclaims.
  // Recover the actual boundary without losing work done after that claim.
  const savedStart = old.date===date && Number.isSafeInteger(old.start) ? old.start :
                     old.claimedOn===date ? today() : 0;
  return {
    date,
    auto: old.auto===true,
    plan: old.auto && old.date===date ? old.plan : null,
    lab,
    target: Number.isInteger(old.target) && old.target>=1 && old.target<=999 ? old.target : 3,
    name: (typeof old.name==='string' && old.name.trim().slice(0,48)) ||
          (Object.hasOwn(ideas, old.prize) ? ideas[old.prize] : ideas.tea),
    claimed: old.claimedOn===date || (old.date===date && old.claimed===true),
    // Keep the saved boundary even when the user clears the experiment log.
    start: Math.max(savedStart, Bandit.claimedToday(lab,entries.length-today(),Date.now())),
    peak: old.date===date && Number.isSafeInteger(old.peak) ? Math.max(0,old.peak) : 0
  };
}
const previousMission = load('-mission', {});
let mission = readMission(previousMission);
function saveMission() { save('-mission', JSON.stringify(mission)); }
if (!previousMission.lab) Bandit.remember(mission.lab,mission.name);
if (mission.auto && previousMission.date!==date) startDay();
else if (previousMission.claimedOn===date) saveMission();
function record() { save('', JSON.stringify(entries)); }
const progress = () => Math.max(0,today()-mission.start);
function correctionHint() {
  const missing = mission.start-today();
  return missing>0 ? '次の'+missing+'問は受け取り済みの分なので、進捗には入りません。' : '';
}
const earned = () => !mission.claimed && progress()>=mission.target;
const note = text => { get('note').textContent = text; };

function draw() {
  const count = entries.length;
  const level = 1+Math.floor(count/5);
  get('today').textContent = today();
  get('xp').textContent = count*10;
  for (const stat of document.querySelectorAll(".stat")) stat.classList.toggle("large", count>=100);
  get('level').textContent = level;
  get('level').style.fontSize = level>=100 ? (level>=1000 ? '13cqw' : '18cqw') : '';
  get('next').textContent = '次まで '+(5-count%5)+' 問';
  [...get('pips').children].forEach((el,i)=>el.classList.toggle('lit',i<count%5));
  magic.evolve(level);
  get('undo').disabled = !today();
  get('reset').disabled = !count && !mission.claimed && !mission.start && !mission.peak && !mission.lab.trials.length;
  const done = mission.claimed;
  const ready = earned();
  const value = done ? mission.target : Math.min(progress(),mission.target);
  get('prize').textContent = mission.name;
  get('mission-title').textContent = done ? '受け取り済み' : ready ? 'ごほうび解放！' : '今回のごほうび';
  get('mission').classList.toggle('earned',ready);
  get('progress').max = mission.target;
  get('progress').value = value;
  get('goaltext').textContent = value+' / '+mission.target+' 問';
  const hint = correctionHint();
  get('correction').textContent = hint;
  get('correction').hidden = !hint;
  get('claim').hidden = !ready;
  get('reward-actions').hidden = !done;
  get('again').hidden = !done;
  get('edit').hidden = done;
  positionEdit();
  drawModes();
}

function greeting() {
  note(mission.claimed ? '次のごほうび、何にする？' :
       earned() ? 'ごほうび、受け取ってや！' :
       today() ? 'おかえり。続きからいこか。' : 'やる気は後でええ。まず1問！');
}
function checkDay() {
  if (date===day()) {
    // Midnight can generate a plan while the previous day's break is pending.
    // Only revisit that untouched automatic plan, never an accepted goal.
    if (mission.plan?.pendingUntil<=Date.now() && !today() && !mission.peak) {
      nextPlan();
      saveMission();
      draw();
    }
    return;
  }
  endBurst();
  date = day();
  startDay();
  draw();
  greeting();
  if (get('editor').open) updateEditor();
  if (get('proposal').open) openProposal();
  if (get('lab').open) renderLab();
}
function watchMidnight() {
  checkDay();
  const dayMs = 86400000;
  setTimeout(watchMidnight, dayMs - (Date.now()+9*3600000)%dayMs + 100);
}
// An undo in another open tab must not overwrite a more recent claim.
function syncStudy() {
  if (!get('storage').hidden) return;
  endBurst();
  date = day();
  entries = readEntries();
  const saved = load('-mission', {});
  mission = readMission(saved);
  if (mission.auto && saved.date!==date) startDay();
  draw();
  greeting();
  if (get('editor').open) updateEditor();
  if (get('proposal').open) openProposal();
  if (get('lab').open) renderLab();
}
window.addEventListener('storage', event => {
  if (event.key===key || event.key===key+'-mission') syncStudy();
});
window.addEventListener('pageshow', event => {
  if (event.persisted) syncStudy();
});
window.addEventListener('focus', checkDay);

let sound = read('-sound','on')!=='off';
const volume = get('volume');
volume.value = read('-volume','60');
function updateSound() {
  const on = sound && Number(volume.value)>0;
  const button = get('sound');
  button.setAttribute('aria-pressed',on);
  button.querySelector('use').setAttribute('href',on?'#speaker':'#mute');
  button.title = on ? 'サウンドをオフにする' : 'サウンドをオンにする';
  const test = get('test-sound');
  test.disabled = !on;
  test.textContent = on ? '効果音をテスト' : 'サウンドはオフです';
  magic.volume(on ? Number(volume.value) : 0);
}
function play(kind) {
  if (sound) magic.play(kind,(entries.length+4)%5);
}
function celebrate(kind) {
  play(kind);
  magic.flash(kind);
}
get('sound').onclick = () => {
  sound = !sound || Number(volume.value)===0;
  if (sound && Number(volume.value)===0) {
    volume.value='60';
    save('-volume',volume.value);
  }
  save('-sound',sound?'on':'off');
  updateSound();
  play('step');
};
get('test-sound').onclick = () => play('test');
volume.oninput = () => {
  sound = Number(volume.value)>0;
  save('-sound',sound?'on':'off');
  save('-volume',volume.value);
  updateSound();
};
volume.onchange = () => play('step');
updateSound();
const reduce = get('reduce');
reduce.checked = read('-motion',matchMedia('(prefers-reduced-motion: reduce)').matches?'less':'full')==='less';
function updateMotion() {
  document.body.classList.toggle('reduced',reduce.checked);
  if (reduce.checked) magic.stop();
}
reduce.onchange = () => {
  save('-motion',reduce.checked?'less':'full');
  updateMotion();
};
updateMotion();

const praise = [
  'ええやん！ その調子やで。',
  '人間の学習を確認。えらい！',
  '解説まで読んだ？ それも力やで。',
  'その集中力、ええ感じや。',
  '褒めたら伸びる説、濃厚やな。',
  '強化学習、効いてきたんちゃう？',
  '今日の自分に拍手や！',
  'うちの人間、優秀すぎる。',
  'えらい。今のは記録しとくで。'
];
// Keep extra taps out of the ledger, reward state and sound queue. A deliberate
// batch can still be confirmed before the next action.
let lastTap = -Infinity;
let extra = 0;
const countExtra = get('count-extra');
function endBurst() {
  if (extra) greeting();
  extra = 0;
  lastTap = -Infinity;
  countExtra.hidden = true;
}
document.addEventListener('click', event=>{
  const action = event.target.closest('button');
  if (action && action!==get('add') && action!==countExtra) endBurst();
},true);
get('add').onkeydown = event=>{
  if (event.repeat && (event.key==='Enter' || event.key===' ')) event.preventDefault();
};
get('add').onclick = event => {
  checkDay();
  // Use input time, even if a level animation or sound delayed delivery.
  const now = event.timeStamp;
  if (now>=lastTap && now-lastTap<800) {
    lastTap = now;
    extra++;
    note('連打を1問に戻したで。');
    countExtra.textContent = '+'+extra+'問追加';
    countExtra.hidden = false;
    return;
  }
  endBurst();
  lastTap = now;
  addAnswers(1);
};
countExtra.onclick = () => {
  checkDay();
  if (!extra) return;
  const amount = extra;
  endBurst();
  addAnswers(amount);
  get('add').focus({preventScroll:true});
};
function addAnswers(amount) {
  const before = today();
  const high = Math.max(before,mission.peak);
  const previousHigh = entries.length + high - before;
  const now = Date.now();
  for (let i=0;i<amount;i++) {
    if (mission.auto && mission.claimed && before+i>=mission.peak) nextPlan();
    entries.push(date);
    Bandit.answer(mission.lab,entries.length,now);
  }
  record();
  saveMission();
  draw();
  if (before+amount<=high) {
    note(earned() ? '未受け取りのごほうびがあるで！' :
         today()===mission.start ? '受け取り済みの分が戻ったで。次からカウント！' :
         '取り消した'+amount+'問を記録し直したで。');
    celebrate('step');
    return;
  }
  const levelUp = Math.floor(entries.length/5)>Math.floor(previousHigh/5);
  const cleared = earned() && high<mission.start+mission.target;
  const message = levelUp && cleared ? '進化＆ごほうび解放！' :
    levelUp ? '魔法陣が進化したで！' :
    cleared ? '達成！ 宝箱を開けよ！' :
    today()===1 ? '最初の1問がいちばん偉い！' :
    entries.length%5===4 ? 'あと1問で魔法陣が進化！' :
    praise[(entries.length-1)%praise.length];
  note('+'+amount*10+' XP！ '+message);
  celebrate(levelUp ? 'level' : cleared ? 'goal' : 'step');
}
get('undo').onclick = () => {
  checkDay();
  const index = entries.lastIndexOf(date);
  if (index<0) return;
  // Remember the count before undo so re-entering it cannot replay a milestone.
  mission.peak = Math.max(mission.peak,today());
  Bandit.undo(mission.lab,entries.length);
  saveMission();
  entries.splice(index,1);
  record();
  magic.stop();
  magic.stopSound();
  draw();
  note('直前の1問を取り消したで。');
};
get('claim').onclick = () => {
  checkDay();
  if (!earned()) return;
  const now = Date.now();
  const previousTotal = entries.length-today();
  const highWater = previousTotal + Math.max(today(),mission.peak);
  Bandit.claim(mission.lab,mission,situation(),highWater,now);
  mission.claimed = true;
  mission.start = Bandit.claimedToday(mission.lab,previousTotal,now);
  saveMission();
  draw();
  note('ごほうび獲得！ ゆっくり楽しんでな。');
  celebrate('claim');
  get('again').focus({preventScroll:true});
};

const editor = get('editor');
const custom = get('custom');
const target = get('target');
const manualInterval = get('manual-interval');
manualInterval.oninput = () => {
  target.value = manualInterval.value;
  updateEditor();
};
function rewardGroups(lab) {
  return lab.custom.length ? {...Bandit.groups,'自作':lab.custom.slice().reverse()} : Bandit.groups;
}
function showCategories() {
  const groups = Object.entries(rewardGroups(mission.lab));
  const categories = get('categories');
  categories.replaceChildren();
  function select(index) {
    setPressed(categories,index);
    get('ideas').replaceChildren(...groups[index][1].map(name=>button(name,()=>{
      custom.value = name;
      updateEditor();
    })));
    updateEditor();
  }
  groups.forEach(([title],i)=>categories.append(button(title,()=>select(i))));
  select(Math.max(0,groups.findIndex(([,names])=>names.includes(custom.value))));
}
function updateEditor() {
  get('editor-title').textContent = mission.claimed ? '次のごほうびを設定' : 'ごほうびを設定';
  get('hint').textContent = correctionHint() || (progress()
    ? '今回の '+progress()+' 問はそのまま引き継ぐで。'
    : '設定したら、次の1問からスタート！');
  manualInterval.value = target.value || 1;
  manualInterval.setAttribute('aria-valuetext',manualInterval.value+'問ごと');
  custom.setCustomValidity(custom.value.trim() ? '' : 'ごほうびを入力してね。');
  for (const b of get('ideas').children) b.setAttribute('aria-pressed',b.textContent===custom.value.trim());
  for (const b of get('goals').children) b.setAttribute('aria-pressed',parseInt(b.textContent,10)===target.valueAsNumber);
}
for (const b of get('goals').children) b.onclick = () => { target.value=parseInt(b.textContent,10); updateEditor(); };
target.oninput = custom.oninput = updateEditor;
get('edit').onclick = get('again').onclick = () => {
  if (mission.auto) openProposal();
  else openManual();
};
get('manual').onclick = openManual;
function openManual() {
  checkDay();
  custom.value = mission.name;
  target.value = mission.target;
  showCategories();
  editor.showModal();
  editor.scrollTop = 0;
}
get('reward-form').onsubmit = event => {
  event.preventDefault();
  checkDay();
  if (!custom.value.trim() || !target.validity.valid) return;
  const wasEarned = earned();
  mission.name = custom.value.trim();
  mission.target = target.valueAsNumber;
  mission.claimed = false;
  mission.auto = false;
  mission.plan = null;
  Bandit.remember(mission.lab,mission.name);
  editor.close();
  commitGoal(wasEarned);
};

for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();
get('settings').onclick = () => get('options').showModal();
get('reset').onclick = () => get('confirm').showModal();
get('erase').onclick = () => {
  get('confirm').close();
  get('options').close();
  entries = [];
  mission.lab = Bandit.read();
  mission.auto = false;
  mission.plan = null;
  mission.start = 0;
  mission.peak = 0;
  mission.claimed = false;
  record();
  saveMission();
  magic.stop();
  magic.stopSound();
  draw();
  note('リセットしたで。また1問からいこか。');
  get('add').focus();
};

// All learning state lives in the same local record as the reward it describes.
function situation(mood=0, now=Date.now()) {
  const count = today();
  const previousDay = count ? null : entries.at(-1);
  return Bandit.context(mission.lab, count, previousDay, now, mood);
}
function applyPlan(plan) {
  mission.auto = true;
  mission.plan = plan;
  mission.target = plan.target;
  mission.name = plan.name;
  mission.claimed = false;
}
function nextPlan() {
  applyPlan(Bandit.suggest(mission.lab,situation(),Date.now()));
}
function startDay() {
  Object.assign(mission, {date,start:0,peak:0,claimed:false,plan:null});
  if (mission.auto) {
    nextPlan();
    const last = mission.lab.trials.at(-1);
    if (last?.rest && !last.back && Number.isFinite(last.restAt) && Date.now()<Bandit.deadline(last)) {
      mission.plan.pendingUntil = Bandit.deadline(last);
    }
  }
  saveMission();
}

function button(label, action) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.onclick = action;
  return b;
}
function element(tag, text, className) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (className) el.className = className;
  return el;
}
function setPressed(parent, value) {
  [...parent.children].forEach((b,i)=>b.setAttribute('aria-pressed',i===value));
}
function addRating(parent, t) {
  parent.replaceChildren();
  ['いまいち','ふつう','最高！'].forEach((text,i)=>{
    parent.append(button(text,()=>{
      t.rating = t.rating===i/2 ? null : i/2;
      setPressed(parent, t.rating==null ? -1 : i);
      saveMission();
      if (get('lab').open) {
        renderAnalysis();
        renderFeedback();
      } else {
        note(t.rating==null ? '評価を取り消したで。' : '覚えたで！ 次の参考にするな。');
      }
    }));
  });
  setPressed(parent,t.rating==null ? -1 : t.rating*2);
}
// The same feedback controls stay inline on desktop and open on demand on phones.
const reviewPanel = get('review-panel');
const compactScreen = matchMedia('(max-width: 740px)');
get('review').onclick = () => {
  checkDay();
  if (!get('feedback').hidden) reviewPanel.showModal();
};
function positionEdit() {
  const edit = get('edit');
  const below = compactScreen.matches && !mission.claimed && !earned() && !mission.plan;
  if (below===(edit.parentElement===get('mission'))) return;
  if (below) get('claim').before(edit);
  else get('mission-title').after(edit);
  edit.querySelector('span').textContent = below ? 'ごほうびを変更' : '変更';
}
function positionControls() {
  positionEdit();
  if (compactScreen.matches) {
    get('sound').before(get('undo'));
    get('review-body').append(get('feedback'));
  } else {
    reviewPanel.close();
    get('storage').before(get('undo'));
    get('claim').before(get('feedback'));
  }
}
positionControls();
compactScreen.addEventListener('change',positionControls);
function renderFeedback() {
  const t = mission.lab.trials.at(-1);
  const visible = mission.claimed && t;
  get('feedback').hidden = !visible;
  get('review').hidden = !visible;
  if (!visible) {
    reviewPanel.close();
    return;
  }
  get('review-name').textContent = t.name;
  addRating(get('rating'), t);
  get('intent').hidden = !!t.back;
  get('rest').setAttribute('aria-pressed',!!t.rest);
  get('finish').setAttribute('aria-pressed',!!t.finished);
  updateIntent(t);
}
function updateIntent(t) {
  const resting = t.rest && !t.back && !Bandit.longBreak(t,Date.now());
  get('review').textContent = t.finished ? '本日終了' : resting ? '休憩中' : '評価・休憩';
  get('intent-note').textContent = t.finished ? '今日はお疲れさま！ 再開率には含めへんで。' :
    t.back ? 'おかえり！ 再開を記録したで。' :
    Bandit.longBreak(t,Date.now()) ? '休憩から60分経ったで。次の提案の参考にするな。' :
    t.rest && Number.isFinite(t.restAt) ? '休憩から60分以内の次の1問を再開として記録するで。今日は終わりなら「今日はここまで」を選んでな。' :
    t.rest ? 'この休憩は、戻らなくても集計に含めへんで。' :
    mission.auto ? '次の1問で新しい目標を自動設定します。' : '';
}
function drawModes() {
  get('auto').setAttribute('aria-pressed',mission.auto);
  get('manual').setAttribute('aria-pressed',!mission.auto);
  get('again').textContent = mission.auto ? '次の提案を見る' : '次のごほうびを設定';
  const reason = get('decision');
  reason.hidden = !mission.plan || mission.claimed;
  if (!reason.hidden) {
    get('decision-method').textContent = ' · '+mission.plan.strategy;
    get('decision-text').textContent = mission.plan.reason;
  } else {
    reason.open = false;
    get('decision-text').textContent = '';
  }
  updateBreakTip();
  renderFeedback();
}
function updateBreakTip() {
  get('break-tip').hidden = mission.claimed || !situation().long;
}
// Time can cross the break or observation threshold with the page left open.
function refreshTiming() {
  if (document.hidden) return;
  checkDay();
  updateBreakTip();
  if (!get('feedback').hidden) updateIntent(mission.lab.trials.at(-1));
  if (proposal.open && suggestionPendingUntil<=Date.now()) refreshProposal();
  if (get('lab').open) {
    renderAnalysis();
    const recent = mission.lab.trials.slice(-10).reverse();
    [...get('trials').children].forEach((el,i)=>{
      el.querySelector('small').textContent = trialLabel(recent[i]);
    });
  }
}
setInterval(refreshTiming,30000);
document.addEventListener('visibilitychange',refreshTiming);
function pauseStudy(intent) {
  checkDay();
  const lab = mission.lab;
  const t = lab.trials.at(-1);
  const now = Date.now();
  let enabled = true;
  if (t && !t.back && (mission.claimed || now<Bandit.deadline(t))) {
    enabled = !mission.claimed || !t[intent];
    if (!t.rest && !t.finished) t.previousPause = lab.pause;
    t.rest = t.finished = false;
    t[intent] = enabled;
    if (t.rest) t.restAt = now;
    else delete t.restAt;
  }
  lab.pause = enabled ? now : t.previousPause || 0;
  saveMission();
  draw();
  note(!enabled ? '取り消したで。' : t?.finished ? 'お疲れさま！ 今日はここまでやね。' : '休憩も大事やで。続きはいつでも。');
}
get('rest').onclick = get('pause-now').onclick = () => pauseStudy('rest');
get('finish').onclick = () => pauseStudy('finished');

const proposal = get('proposal');
const interval = get('interval');
let draft, suggestion, mood, suggestionPendingUntil;
function refreshProposal(alternate=false) {
  const now = Date.now();
  const ctx = situation(mood,now);
  const last = draft.trials.at(-1);
  suggestionPendingUntil = last?.rest && !last.back && now<Bandit.deadline(last) ?
    Bandit.deadline(last) : Infinity;
  suggestion = Bandit.suggest(draft,ctx,now,Math.random,alternate ? suggestion : null);
  renderProposal();
}
function renderProposal() {
  setPressed(get('mood'),mood);
  setPressed(get('interval-mode'),draft.fixedInterval ? 1 : 0);
  interval.value = suggestion.target;
  interval.setAttribute('aria-valuetext',suggestion.target+'問ごと');
  get('interval-hint').textContent = draft.fixedInterval ?
    suggestion.target+'問ごと · 「これでいく」で次回以降も固定' :
    '自動で'+suggestion.target+'問ごと · つまみを動かすと固定';
  get('situation').textContent = Bandit.slots[suggestion.slot]+'の提案';
  get('strategy').textContent = suggestion.strategy;
  get('offer-count').textContent = suggestion.target+'問で';
  get('offer-prize').textContent = suggestion.name;
  get('reason').textContent = suggestion.reason;
  const left = mission.start + suggestion.target - today();
  get('proposal-hint').textContent = correctionHint() || (left<=0 ?
    '今の記録で達成済み。決定後すぐに受け取れます。' : progress() ?
    progress()+'問を引き継いで、あと'+left+'問。' : '次の1問からスタート。');
  get('another').disabled = Bandit.pool(draft).length<2;
}
// Keep the selected reward stable while the slider passes through intermediate values.
function fixInterval() {
  draft.fixedInterval = interval.valueAsNumber;
  suggestion.target = draft.fixedInterval;
  suggestion.reason = '調子が変わっても、この間隔でごほうびを出すで。';
  renderProposal();
}
interval.oninput = fixInterval;
get('fixed').onclick = fixInterval;
get('adaptive').onclick = () => {
  if (!draft.fixedInterval) return;
  draft.fixedInterval = null;
  refreshProposal();
};
function renderPool() {
  const box = get('candidates');
  box.replaceChildren();
  const enabled = Bandit.pool(draft);
  for (const [title,names] of Object.entries(rewardGroups(draft))) {
    const section = element('fieldset','');
    section.append(element('legend',title));
    for (const name of names) {
      const label = element('label','');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.value = name;
      input.checked = enabled.includes(name);
      input.onchange = () => {
        const inputs = [...box.querySelectorAll('input')];
        if (!inputs.some(i=>i.checked)) input.checked = true;
        draft.excluded = inputs.filter(i=>!i.checked).map(i=>i.value);
        refreshProposal();
      };
      label.append(input,document.createTextNode(name));
      section.append(label);
    }
    box.append(section);
  }
}
function openProposal() {
  checkDay();
  draft = Bandit.read(mission.lab);
  mood = 0;
  get('candidate').value = '';
  get('pool').open = false;
  renderPool();
  refreshProposal();
  if (!proposal.open) proposal.showModal();
  proposal.scrollTop = 0;
}
Bandit.moods.forEach((text,i)=>{
  get('mood').append(button(text,()=>{ mood=i; refreshProposal(); }));
});
get('new-candidate').onsubmit = event => {
  event.preventDefault();
  const name = get('candidate').value.trim();
  if (!name) return;
  Bandit.remember(draft,name);
  draft.excluded = draft.excluded.filter(n=>n!==name);
  get('candidate').value = '';
  renderPool();
  refreshProposal();
};
get('another').onclick = ()=>refreshProposal(true);
get('auto').onclick = openProposal;
get('accept').onclick = () => {
  if (date!==day()) { checkDay(); return; }
  if (suggestionPendingUntil<=Date.now()) { refreshProposal(); return; }
  const wasEarned = earned();
  mission.lab.fixedInterval = draft.fixedInterval;
  mission.lab.custom = draft.custom;
  mission.lab.excluded = draft.excluded;
  applyPlan(suggestion);
  proposal.close();
  commitGoal(wasEarned);
};
function commitGoal(wasEarned) {
  saveMission();
  draw();
  if (earned()) {
    note('目標達成！ ごほうび解放や！');
    if (!wasEarned) celebrate('goal');
  } else note('あと'+(mission.start+mission.target-today())+'問でごほうびやで！');
  get('add').focus();
}

// Experiment view. Recompute scores from the bounded history so an undo or
// changed rating also retracts its contribution to subsequent suggestions.
let group = 'name';
const percent = value => value===null ? '—' : value+'%';
function groupStats(rows,field) {
  const buckets = new Map();
  for (const t of rows) {
    if (t[field]===undefined) continue;
    if (!buckets.has(t[field])) buckets.set(t[field],[]);
    buckets.get(t[field]).push(t);
  }
  return [...buckets].map(([id,data])=>({id,...Bandit.summary(data)}));
}
function groupLabel(id) {
  if (group==='slot') return Bandit.slots[id];
  if (group==='mood') return Bandit.moods[id] || '未指定';
  return group==='target' ? id+'問' : id;
}
function describe(rows, plan) {
  const learned = rows.filter(t=>t.value!==null).length;
  if (learned<3) return 'あと'+(3-learned)+'件の評価か再開結果で、提案の学習を始めるで。';
  const ranked = groupStats(rows,'name').filter(r=>r.tracked>=2).sort((a,b)=>b.rate-a.rate);
  const best = ranked[0], last = ranked.at(-1);
  if (best && best.rate-last.rate>=25)
    return '「'+last.id+'」の後は再開率'+last.rate+'%。「'+best.id+'」の後は'+best.rate+'%やで。';
  const time = groupStats(rows,'slot').filter(r=>r.tracked>=2).sort((a,b)=>b.rate-a.rate)[0];
  if (time) return Bandit.slots[time.id]+'の再開率は'+time.rate+'%（'+time.returns+'/'+time.tracked+'回）。今なら「'+plan.name+'」はどうや？';
  return '評価と再開の記録から、今は「'+plan.name+'」がおすすめやで。';
}
function renderAnalysis() {
  const now = Date.now(), lab = mission.lab;
  const rows = Bandit.results(lab,now);
  const stats = Bandit.summary(rows);
  const plan = Bandit.suggest({...lab,epsilon:0},situation(),now);
  get('sample-count').textContent = '受け取り '+stats.total+'回';
  get('finding').textContent = describe(rows,plan);
  get('spacing-label').textContent = lab.fixedInterval ? '固定間隔' : '推奨間隔';
  get('spacing').textContent = plan.target+'問';
  get('return-rate').textContent = percent(stats.rate);
  get('satisfaction').textContent = percent(stats.satisfaction);
  const list = get('analysis');
  list.replaceChildren();
  for (const b of get('grouping').children) b.setAttribute('aria-pressed',b.dataset.group===group);
  const groups = groupStats(rows,group);
  groups.sort((a,b)=>group==='name' ? b.total-a.total : a.id-b.id);
  for (const r of groups) {
    const article = element('article','');
    const line = element('div','','row');
    line.append(element('span',groupLabel(r.id)),element('strong','再開 '+percent(r.rate)));
    article.append(line);
    if (r.tracked) {
      const bar = element('progress','');
      bar.max = r.tracked;
      bar.value = r.returns;
      bar.setAttribute('aria-label',groupLabel(r.id)+'の再開率');
      article.append(bar);
    }
    const resumed = r.tracked ? r.returns+'/'+r.tracked+'回' : '—';
    article.append(element('small','受取 '+r.total+'回　再開 '+resumed+'　満足度 '+percent(r.satisfaction)));
    list.append(article);
  }
  if (!rows.length) list.append(element('p','最初のごほうびを受け取ると、ここに記録が並びます。手動のごほうびも対象です。'));
}
function trialLabel(t) {
  const time = new Date(t.at).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
  const status = t.finished ? '今日はここまで' : t.back ? '再開' :
    t.replaced ? '集計外' : Bandit.longBreak(t,Date.now()) ? '長い休憩（60分以内の再開なし）' :
    t.rest ? (Number.isFinite(t.restAt) ? '休憩中' : '旧版の休憩・集計外') :
    Date.now()<Bandit.deadline(t) ? '観察中' : '30分以内の再開なし';
  return time+'　'+t.strategy+' · '+status;
}
function renderLab() {
  renderAnalysis();
  const lab = mission.lab;
  get('epsilon').value = lab.epsilon;
  get('epsilon-value').textContent = lab.epsilon+'%';
  const trials = get('trials');
  trials.replaceChildren();
  get('forget').disabled = !lab.trials.length && !lab.times.length;
  get('history').hidden = !lab.trials.length;
  for (const t of lab.trials.slice(-10).reverse()) {
    const article = element('article','');
    article.append(element('strong',t.target+'問　'+t.name),element('small',trialLabel(t)));
    const buttons = element('div','','choices');
    addRating(buttons,t);
    article.append(buttons);
    trials.append(article);
  }
}
get('report').onclick = () => {
  checkDay();
  renderLab();
  get('lab').showModal();
  get('lab').scrollTop = 0;
};
for (const b of get('grouping').children) b.onclick = () => { group=b.dataset.group; renderAnalysis(); };
get('epsilon').oninput = event => {
  mission.lab.epsilon = Number(event.target.value);
  get('epsilon-value').textContent = mission.lab.epsilon+'%';
  saveMission();
};
get('forget').onclick = () => get('forget-confirm').showModal();
get('forget-yes').onclick = () => {
  const lab = mission.lab;
  lab.trials = [];
  lab.times = [];
  lab.pause = 0;
  mission.plan = null;
  saveMission();
  get('forget-confirm').close();
  renderLab();
  draw();
};

watchMidnight();
draw();
greeting();

// An installed web app can stay alive across deployments. Offer an update
// on return without interrupting a session or clearing local storage.
if (/^https?:$/.test(location.protocol) && document.querySelector('link[rel="manifest"]')) {
  const version = Number(document.querySelector('meta[name="app-version"]').content);
  const status = get('version-label');
  const check = get('check-version');
  const update = get('new-version');
  let checkedAt = -Infinity;
  let latest = version;
  get('version-panel').hidden = false;
  status.textContent = '一問錬成 v'+version;
  function install() {
    if (!get('storage').hidden) {
      status.textContent = '記録を保存できないため更新を見送りました。';
      return;
    }
    const url = new URL(location.href);
    url.searchParams.set('v',latest);
    location.replace(url.href);
  }
  async function checkVersion(manual=false) {
    if (document.hidden || check.disabled || latest>version) return;
    if (!manual && Date.now()-checkedAt<300000) return;
    checkedAt = Date.now();
    check.disabled = true;
    const timeout = new AbortController();
    const timer = setTimeout(()=>timeout.abort(),8000);
    try {
      const response = await fetch('./index.html?check='+checkedAt,{cache:'no-store',signal:timeout.signal});
      if (!response.ok) throw Error();
      const match = (await response.text()).match(/<meta name="app-version" content="(\d+)"/);
      if (!match) throw Error();
      if (Number(match[1])>version) {
        latest = Number(match[1]);
        status.textContent = '新版 v'+latest+' があります';
        check.textContent = '新版に更新';
        update.hidden = false;
      } else if (manual) status.textContent = 'v'+version+' は最新版です';
    } catch {
      if (manual) status.textContent = '更新を確認できませんでした。';
    } finally {
      clearTimeout(timer);
      check.disabled = false;
    }
  }
  update.onclick = install;
  check.onclick = ()=>latest>version ? install() : checkVersion(true);
  window.addEventListener('pageshow',()=>checkVersion());
  document.addEventListener('visibilitychange',()=>checkVersion());
}
