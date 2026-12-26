import blade from './assets/foley/Slash.wav'
import hit from './assets/foley/Impact.wav'
import ice from './assets/foley/Ice.wav'
import fire from './assets/foley/Fire.wav'
import storm from './assets/foley/Storm.wav'

// All timing uses the audio clock so a slow frame never queues a backlog of notes.
export function createAudio() {
  let ctx, master, bus, noise, wind, water;
  let muted = false, paused = false, next = 0, step = 0, weather = 0;
  const cooldown = new Map();
  const ends = [];
  const clips = new Map();
  const active = new Set();
  let lastBolt = -Infinity;
  function prepareSounds(context) {
    for (const [key, url] of Object.entries({blade,hit,ice,fire,storm})) {
      fetch(url).then(r=>r.arrayBuffer()).then(bytes=>context.decodeAudioData(bytes))
        .then(buffer=>clips.set(key,buffer)).catch(()=>{ /* Audio may be disabled by the browser. */ });
    }
  }
  function sample(key, gain, rate=1) {
    const buffer=clips.get(key);
    if (!buffer || !ctx || paused || muted || ctx.state!=='running' || active.size>=10) return false;
    const source=ctx.createBufferSource(), mix=ctx.createGain();
    source.buffer=buffer;
    source.playbackRate.value=rate;
    mix.gain.value=gain;
    source.connect(mix).connect(master);
    source.onended=()=>{ active.delete(source); source.disconnect(); mix.disconnect(); };
    active.add(source);
    source.start();
    return true;
  }
  function strike(kind,final) {
    if(!ctx)return;
    if(kind==='storm'){
      if(!final && ctx.currentTime-lastBolt<1.3)return;
      lastBolt=ctx.currentTime;
      sample('storm',final?.86:.66,final?.86:1.08);
    }else sample(kind,kind==='fire'?.85:1.14);
  }
  const random = () => Math.random() * 2 - 1;

  function volume() {
    if (master) master.gain.setTargetAtTime(muted || paused ? 0 : .68, ctx.currentTime, .025);
  }

  function ambience(frequency, q, offset) {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(master);
    source.start(0, offset);
    return gain.gain;
  }

  function unlock() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return;
    try {
      if (!ctx) {
        ctx = new Audio();
        master = ctx.createGain();
        master.gain.value = 0;
        master.connect(ctx.destination);
        prepareSounds(ctx);
        bus = ctx.createGain();
        bus.connect(master);
        noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = random();
        wind = ambience(225, 1.25, 0);
        water = ambience(1250, .65, 1.7);
        if (ctx.createConvolver) {
          const room = ctx.createConvolver();
          const impulse = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 2.6), ctx.sampleRate);
          for (let ch = 0; ch < 2; ch++) {
            const data = impulse.getChannelData(ch);
            let low = 0;
            for (let i = Math.floor(.038 * ctx.sampleRate); i < data.length; i++) {
              low += .28 * (random() - low);
              data[i] = low * (1 - i / data.length) ** 4;
            }
          }
          room.buffer = impulse;
          const wet = ctx.createGain();
          wet.gain.value = .32;
          bus.connect(room).connect(wet).connect(master);
        }
        volume();
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    } catch {
      ctx?.close?.().catch(() => {});
      ctx = master = null;
    }
  }

  // A swept band of filtered air or a pitched partial with an exponential release.
  function voice(kind, from, to, length, level, delay = 0, attack = .005, pan = 0) {
    const now = ctx.currentTime;
    for (let i = ends.length - 1; i >= 0; i--) {
      if (ends[i] <= now) ends.splice(i, 1);
    }
    if (ends.length >= 56) return;
    const start = now + delay, end = start + length;
    ends.push(end);
    const air = kind === 'air';
    const src = air ? ctx.createBufferSource() : ctx.createOscillator();
    let output = src;
    if (air) {
      src.buffer = noise;
      output = ctx.createBiquadFilter();
      output.type = 'bandpass';
      output.Q.value = .85;
      src.connect(output);
    } else src.type = kind;
    output.frequency.setValueAtTime(from, start);
    output.frequency.exponentialRampToValueAtTime(to, end);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(level, start + attack);
    env.gain.exponentialRampToValueAtTime(.0001, end);
    output.connect(env);
    if (pan && ctx.createStereoPanner) {
      const stereo = ctx.createStereoPanner();
      stereo.pan.value = pan;
      env.connect(stereo).connect(bus);
    } else env.connect(bus);
    if (air) src.start(start, Math.random() * (4 - length));
    else src.start(start);
    src.stop(end);
  }

  const tone = (...args) => voice('sine', ...args);
  const air = (...args) => voice('air', ...args);
  function pluck(f, delay, level, pan = 0) {
    tone(f * 1.005, f, 1.85, level, delay, .008, pan);
    tone(f * 2.004, f * 2, .83, level * .32, delay, .004, pan);
    tone(f * 3.016, f * 3, .26, level * .15, delay, .003, pan);
  }
  function chime(notes, interval = .1, level = .076) {
    notes.forEach((f, i) => pluck(f, i * interval, level, random() * .42));
  }
  function impact(power, delay = 0) {
    tone(151, 38, .37, .35 * power, delay);
    air(2700, 310, .19, .44 * power, delay);
    air(370, 74, .55, .72 * power, delay + .012);
  }

  function play(name) {
    if (!ctx || muted || paused || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (now < (cooldown.get(name) ?? 0)) return;
    cooldown.set(name, now + (name === 'hit' ? .068 : .045));
    const pitch = 1 + random() * .07;
    if(name.startsWith('slash')&&sample('blade',name==='slash3'?.98:.76,
      ({slash1:1.12,slash2:1.26,slash3:.85})[name]*pitch))return;
    if((name==='hit'||name==='hurt')&&sample('hit',name==='hurt'?1.15:.91,name==='hurt'?.77:pitch))return;
    switch (name) {
      case 'slash1': case 'slash2': case 'slash3': {
        const last = name === 'slash3', side = name === 'slash2' ? -1 : 1;
        const f = (last ? 660 : side > 0 ? 1090 : 1440) * pitch;
        air(f / 2, f * 4, .24, .42, 0, .063, -.45 * side);
        air(f * 2, 120, .42, .52, .055, .04, .5 * side);
        tone(f * .45, 84, .26, .102, .036, .035);
        if (last) impact(.72, .14);
        break;
      }
      case 'dash':
        air(2400, 135, .49, .51, 0, .045);
        air(180, 1300, .32, .34, .04, .08);
        tone(170, 49, .38, .17);
        break;
      case 'ice':
        air(870, 4900, .74, .26, 0, .11);
        chime([1175, 1760, 1480, 2349, 1976], .046, .058);
        impact(.65,.14);
        for(let i=0;i<5;i++)air(6500,1750,.128,.108,.14+i*.032,.004,random()*.56);
        break;
      case 'storm':
        air(200, 1700, 1.6, .58, 0, .24, -.45);
        air(1950, 125, 1.4, .52, .24, .18, .46);
        for(let i=0;i<6;i++){
          const onset=.12+i*.30;
          air(5820,460,.18,.39,onset,.002,i%2?.52:-.52);
          tone(207,43,.29,.17,onset+.009);
          air(315,74,.68,.46,onset+.025);
        }
        chime([988, 1480, 1760], .18, .046);
        break;
      case 'fire': case 'heavy':
        const strike=name==='fire'?.3:0;
        if(strike){
          air(4300,590,.35,.47,0,.14,.3);
          tone(650,110,.34,.076,0,.16);
          air(1800,170,1.2,.38,.37,.12);
        }
        impact(1,strike);
        air(640,69,1.44,.81,strike+.04,.065);
        tone(85,34,1.13,.24,strike+.06,.045);
        break;
      case 'hit': impact(.67 * pitch); break;
      case 'hurt':
        impact(.78);
        voice('triangle', 225, 58, .42, .18);
        break;
      case 'death':
        air(680, 113, .86, .47);
        tone(225 * pitch, 45, .65, .14);
        break;
      case 'roar':
        air(460, 120, 1.85, .95, 0, .2);
        for (const f of [97, 104, 147]) voice('triangle', f, f * .56, 1.48, .123, 0, .18);
        break;
      case 'jump': air(315, 1500, .36, .31, 0, .04); break;
      case 'land': air(1400, 260, .3, .33); tone(125, 52, .22, .14); break;
      case 'heal': chime([440, 587, 740, 880], .14); break;
      case 'collect': chime([988, 1480], .064, .05); break;
      case 'level': chime([587, 740, 880, 1175, 1480]); break;
      case 'victory': chime([294, 440, 587, 740, 880, 740, 880, 1175], .185, .11); break;
      case 'defeat': chime([392, 330, 247, 147], .36, .115); break;
      case 'ui': tone(740, 760, .145, .048); break;
      default: cooldown.delete(name);
    }
  }

  // Eight bars in D major pentatonic. The flute answers alternate phrases.
  const roots = [147, 123.47, 110, 147, 123.47, 110, 98, 147];
  const melody = [587, 0, 740, 880, 740, 0, 494, 0, 440, 494, 587, 0, 440, 0, 0, 0,
    494, 0, 587, 740, 880, 0, 988, 880, 740, 587, 494, 0, 587, 0, 0, 0];
  function update(dt, state = {}) {
    if (paused !== !!state.paused) {
      paused = !!state.paused;
      volume();
    }
    if (!ctx || paused || muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (now >= weather) {
      weather = now + .25;
      wind.setTargetAtTime(.117 + .03 * Math.sin(.48 * now), now, .6);
      water.setTargetAtTime(state.river ? .091 : 0, now, .36);
    }
    if (!state.running || now + .075 < next) return;
    const delay = Math.max(0, next - now);
    const beat = state.battle ? .535 : .835;
    next = now + delay + beat;
    const f = melody[step];
    const root = roots[step >> 2];
    if (step % 4 === 0) {
      pluck(root, delay, .074, -.25);
      pluck(root * 1.5, delay + .17, .043, .19);
    }
    if (state.battle) {
      tone(105, 52, .48, step % 2 ? .049 : .105, delay);
      if (step % 2 === 0) pluck(root * 2, delay + beat / 2, .042);
    }
    if (f && step % 8 < 4) pluck(f, delay, .043, -.28);
    else if (f) {
      tone(f * .992, f * 1.007, 1.98, .045, delay, .21, .32);
      tone(f * 2, f * 2.007, 1.42, .006, delay, .23, .32);
      air(f * 2, f, 1.42, .04, delay, .19, .32);
    }
    step = (step + 1) % melody.length;
  }

  return { unlock, play, strike, update, setMuted(value) { muted = !!value; volume(); } };
}
