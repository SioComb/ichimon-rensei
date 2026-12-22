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
  // Milestones persist independently of the repeating rune and colour cycles.
  function regalia(level) {
    const mirror = path => path + '<g transform="scale(-1 1)">'+path+'</g>';
    const ornaments = [];
    if (level>=10) ornaments.push(repeat(4, () => `
      <g transform="rotate(45)" stroke="url(#gold)" stroke-width="1.8">
        <path d="M0-249 8-219 30-214 0-183-30-214-8-219Z" fill="#192465"/>
        <path d="M0-242 5-216 21-213 5-209 0-193-5-209-21-213-5-216Z" stroke="white" fill="currentColor"/>
        <path d="M-38-204Q0-233 38-204M-38-204Q0-191 38-204"/>
      </g>`));
    if (level>=50) {
      const wing = `<g stroke="#ffe5a1" stroke-width="1.4" fill="url(#feather)">
        <path d="M168-74Q217-98 237-165Q240-93 178-47Z"/>
        <path d="M173-54Q221-75 247-128Q239-62 182-31Z"/>
        <path d="M180-36Q222-49 248-90Q242-43 183-13Z"/>
        <path d="M187-17Q221-31 239-51Q228-13 186 2Z"/>
        <path d="M182-4Q199-18 231-19Q208 5 181 14Z"/>
        <path d="M179-68Q194-63 213-92Q213-33 184-27Z" fill="#151c59"/>
        <path d="M192-52 206-74 201-48 192-40Z" fill="currentColor"/>
      </g>`;
      ornaments.push(mirror(wing));
      if (level>=500) ornaments.push(mirror('<g transform="scale(1 -1)">'+wing+'</g>'));
    }
    if (level>=100) ornaments.unshift(`<g stroke="#afcaff">
      ${repeat(2,()=>'<g transform="rotate(22)"><ellipse rx="243" ry="151"/><circle cx="243" r="6" fill="url(#gold)"/></g>')}
      <g class="wheel reverse">${orbit(216,1,'1 7')}${repeat(5,()=>'<circle cy="-216" r="5" fill="#ffffdd"/>')}</g>
    </g>`);
    if (level>=500) ornaments.push(repeat(2,()=>`
      <g stroke="#ffefae" stroke-width="1.7" fill="#311957">
        <path d="M-113-181Q0-261 113-181Q0-235-113-181Z" fill="url(#gold)"/>
        ${mirror('<path d="M32-193 47-233 54-200 86-218 69-187Z"/><path d="M45-201 47-222 51-202Z" fill="white"/>')}
      </g>`));
    if (level>=999) {
      ornaments.unshift('<g class="wheel" stroke="none" fill="url(#gold)">'+
        repeat(60,i=>'<path opacity=".65" d="M-4-191 0-'+(i%2 ? 230 : 248)+' 4-191Z"/>')+'</g>');
      ornaments.push(repeat(2,()=>`<path stroke="#fff7c2" stroke-width="2" fill="url(#gold)"
        d="M0-253 12-226 34-222 12-212 0-185-12-212-34-222-12-226Z"/>
        <path fill="#812161" stroke="#fff" d="M0-241 7-222 0-204-7-222Z"/>`));
    }
    return ornaments.join('');
  }
  let previousLevel;
  function evolve(level) {
    if (level === previousLevel) return;
    previousLevel = level;
    const color = level>=999 ? ['#ffe184','#fffacd','#ffbf70'][(level-999)%3] : colors[(level-1) % colors.length];
    sigil.classList.toggle('winged',level>=50);
    sigil.classList.toggle('cosmic',level>=100);
    sigil.classList.toggle('celestial',level>=500);
    sigil.classList.toggle('divine',level>=999);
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
        <linearGradient id="feather" x2="70%" y2="85%">
          <stop stop-color="#fff"/><stop offset=".37" stop-color="#fff7ce"/>
          <stop offset=".7" stop-color="${color}"/><stop offset="1" stop-color="#422daa"/>
        </linearGradient>
        <radialGradient id="aura">
          <stop offset=".5" stop-color="#061136" stop-opacity=".3"/>
          <stop offset=".83" stop-color="${color}" stop-opacity=".2"/>
          <stop offset="1" stop-color="${color}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <g class="shine">${regalia(level)}</g>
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

  // Render the bells as mono PCM so a tap can start native media playback
  // immediately, even when Safari's Web Audio context is interrupted.
  const melodies = {
    level: [60,64,67,72,76,79,84], goal: [67,71,74,79,83],
    claim: [76,79,84,88,91], step: [60,64,67,72,76]
  };
  const rate = 22050;
  function bell(samples, hz, start, peak, tail) {
    const offset = Math.round(start*rate);
    const attack = .012;
    const decay = Math.log(.0001/peak)/(tail-attack);
    for (let i=0; i<tail*rate; i++) {
      const t = i/rate;
      const envelope = t<attack ? t/attack : Math.exp((t-attack)*decay);
      samples[offset+i] += peak*envelope*Math.sin(2*Math.PI*hz*t);
    }
  }
  function chime(kind, step, volume) {
    const root = melodies.step[step];
    const notes = kind==='step' ? [root,root+12] : melodies[kind];
    const interval = kind==='claim' ? .062 : kind==='goal' ? .145 : .088;
    // Keep a normal tap short so the next accent can follow promptly.
    const tail = kind==='step' ? .32 : .95;
    const duration = Math.max(kind==='step' ? 0 : 1.35, (notes.length-1)*interval+tail);
    const samples = new Float32Array(Math.ceil(duration*rate));
    notes.forEach((note,i) => {
      const hz = 440 * 2**((note-69)/12);
      bell(samples, hz, i*interval, .24, i===notes.length-1 ? tail : Math.min(.45,tail));
      bell(samples, hz*2.002, i*interval, .065, .24);
    });
    if (kind!=='step') bell(samples,kind==='goal'?196:130.81,0,.17,1.35);

    // iOS controls media element volume at the device level. Apply the
    // user's slider to the samples themselves so it works there too.
    const pcm = new Int16Array(samples.length);
    for (let i=0; i<samples.length; i++) {
      pcm[i] = Math.round(32767*Math.max(-1,Math.min(1,samples[i]*volume/100)));
    }
    const size = pcm.byteLength;
    return new Blob([
      'RIFF',new Uint32Array([36+size]),'WAVEfmt ',new Uint32Array([16]),
      new Uint16Array([1,1]),new Uint32Array([rate,rate*2]),
      new Uint16Array([2,16]),'data',new Uint32Array([size]),pcm
    ], {type:'audio/wav'});
  }

  const player = document.getElementById('chime');
  const error = document.getElementById('sound-error');
  const test = document.getElementById('test-sound');
  const clips = new Map();
  const priority = {step:0, goal:1, level:2, claim:3};
  let active = null, pending = null, timeout, output = 0;

  function stopSound() {
    active = pending = null;
    clearTimeout(timeout);
    player.pause();
    test.removeAttribute('aria-busy');
  }
  function volume(value) {
    if (output===value) return;
    stopSound();
    output = value;
    error.hidden = true;
    player.removeAttribute('src');
    for (const url of clips.values()) URL.revokeObjectURL(url);
    clips.clear();
  }
  window.addEventListener('pagehide', stopSound);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopSound();
  });
  player.onended = () => {
    if (!player.ended || !active) return;
    const next = pending;
    stopSound();
    if (next) play(next.kind, next.step);
  };

  function play(kind, step=0) {
    if (!output || document.hidden) return;
    if (active) {
      // Keep one follow-up instead of reloading the source on every tap.
      // A preview is a separate interaction and never queues repeats.
      if (active.kind==='test' && kind==='test') return;
      if (active.kind!=='test' && kind!=='test') {
        if (!pending || priority[kind]>=priority[pending.kind]) pending = {kind,step};
        return;
      }
      stopSound();
    }

    const current = {kind};
    active = current;
    const clip = kind==='test' ? 'goal' : kind;
    const key = clip==='step' ? clip+step : clip;
    function failed() {
      if (active!==current) return;
      stopSound();
      error.hidden = false;
    }
    try {
      if (!clips.has(key)) clips.set(key,URL.createObjectURL(chime(clip,step,output)));
      error.hidden = true;
      const url = clips.get(key);
      if (player.src!==url) player.src = url;
      else player.currentTime = 0;
      timeout = setTimeout(failed, 3000);
      player.play().then(() => {
        if (active!==current) return;
        clearTimeout(timeout);
        // Recover if an interruption prevents the ended event from firing.
        timeout = setTimeout(failed, 3000);
        if (kind==='test') test.setAttribute('aria-busy','true');
      }, failed);
    } catch {
      failed();
    }
  }
  return {evolve, flash, stop, play, volume, stopSound};
})();
