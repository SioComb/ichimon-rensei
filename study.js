const get = id => document.getElementById(id);
const key = 'ichimon-rensei-v1';
const clock = new Intl.DateTimeFormat('sv-SE', {
  timeZone:'Asia/Tokyo', year:'numeric', month:'2-digit', day:'2-digit'
});
const day = () => clock.format(new Date());
const ideas = { tea:'好きな飲み物', video:'好きな動画を1本', break:'気兼ねなく5分休憩', snack:'おやつタイム' };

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

const saved = load('', []);
let entries = Array.isArray(saved) ? saved.filter(x=>typeof x==='string') : [];
let date = day();
const today = () => entries.filter(x=>x===date).length;
const old = load('-mission', {});
// Older versions stored a preset key and a claim date, without a round offset.
const mission = {
  date,
  target: Number.isInteger(old.target) && old.target>=1 && old.target<=999 ? old.target : 3,
  name: (typeof old.name==='string' && old.name.trim().slice(0,48)) ||
        (Object.hasOwn(ideas, old.prize) ? ideas[old.prize] : ideas.tea),
  claimed: old.claimedOn===date || (old.date===date && old.claimed===true),
  start: old.date===date && Number.isInteger(old.start) ? Math.max(0,Math.min(old.start,today())) :
         old.claimedOn===date ? today() : 0
};
function saveMission() { save('-mission', JSON.stringify(mission)); }
if (old.claimedOn===date) saveMission();
function record() { save('', JSON.stringify(entries)); }
const progress = () => today()-mission.start;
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
  get('reset').disabled = !count && !mission.claimed;
  const done = mission.claimed;
  const ready = earned();
  const value = done ? mission.target : Math.min(progress(),mission.target);
  get('prize').textContent = mission.name;
  get('mission-title').textContent = done ? '受け取り済み' : ready ? 'ごほうび解放！' : '今回のごほうび';
  get('mission').classList.toggle('earned',ready);
  get('progress').max = mission.target;
  get('progress').value = value;
  get('goaltext').textContent = value+' / '+mission.target+' 問';
  get('claim').hidden = !ready;
  get('again').hidden = !done;
  get('edit').hidden = done;
}

function greeting() {
  note(mission.claimed ? '次のごほうび、何にする？' :
       earned() ? 'ごほうび、受け取ってや！' :
       today() ? 'おかえり。続きからいこか。' : 'やる気は後でええ。まず1問！');
}
function checkDay() {
  if (date===day()) return;
  date = day();
  Object.assign(mission, {date, start:0, claimed:false});
  saveMission();
  draw();
  greeting();
  if (get('editor').open) updateEditor();
}
function watchMidnight() {
  checkDay();
  const dayMs = 86400000;
  setTimeout(watchMidnight, dayMs - (Date.now()+9*3600000)%dayMs + 100);
}
window.addEventListener('focus', checkDay);
document.addEventListener('visibilitychange', checkDay);
watchMidnight();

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
  if (sound) magic.play(kind,Number(volume.value),(entries.length+4)%5);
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
get('test-sound').onclick = () => {
  magic.release();
  play('step');
};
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
get('add').onclick = () => {
  checkDay();
  entries.push(date);
  record();
  draw();
  const levelUp = entries.length%5===0;
  const cleared = earned() && progress()===mission.target;
  const message = levelUp && cleared ? '進化＆ごほうび解放！' :
    levelUp ? '魔法陣が進化したで！' :
    cleared ? '達成！ 宝箱を開けよ！' :
    today()===1 ? '最初の1問がいちばん偉い！' :
    entries.length%5===4 ? 'あと1問で魔法陣が進化！' :
    praise[(entries.length-1)%praise.length];
  note('+10 XP！ '+message);
  celebrate(levelUp ? 'level' : cleared ? 'goal' : 'step');
};
get('undo').onclick = () => {
  checkDay();
  const index = entries.lastIndexOf(date);
  if (index<0) return;
  entries.splice(index,1);
  record();
  if (mission.start>today()) {
    mission.start = today();
    saveMission();
  }
  magic.stop();
  draw();
  note('直前の1問を取り消したで。');
};
get('claim').onclick = () => {
  checkDay();
  if (!earned()) return;
  mission.claimed = true;
  // Reserve the completed questions. Extra work goes toward the next round.
  mission.start += mission.target;
  saveMission();
  draw();
  note('ごほうび獲得！ ゆっくり楽しんでな。');
  celebrate('claim');
  get('again').focus();
};

const editor = get('editor');
const custom = get('custom');
const target = get('target');
for (const name of Object.values(ideas)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = name;
  get('ideas').append(button);
}
function updateEditor() {
  get('editor-title').textContent = mission.claimed ? '次のごほうびを設定' : 'ごほうびを設定';
  get('hint').textContent = progress() ? '今回の '+progress()+' 問はそのまま引き継ぐで。' : '設定したら、次の1問からスタート！';
  custom.setCustomValidity(custom.value.trim() ? '' : 'ごほうびを入力してね。');
  for (const b of get('ideas').children) b.setAttribute('aria-pressed',b.textContent===custom.value.trim());
  for (const b of get('goals').children) b.setAttribute('aria-pressed',parseInt(b.textContent,10)===target.valueAsNumber);
}
for (const b of get('goals').children) b.onclick = () => { target.value=parseInt(b.textContent,10); updateEditor(); };
for (const b of get('ideas').children) b.onclick = () => { custom.value=b.textContent; updateEditor(); };
target.oninput = custom.oninput = updateEditor;
get('edit').onclick = get('again').onclick = () => {
  checkDay();
  custom.value = mission.name;
  target.value = mission.target;
  updateEditor();
  editor.showModal();
};
get('reward-form').onsubmit = event => {
  event.preventDefault();
  checkDay();
  if (!custom.value.trim() || !target.validity.valid) return;
  mission.name = custom.value.trim();
  mission.target = target.valueAsNumber;
  mission.claimed = false;
  saveMission();
  editor.close();
  draw();
  if (earned()) {
    note('目標達成！ ごほうび解放や！');
    celebrate('goal');
  } else note('あと'+(mission.target-progress())+'問でごほうびやで！');
  get('add').focus();
};

for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();
get('settings').onclick = () => get('options').showModal();
get('reset').onclick = () => get('confirm').showModal();
get('erase').onclick = () => {
  get('confirm').close();
  get('options').close();
  entries = [];
  mission.start = 0;
  mission.claimed = false;
  record();
  saveMission();
  magic.stop();
  draw();
  note('リセットしたで。また1問からいこか。');
  get('add').focus();
};
draw();
greeting();
