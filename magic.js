// All geometry is centered at (0, 0). Keep runes as paths for offline use.
const magic = (() => {
  const rings = document.getElementById('rings');
  const sigil = document.getElementById('sigil');
  const effects = document.getElementById('effects');
  const glyphs = [
    'M-4 6V-6L4 0-4 3', 'M-4-6 4 6M4-6-4 6', 'M0 6V-6M-4 0 0-6 4 0',
    'M-4-6 4-2-4 2 4 6', 'M0-6 4 0 0 6-4 0Z', 'M-4-6V4L4-4V6',
    'M-4 6V-6L4-2-4 0 4 6', 'M0-6V6M-4-5 0 0 4-5'
  ];
  const repeat = (n, draw) => Array.from({length:n}, (_,i) =>
    '<g transform="rotate(' + i*360/n + ')">' + draw(i) + '</g>').join('');
  const orbit = (r, width=1, dash='none') =>
    '<circle r="'+r+'" stroke-width="'+width+'" stroke-dasharray="'+dash+'"/>';
  const gem = `<path fill="#101a4e" stroke="url(#gold)" stroke-width="2" d="M0-198 14-165 0-141-14-165Z"/>
    <path fill="currentColor" stroke="white" d="M0-188 8-165 0-150-8-165Z"/>
    <path fill="#fff" opacity=".8" stroke="none" d="M0-188V-165H-8Z"/>
    <path fill="#2444bf" stroke="none" d="M0-150V-165H8Z"/>`;
  const colors = ['#64eaff','#65ffcf','#bc96ff','#ff99cf','#ffda71','#98faff'];
  let previousLevel;
  function evolve(level) {
    if (level === previousLevel) return;
    previousLevel = level;
    const color = colors[(level-1) % colors.length];
    sigil.style.setProperty('--ice', color);
    // Unlock one layer at a time, then grow a new crown of stars every six levels.
    const layers = [
      repeat(8, () => '<path d="M-18-121Q0-176 18-121L0-135Z" fill="currentColor" fill-opacity=".22"/>'),
      repeat(4, () => '<g transform="rotate(45) scale(.94)">'+gem+'</g>'),
      '<g class="wheel reverse" stroke="#ffdb87">'+repeat(12, () => '<path d="M-9-175 0-195 9-175M0-172V-186"/><circle cy="-195" r="2" fill="white"/>')+'</g>',
      repeat(8, () => '<path stroke="#fff4b9" d="M0-140Q-52-122-66-176Q-42-158 0-140ZM0-140Q52-122 66-176Q42-158 0-140Z"/>'),
      '<g class="wheel">'+orbit(193,1,'36 8 2 8')+repeat(16, () => '<path fill="currentColor" d="M0-200 4-193 0-186-4-193Z"/>')+'</g>'
    ];
    const crown = level > 6 ? repeat(6 + Math.floor((level-1)/6)%13, () =>
      '<path fill="#fffbc1" stroke="none" d="M0-215 3-204 10-202 3-200 0-190-3-200-10-202-3-204Z"/>') : '';
    rings.innerHTML = `<svg viewBox="-205 -205 410 410" fill="none" color="${color}" stroke="currentColor">
      <defs>
        <linearGradient id="gold" x2="0%" y2="100%">
          <stop stop-color="#fff7ca"/><stop offset=".5" stop-color="#ffbb54"/><stop offset="1" stop-color="#fff2ad"/>
        </linearGradient>
        <radialGradient id="aura">
          <stop offset=".5" stop-color="#061136" stop-opacity=".3"/>
          <stop offset=".83" stop-color="${color}" stop-opacity=".2"/>
          <stop offset="1" stop-color="${color}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <circle r="204" fill="url(#aura)" stroke="none"/>
      <g class="shine">
        ${orbit(179,1.4)}${orbit(174,2)}${orbit(153,1.5)}${orbit(148)}
        <g class="wheel">
          ${repeat(48, i => '<path transform="translate(0 -163)" stroke-width="1.5" d="'+glyphs[i%8]+'"/>')}
        </g>
        <g class="wheel reverse" stroke-width="1.4">
          ${repeat(3, i => '<path transform="rotate('+i*30+')" d="M0-149 149 0 0 149-149 0Z"/>')}
        </g>
        ${orbit(111,1.5)}${orbit(106,2,'1.6 5.34')}
        ${layers.slice(0,level-1).join('')}
      </g>
      <g stroke="url(#gold)">
        ${orbit(100,1.3)}${orbit(183,1,'62 10')}
        ${repeat(8, () => '<g transform="rotate(22.5)"><path fill="#ffe79b" d="M0-190 4-182 0-174-4-182Z"/></g>')}
      </g>
      <g class="shine">${repeat(4, () => gem)}</g>
      <g class="wheel">${crown}</g>
    </svg>`;
  }
  function light(parent, className, size) {
    const el = document.createElement('i');
    el.className = className;
    el.style.width = el.style.height = size+'px';
    parent.append(el);
    return el.style;
  }
  for (let i=0; i<56; i++) {
    const style = light(document.getElementById('dust'), '', 1+Math.random()*2);
    style.left = Math.random()*98+'%';
    style.top = Math.random()*110+'%';
    style.animationDelay = -Math.random()*8+'s';
  }
  let clear;
  function stop() {
    clearTimeout(clear);
    sigil.classList.remove('cast','bonus');
    effects.replaceChildren();
  }
  function flash(kind) {
    stop();
    if (document.body.classList.contains('reduced')) return;
    const big = kind !== 'step';
    const label = document.createElement('b');
    label.textContent = {step:'+10 XP', level:'LEVEL UP!', goal:'ごほうび解放！', claim:'GET!'}[kind];
    effects.innerHTML = '<i class="wave"></i>';
    effects.append(label);
    for (let i=0; i<(big ? 62 : 25); i++) {
      const style = light(effects, 'particle', 2+Math.random()*4);
      style.setProperty('--angle', Math.random()*360+'deg');
      style.setProperty('--distance', -(42+Math.random()*31)+'cqw');
      style.animationDelay = Math.random()*.24+'s';
      if (i%2) style.color = big ? '#ffca58' : 'var(--ice)';
    }
    void sigil.offsetWidth;
    sigil.classList.add('cast');
    sigil.classList.toggle('bonus', big);
    clear = setTimeout(stop, 1400);
  }

  // A soft fundamental and a short, bright overtone for each struck bell.
  const melodies = {
    level: [60,64,67,72,76,79,84], goal: [67,71,74,79,83],
    claim: [76,79,84,88,91], step: [60,64,67,72]
  };
  let audio, master, request = 0, last = -1, lastTap = 0;
  const error = document.getElementById('sound-error');

  // iOS can leave the old context interrupted or its clock frozen after locking.
  // Reopen it on the next user gesture, never on a background event.
  function release() {
    request++;
    const old = audio;
    audio = master = null;
    last = -1;
    if (old && old.state !== 'closed') old.close().catch(()=>{});
  }
  window.addEventListener('pagehide', release);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) release();
  });

  function volume(value) {
    if (!value) {
      release();
      error.hidden = true;
    } else if (master) {
      master.gain.setTargetAtTime(value/100, audio.currentTime, .015);
    }
  }

  async function play(kind, value, step=0) {
    if (!value) return;
    // A stalled clock would otherwise suppress every later tap as a double tap.
    const stalled = audio?.state === 'running' && audio.currentTime === last && performance.now()-lastTap > 300;
    if (stalled || audio?.state === 'closed' || audio?.state === 'interrupted') release();
    const id = ++request;
    const failed = () => {
      if (id !== request) return;
      release();
      error.hidden = false;
    };
    let timeout;
    try {
      if (!audio) {
        audio = new (window.AudioContext || window.webkitAudioContext)();
        master = audio.createGain();
        master.gain.value = value/100;
        master.connect(audio.destination);
      }
      if (audio.state !== 'running') {
        // Safari may keep resume() pending during an interruption.
        timeout = setTimeout(failed, 1500);
        await audio.resume();
        if (id !== request) return;
        if (audio.state !== 'running') return failed();
        last = -1;
      }
      error.hidden = true;
      const now = audio.currentTime;
      if (kind==='step' && now-last < .09) return;
      last = now;
      lastTap = performance.now();
      const root = melodies.step[step];
      const notes = kind==='step' ? [root,root+12] : melodies[kind];
      notes.forEach((note,i) => {
        const start = now + i*(kind==='claim' ? .062 : .088);
        const hz = 440 * 2**((note-69)/12);
        const tail = i===notes.length-1 ? .95 : .45;
        bell(hz, start, .14, tail);
        bell(hz*2.002, start, .043, .24);
      });
      if (kind!=='step') bell(kind==='goal'?196:130.81,now,.17,1.35);
    } catch {
      failed();
    } finally {
      clearTimeout(timeout);
    }
  }
  function bell(hz, start, gain, tail) {
    const tone = audio.createOscillator();
    const envelope = audio.createGain();
    tone.frequency.value = hz;
    envelope.gain.setValueAtTime(0,start);
    envelope.gain.linearRampToValueAtTime(gain,start+.012);
    envelope.gain.exponentialRampToValueAtTime(.0001,start+tail);
    tone.connect(envelope).connect(master);
    tone.start(start);
    tone.stop(start+tail);
  }
  return {evolve, flash, stop, play, volume, release};
})();
