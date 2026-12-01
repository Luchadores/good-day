/* Good ____
 *
 * The word "Good" and the day of the week. The day reel rolls on at midnight.
 * Every key on the keyboard is a
 * note on a synth whose voice is re-rolled each day: same date, same sound.
 *
 * Preview another day with ?date=2026-11-24
 */
(() => {
  "use strict";

  const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const SLOT_EM = 1.12;   // must match --slot in style.css

  // ---------------------------------------------------------------- time

  const params = new URLSearchParams(location.search);
  const fixedDate = /^\d{4}-\d{2}-\d{2}$/.test(params.get("date") || "") ? params.get("date") : null;

  function now() {
    const d = new Date();
    if (!fixedDate) return d;
    const [y, m, day] = fixedDate.split("-").map(Number);
    d.setFullYear(y, m - 1, day);
    return d;
  }

  const dateKey = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  // ---------------------------------------------------------------- reel

  const track = document.getElementById("track");
  const srDay = document.getElementById("sr-day");
  let anchorKey = null;
  let rolling = false;

  function buildReel(d) {
    const today = d.getDay();
    track.innerHTML = "";
    for (let off = -3; off <= 3; off++) {
      const el = document.createElement("span");
      el.className = "day";
      el.textContent = DAYS[(today + off + 7) % 7];
      track.appendChild(el);
    }
    srDay.textContent = DAYS[today];
    document.title = `Good ${DAYS[today]}`;
    anchorKey = dateKey(d);
  }

  // Two layouts:
  //  - wide screens: "Good" and the day side by side, the days rolling
  //    vertically (yesterday above, tomorrow below)
  //  - portrait screens (phones): "Good" on top, the day underneath, the days
  //    rolling sideways (yesterday off to the left, tomorrow to the right)
  const line = document.getElementById("line");
  const goodEl = document.getElementById("good");
  const reelEl = document.getElementById("reel");
  let stacked = false;
  let centred = 2;        // which day is centred: track.children[centred + 1]
  let maskStops = null;   // the sideways reel's fade, [px, alpha] pairs (for the water too)

  function setOffset(n) {
    centred = n;
    if (!stacked) {
      track.style.transform = `translateY(${(-n * SLOT_EM).toFixed(4)}em)`;
      return;
    }
    const el = track.children[n + 1];
    if (!el) return;
    const x = reelEl.clientWidth / 2 - (el.offsetLeft - track.offsetLeft + el.offsetWidth / 2);
    track.style.transform = `translateX(${x.toFixed(1)}px)`;
  }

  // The sideways reel fades out to both edges, staying fully lit across
  // today's word, the way the vertical one does above and below.
  function shapeMask(todayEl, size) {
    const W = reelEl.clientWidth;
    const L = (W - todayEl.offsetWidth) / 2;
    const R = W - L;
    const pad = size * 0.06;
    maskStops = [[0, 0], [L * 0.45, 0.18], [L - pad, 1], [R + pad, 1], [R + (W - R) * 0.55, 0.18], [W, 0]];
    const css = `linear-gradient(to right, ${maskStops.map(([p, a]) => `rgba(0,0,0,${a}) ${p.toFixed(1)}px`).join(", ")})`;
    reelEl.style.webkitMaskImage = css;
    reelEl.style.maskImage = css;
  }

  // Size the type to fill the screen (width or height, whichever runs out
  // first) and centre what you actually see.
  function layout() {
    const todayEl = track.children[3];
    if (!todayEl) return;
    stacked = innerHeight > innerWidth * 1.15;
    document.body.classList.toggle("stacked", stacked);
    const size = parseFloat(getComputedStyle(line).fontSize);

    if (stacked) {
      // the wider of "Good" and today's word takes most of the width, leaving
      // room for yesterday and tomorrow to peek in faintly at the edges
      const wordEm = Math.max(goodEl.offsetWidth, todayEl.offsetWidth) / size;
      const target = Math.min(innerWidth * 0.66 / wordEm, innerHeight / 4.2);
      root.style.setProperty("--size", `${target.toFixed(1)}px`);
      line.style.marginRight = "";
      shapeMask(todayEl, target);
    } else {
      const gap = parseFloat(getComputedStyle(line).columnGap) || 0;
      const visibleEm = (goodEl.offsetWidth + gap + todayEl.offsetWidth) / size;
      const pad = Math.min(48, innerWidth * 0.05);
      const target = Math.min((innerWidth - pad * 2) * 0.86 / visibleEm, innerHeight / 3.9);
      root.style.setProperty("--size", `${target.toFixed(1)}px`);
      // The reel is as wide as its longest word (Wednesday): take the unused
      // width out of the layout so shorter days don't sit off to the left.
      const spare = track.offsetWidth - todayEl.offsetWidth;
      line.style.marginRight = `${(-spare).toFixed(1)}px`;
      maskStops = null;
      reelEl.style.webkitMaskImage = "";
      reelEl.style.maskImage = "";
    }
    setOffset(centred);
  }

  function tick() {
    if (rolling) return;
    const key = dateKey(now());

    if (anchorKey && key !== anchorKey) {
      // A new day: roll tomorrow into place, slowly, then let the size settle.
      rolling = true;
      track.classList.add("rolling");
      setOffset(3);
      const done = () => {
        track.removeEventListener("transitionend", done);
        track.classList.remove("rolling");
        buildReel(now());
        setOffset(2);
        line.classList.add("settling");
        layout();
        setTimeout(() => line.classList.remove("settling"), 2600);
        rolling = false;
        synth.repatch(dateKey(now()));
      };
      track.addEventListener("transitionend", done);
      setTimeout(() => rolling && done(), 7000);
    }
  }

  const root = document.documentElement;
  buildReel(now());
  setOffset(2);
  layout();
  // Once the real font is in, re-measure the fit.
  if (document.fonts) document.fonts.ready.then(() => {
    layout();
  });
  addEventListener("resize", layout);
  setInterval(tick, 15000);
  document.addEventListener("visibilitychange", () => !document.hidden && tick());

  // ---------------------------------------------------------------- daily patch

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(a) {
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const SCALES = {
    minorPent:  [0, 3, 5, 7, 10],
    majorPent:  [0, 2, 4, 7, 9],
    dorian:     [0, 2, 3, 5, 7, 9, 10],
    phrygian:   [0, 1, 3, 5, 7, 8, 10],
    lydian:     [0, 2, 4, 6, 7, 9, 11],
    aeolian:    [0, 2, 3, 5, 7, 8, 10],
    wholeTone:  [0, 2, 4, 6, 8, 10],
    hirajoshi:  [0, 2, 3, 7, 8],
    insen:      [0, 1, 5, 7, 10],
    gospel:     [0, 2, 3, 4, 7, 9],     // major pent with the blue third
    oneNote:    [0, 12, 24],            // stubborn, single-note days
  };

  function makePatch(key) {
    const r = mulberry32(hash("good:" + key));
    const pick = (a) => a[Math.floor(r() * a.length)];
    const between = (a, b) => a + r() * (b - a);

    const scaleName = r() < 0.08 ? "oneNote" : pick(Object.keys(SCALES).filter((s) => s !== "oneNote"));
    const wave1 = pick(["sine", "triangle", "triangle", "sawtooth", "square"]);
    const wave2 = pick(["sine", "sine", "triangle", "sawtooth"]);
    const bright = wave1 === "sawtooth" || wave1 === "square";

    // Envelope personality: plucked, struck, or swelling.
    const shape = pick(["pluck", "pluck", "struck", "swell"]);
    const env = {
      pluck:  { a: between(0.002, 0.01), d: between(0.15, 0.6), s: between(0, 0.15), rel: between(0.3, 1.2) },
      struck: { a: between(0.002, 0.02), d: between(0.6, 1.8), s: between(0.1, 0.4), rel: between(1, 2.8) },
      swell:  { a: between(0.12, 0.6),  d: between(0.4, 1.2), s: between(0.4, 0.8), rel: between(1.5, 3.5) },
    }[shape];

    return {
      key,
      scale: SCALES[scaleName],
      scaleName,
      root: 33 + Math.floor(r() * 12),        // A1 .. G#2 as the bottom of the keyboard
      rowStep: pick([12, 12, 12, 7, 5]),       // interval between keyboard rows
      wave1, wave2,
      mix2: between(0.15, 0.6),
      detune: between(2, 22),
      fmAmt: r() < 0.55 ? between(0.3, 4.5) : 0,
      fmRatio: pick([0.5, 1, 1.5, 2, 2.01, 3, 3.5, 4.2, 7]),
      cutoff: bright ? between(500, 2200) : between(900, 5000),
      q: between(0.5, bright ? 9 : 14),
      filterEnv: between(200, 4500),
      ...env,
      shape,
      vibrato: r() < 0.4 ? between(2, 14) : 0,   // cents
      vibratoRate: between(3, 6.5),
      humanize: between(2, 18),                    // random cents per press
      octaveLeap: between(0, 0.12),                // chance a note jumps an octave
      glide: r() < 0.25,
      delayTime: pick([0.16, 0.22, 0.25, 0.33, 0.375, 0.5, 0.62]),
      feedback: between(0.18, 0.62),
      delayWet: between(0.08, 0.42),
      reverbSeconds: between(1.6, 6.5),
      reverbWet: between(0.18, 0.62),
      noise: between(0, 0.25),                     // breath at the start of each note
      hue: Math.floor(r() * 360),
    };
  }

  // ---------------------------------------------------------------- synth

  const synth = (() => {
    let ctx = null;
    let patch = makePatch(dateKey(now()));
    let bus, filterOut, delay, delayFb, delayWet, verb, verbWet, dry, comp, noiseBuf;
    const voices = new Map();     // key code -> voice
    const order = [];             // for voice stealing
    const MAX_VOICES = 18;
    let lastFreq = null;

    function impulse(seconds, seedKey) {
      const r = mulberry32(hash("verb:" + seedKey));
      const len = Math.floor(ctx.sampleRate * seconds);
      const buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          const t = i / len;
          data[i] = (r() * 2 - 1) * Math.pow(1 - t, 2.4);
        }
      }
      return buf;
    }

    function makeNoise() {
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      return buf;
    }

    function wire() {
      bus = ctx.createGain();
      bus.gain.value = 0.9;

      dry = ctx.createGain();
      delay = ctx.createDelay(2);
      delayFb = ctx.createGain();
      delayWet = ctx.createGain();
      const delayTone = ctx.createBiquadFilter();
      delayTone.type = "lowpass";
      delayTone.frequency.value = 2600;

      verb = ctx.createConvolver();
      verbWet = ctx.createGain();

      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 4;
      comp.attack.value = 0.004;
      comp.release.value = 0.25;

      const out = ctx.createGain();
      out.gain.value = 0.85;

      bus.connect(dry).connect(comp);
      bus.connect(delay);
      delay.connect(delayTone).connect(delayFb).connect(delay);
      delayTone.connect(delayWet).connect(comp);
      bus.connect(verb).connect(verbWet).connect(comp);
      delayWet.connect(verb);
      comp.connect(out).connect(ctx.destination);

      noiseBuf = makeNoise();
      applyPatch();
    }

    function applyPatch() {
      if (!ctx) return;
      const t = ctx.currentTime;
      delay.delayTime.setTargetAtTime(patch.delayTime, t, 0.05);
      delayFb.gain.setTargetAtTime(patch.feedback, t, 0.05);
      delayWet.gain.setTargetAtTime(patch.delayWet, t, 0.05);
      verbWet.gain.setTargetAtTime(patch.reverbWet, t, 0.05);
      dry.gain.setTargetAtTime(1 - patch.reverbWet * 0.45, t, 0.05);
      verb.buffer = impulse(patch.reverbSeconds, patch.key);
    }

    function ensure() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC({ latencyHint: "interactive" });
        wire();
      }
      if (ctx.state === "suspended") ctx.resume();
      return true;
    }

    const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

    function noteFor(col, row) {
      const s = patch.scale;
      const deg = col;
      const semis = s[deg % s.length] + 12 * Math.floor(deg / s.length);
      let midi = patch.root + row * patch.rowStep + semis;
      if (Math.random() < patch.octaveLeap) midi += Math.random() < 0.5 ? 12 : -12;
      return Math.max(24, Math.min(100, midi));
    }

    function start(id, midi, velocity = 0.8) {
      if (!ensure()) return;
      if (voices.has(id)) return;

      while (order.length >= MAX_VOICES) stop(order[0], true);

      const p = patch;
      const t = ctx.currentTime;
      const cents = (Math.random() * 2 - 1) * p.humanize;
      const freq = mtof(midi) * Math.pow(2, cents / 1200);
      const vel = velocity * (0.75 + Math.random() * 0.25);

      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = p.wave1;
      o2.type = p.wave2;
      o1.detune.value = -p.detune / 2;
      o2.detune.value = p.detune / 2;

      if (p.glide && lastFreq) {
        o1.frequency.setValueAtTime(lastFreq, t);
        o2.frequency.setValueAtTime(lastFreq, t);
        o1.frequency.exponentialRampToValueAtTime(freq, t + 0.09);
        o2.frequency.exponentialRampToValueAtTime(freq, t + 0.09);
      } else {
        o1.frequency.value = freq;
        o2.frequency.value = freq;
      }
      lastFreq = freq;

      const nodes = [o1, o2];

      // FM: a modulator bending osc 1, fading as the note settles.
      if (p.fmAmt > 0) {
        const mod = ctx.createOscillator();
        const modGain = ctx.createGain();
        mod.frequency.value = freq * p.fmRatio;
        modGain.gain.setValueAtTime(freq * p.fmAmt, t);
        modGain.gain.exponentialRampToValueAtTime(Math.max(1, freq * p.fmAmt * 0.15), t + p.d + 0.2);
        mod.connect(modGain).connect(o1.frequency);
        mod.start(t);
        nodes.push(mod);
      }

      if (p.vibrato) {
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = p.vibratoRate * (0.9 + Math.random() * 0.2);
        lfoGain.gain.value = p.vibrato;
        lfo.connect(lfoGain);
        lfoGain.connect(o1.detune);
        lfoGain.connect(o2.detune);
        lfo.start(t);
        nodes.push(lfo);
      }

      const g2 = ctx.createGain();
      g2.gain.value = p.mix2;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.Q.value = p.q;
      const fBase = Math.min(16000, p.cutoff * (0.6 + vel * 0.6));
      filter.frequency.setValueAtTime(fBase, t);
      filter.frequency.linearRampToValueAtTime(Math.min(18000, fBase + p.filterEnv * vel), t + p.a + 0.005);
      filter.frequency.setTargetAtTime(fBase, t + p.a, p.d / 2.5);

      const amp = ctx.createGain();
      const waveLoud = { sine: 1, triangle: 0.9, sawtooth: 0.45, square: 0.4 };
      const peak = 0.22 * vel * (waveLoud[p.wave1] + waveLoud[p.wave2] * p.mix2) / (1 + p.mix2);
      amp.gain.setValueAtTime(0, t);
      amp.gain.linearRampToValueAtTime(peak, t + p.a);
      amp.gain.setTargetAtTime(peak * p.s, t + p.a, p.d / 3);

      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

      o1.connect(filter);
      o2.connect(g2).connect(filter);
      filter.connect(amp);
      if (pan) {
        pan.pan.value = (Math.random() * 2 - 1) * 0.55;
        amp.connect(pan).connect(bus);
      } else {
        amp.connect(bus);
      }

      // A little breath of noise on the attack.
      if (p.noise > 0.02) {
        const n = ctx.createBufferSource();
        n.buffer = noiseBuf;
        const nf = ctx.createBiquadFilter();
        nf.type = "bandpass";
        nf.frequency.value = freq * 3;
        nf.Q.value = 1.5;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(p.noise * 0.25 * vel, t);
        ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
        n.connect(nf).connect(ng).connect(amp);
        n.start(t, Math.random());
        n.stop(t + 0.15);
      }

      o1.start(t);
      o2.start(t);

      const voice = { nodes, amp, peak, freq };
      voices.set(id, voice);
      order.push(id);
      return voice;
    }

    function stop(id, fast = false) {
      const v = voices.get(id);
      if (!v || !ctx) return;
      voices.delete(id);
      const i = order.indexOf(id);
      if (i >= 0) order.splice(i, 1);

      const t = ctx.currentTime;
      const rel = fast ? 0.04 : patch.rel;
      v.amp.gain.cancelScheduledValues(t);
      v.amp.gain.setValueAtTime(Math.max(0.00001, v.amp.gain.value), t);
      v.amp.gain.setTargetAtTime(0, t, rel / 4);
      v.nodes.forEach((n) => { try { n.stop(t + rel + 0.1); } catch (_) {} });
      return rel;
    }

    // Space: a low drone under everything.
    // Returns true when it starts (false if it's already sounding).
    function drone(id) {
      if (!ensure() || voices.has(id)) return false;
      const t = ctx.currentTime;
      const f = mtof(patch.root - 12);
      const o = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o.type = "sine";
      o2.type = "triangle";
      o.frequency.value = f;
      o2.frequency.value = f * 1.5;
      o2.detune.value = 4;
      const g2 = ctx.createGain();
      g2.gain.value = 0.18;
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0, t);
      amp.gain.linearRampToValueAtTime(0.26, t + 0.8);
      o.connect(amp);
      o2.connect(g2).connect(amp);
      amp.connect(bus);
      o.start(t); o2.start(t);
      voices.set(id, { nodes: [o, o2], amp, peak: 0.26 });
      order.push(id);
      return true;
    }

    // Enter: a burst of filtered air, swept.
    function burst() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      const n = ctx.createBufferSource();
      n.buffer = noiseBuf;
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.Q.value = 6;
      f.frequency.setValueAtTime(mtof(patch.root + 36), t);
      f.frequency.exponentialRampToValueAtTime(mtof(patch.root + 12), t + 0.9);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      n.connect(f).connect(g).connect(bus);
      n.start(t);
      n.stop(t + 1.2);
    }

    // ------------------------------------------------------------ celebration
    //
    // The reward, exactly as it first was, in three moves:
    //  1. the drop: everything you're playing ducks out for a beat
    //  2. one 808 lands: a deep sine boom with a pitch dive, slightly driven
    //  3. a choir sings "aah" on one big, lush gospel chord, all together,
    //     into the day's reverb
    // The only things that change from one to the next are the chord's colour
    // and the key, so it stays that sound while never being quite the same.

    const CHORDS = {
      sixNine: [0, 7, 14, 16, 21],       // the original: root, 5th, 9th, 3rd, 6th
      maj9:    [0, 7, 11, 14, 16],       // root, 5th, maj 7th, 9th, 3rd
      maj13:   [0, 7, 11, 16, 21],       // root, 5th, maj 7th, 3rd, 13th
    };

    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    let lastRecipe = "";

    function chooseRecipe() {
      let r;
      do {
        r = {
          chord: pick(["sixNine", "sixNine", "sixNine", "maj9", "maj13"]),
          lift: pick([0, 0, 0, 5, 7, -2, 3]),
        };
        r.key = `${r.chord}/${r.lift}`;
      } while (r.key === lastRecipe);
      lastRecipe = r.key;
      return r;
    }

    function celebrate() {
      if (!ensure()) return;
      const r = chooseRecipe();
      const t = ctx.currentTime + 0.02;
      const root = patch.root + r.lift;

      // 1. the drop
      bus.gain.cancelScheduledValues(t);
      bus.gain.setValueAtTime(bus.gain.value, t);
      bus.gain.linearRampToValueAtTime(0.03, t + 0.03);
      bus.gain.setValueAtTime(0.03, t + 0.42);
      bus.gain.linearRampToValueAtTime(0.9, t + 1.6);

      const hit = t + 0.12;

      // 2. the 808
      let f = mtof(root);
      while (f > 62) f /= 2;
      const kick = ctx.createOscillator();
      kick.type = "sine";
      kick.frequency.setValueAtTime(f * 3.2, hit);
      kick.frequency.exponentialRampToValueAtTime(f, hit + 0.07);
      kick.frequency.setTargetAtTime(f * 0.94, hit + 0.4, 1.2);
      const drive = ctx.createWaveShaper();
      const curve = new Float32Array(1024);
      for (let i = 0; i < curve.length; i++) {
        const x = (i / (curve.length - 1)) * 2 - 1;
        curve[i] = Math.tanh(x * 2.2);
      }
      drive.curve = curve;
      const kAmp = ctx.createGain();
      kAmp.gain.setValueAtTime(0, hit);
      kAmp.gain.linearRampToValueAtTime(0.75, hit + 0.006);
      kAmp.gain.setTargetAtTime(0.45, hit + 0.05, 0.25);
      kAmp.gain.setTargetAtTime(0, hit + 0.6, 0.7);
      kick.connect(kAmp).connect(drive).connect(comp);
      kick.start(hit);
      kick.stop(hit + 5);

      // 3. the choir: detuned saws through "aah" vowel formants
      const choir = ctx.createGain();
      choir.gain.setValueAtTime(0, hit);
      choir.gain.linearRampToValueAtTime(1, hit + 0.35);
      choir.gain.setTargetAtTime(0, hit + 2.2, 1.0);
      const formants = [[800, 1], [1150, 0.55], [2900, 0.2]].map(([freq, gain]) => {
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = freq;
        bp.Q.value = 7;
        const g = ctx.createGain();
        g.gain.value = gain;
        bp.connect(g).connect(choir);
        return bp;
      });
      choir.connect(comp);
      choir.connect(verb);

      const base = root + 24;
      CHORDS[r.chord].forEach((iv) => {
        for (let v = 0; v < 3; v++) {
          const o = ctx.createOscillator();
          o.type = "sawtooth";
          o.frequency.value = mtof(base + iv);
          o.detune.value = (v - 1) * 9 + (Math.random() * 2 - 1) * 4;
          const vib = ctx.createOscillator();
          const vibAmt = ctx.createGain();
          vib.frequency.value = 4.6 + Math.random() * 1.2;
          vibAmt.gain.value = 7;
          vib.connect(vibAmt).connect(o.detune);
          const g = ctx.createGain();
          g.gain.value = 0.055;
          o.connect(g);
          formants.forEach((bp) => g.connect(bp));
          o.start(hit);
          vib.start(hit);
          o.stop(hit + 7);
          vib.stop(hit + 7);
        }
      });

      return r.key;
    }

    function panic() {
      [...voices.keys()].forEach((id) => stop(id, true));
    }

    function repatch(key) {
      patch = makePatch(key);
      applyPatch();
      document.documentElement.style.setProperty("--hue", patch.hue);
    }

    document.documentElement.style.setProperty("--hue", patch.hue);

    return {
      start, stop, drone, burst, celebrate, panic, repatch, noteFor, ensure,
      get patch() { return patch; },
    };
  })();

  // ---------------------------------------------------------------- input

  // Physical keyboard layout -> [column, row]. Bottom row is lowest.
  const ROWS = [
    ["KeyZ", "KeyX", "KeyC", "KeyV", "KeyB", "KeyN", "KeyM", "Comma", "Period", "Slash"],
    ["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Semicolon", "Quote", "Backslash"],
    ["KeyQ", "KeyW", "KeyE", "KeyR", "KeyT", "KeyY", "KeyU", "KeyI", "KeyO", "KeyP", "BracketLeft", "BracketRight"],
    ["Backquote", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0", "Minus", "Equal"],
  ];
  const LAYOUT = {};
  ROWS.forEach((keys, row) => keys.forEach((code, col) => (LAYOUT[code] = [col, row])));

  const sparks = document.getElementById("sparks");
  const label = document.getElementById("label");
  let glow = 0;
  let glowTimer = null;

  const isTouch = matchMedia("(hover: none) and (pointer: coarse)").matches;
  if (isTouch) label.textContent = "touch to play";

  // A dot where the note lands, sized by pitch: low notes are bigger and a
  // little soft, high notes are pin-pricks. When the day's patch has echo, a
  // ring ripples out after it.
  function dot(x, y, sizePx, life, opts = {}) {
    const el = document.createElement("span");
    el.className = "dot" + (opts.ring ? " ring" : "");
    el.style.left = `${x * 100}%`;
    el.style.top = `${y * 100}%`;
    el.style.setProperty("--d", `${sizePx.toFixed(1)}px`);
    el.style.setProperty("--life", `${Math.max(0.6, life).toFixed(2)}s`);
    el.style.setProperty("--blur", `${(opts.blur || 0).toFixed(1)}px`);
    el.style.setProperty("--alpha", (opts.alpha ?? 0.8).toFixed(2));
    if (opts.delay) el.style.animationDelay = `${opts.delay}s`;
    sparks.appendChild(el);
    el.addEventListener("animationend", () => el.remove());
  }

  function noteDot(x, y, midi, velocity) {
    const p = synth.patch;
    // 0 at the lowest note (~MIDI 30), 1 at the highest (~MIDI 96)
    const height = Math.max(0, Math.min(1, (midi - 30) / 66));
    const size = 1 + Math.pow(1 - height, 1.6) * 4 + Math.random() * 0.6 * velocity;
    const life = p.rel + 0.6;
    dot(x, y, size, life, { blur: (1 - height) * 0.4, alpha: 0.55 + velocity * 0.4 });
    if (p.delayWet > 0.18) {
      dot(x, y, size * 5 + 12, p.delayTime * 4, { ring: true, delay: p.delayTime, alpha: p.delayWet });
    }
  }

  function setGlow(v) {
    glow = v;
    root.style.setProperty("--glow", glow.toFixed(3));
  }

  function pulse() {
    setGlow(Math.min(1, glow + 0.22));
    clearTimeout(glowTimer);
    glowTimer = setTimeout(function fade() {
      setGlow(Math.max(0, glow - 0.08));
      if (glow > 0) glowTimer = setTimeout(fade, 120);
    }, 160);
  }

  // ---------------------------------------------------------------- water

  // Every so often, while you keep playing, a dark wave washes over the whole
  // screen. It comes in from a random direction as a curved front. Wherever
  // the water is, the words are seen through it: bent by the surface, a little
  // blurred, sunk into deep navy. Then the back of the wave passes and they
  // surface again, untouched.
  //
  // It's WebGL: at the start the screen's words are drawn into a texture, and
  // a full-screen shader renders the water over it, with smooth (filtered)
  // sampling so thin strokes never break up or flicker.
  const water = (() => {
    const api = { running: false, start() {}, stop() {} };
    const canvas = document.getElementById("water");
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false });
    if (!gl) return api;

    const VS = `
      attribute vec2 p;
      varying vec2 uv;
      void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

    const FS = `
      precision highp float;
      varying vec2 uv;
      uniform sampler2D tex;
      uniform vec2 res;      // canvas size, device px
      uniform vec2 origin;   // where the wave comes from, device px (top-left origin)
      uniform float front;   // radius of the leading edge
      uniform float back;    // radius of the trailing edge
      uniform float t;
      uniform float dpr;

      // one swell: a crest and a trough, centred on x = 0
      float crest(float x) { return exp(-x * x) * sin(x * 3.2); }

      vec3 look(vec2 p) {
        return texture2D(tex, vec2(p.x / res.x, 1.0 - p.y / res.y)).rgb;
      }

      void main() {
        vec2 px = vec2(uv.x, 1.0 - uv.y) * res;
        vec2 dv = px - origin;
        float d = length(dv);
        vec2 dir = dv / max(d, 1.0);
        float W = 70.0 * dpr;

        // the surface: the leading swell, smaller swells rolling behind it,
        // and a softer swell at the trailing edge
        float lead = crest((d - front) / W);
        float roll = 0.35 * exp(-pow((d - front + 2.8 * W) / (1.8 * W), 2.0))
                   * sin((d - front) / W * 2.4 - t * 3.0);
        float tail = 0.55 * crest((d - back) / W);
        float h = lead + roll + tail;

        // how far under water this point is (0 = dry, 1 = submerged)
        float under = smoothstep(front + 0.6 * W, front - 1.4 * W, d)
                    * smoothstep(back - 0.6 * W, back + 1.4 * W, d);

        // refraction: the swells push the view outwards along the wave,
        // and under water it keeps slowly swaying
        vec2 off = dir * h * 12.0 * dpr;
        off += under * dpr * vec2(
          sin(px.y / dpr * 0.021 + t * 1.8) * 2.4 + sin(px.y / dpr * 0.047 - t * 2.6),
          cos(px.x / dpr * 0.017 + t * 1.5) * 1.8);
        vec2 p = px + off;

        // a soft blur that grows under water: two rings of samples around
        // the point (8 inner, 8 outer, offset) so it smears instead of ghosting
        float r = (under * 5.5 + abs(h) * 1.2) * dpr;
        vec3 c = look(p) * 0.12;
        for (int i = 0; i < 8; i++) {
          float a = float(i) * 0.785398;
          vec2 o = vec2(cos(a), sin(a));
          c += look(p + o * r * 0.45) * 0.06;
          vec2 o2 = vec2(cos(a + 0.3927), sin(a + 0.3927));
          c += look(p + o2 * r) * 0.05;
        }

        // sink it: deep navy water, the letters dimmed and cooled
        vec3 bg = vec3(0.043, 0.043, 0.047);
        vec3 deep = vec3(0.020, 0.033, 0.068);
        vec3 ink = max(c - bg, 0.0);
        c = mix(c, deep + ink * vec3(0.36, 0.50, 0.78), under);

        // the wave itself stays dark: the faintest light on crests, shade in troughs
        c += vec3(0.5, 0.68, 1.0) * max(h, 0.0) * 0.04;
        c -= max(-h, 0.0) * 0.02;

        gl_FragColor = vec4(max(c, 0.0), 1.0);
      }`;

    function shader(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }

    let prog;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
      gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (err) {
      console.warn("water: shader failed", err);
      return api;
    }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const U = {};
    ["tex", "res", "origin", "front", "back", "t", "dpr"].forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));

    // Draw what's on screen (the words, without the dots) into a canvas,
    // matching the page's own text layout.
    const snap = document.createElement("canvas");
    const reelLayer = document.createElement("canvas");

    function snapshot(dpr) {
      const W = innerWidth;
      const H = innerHeight;
      for (const c of [snap, reelLayer]) {
        c.width = Math.round(W * dpr);
        c.height = Math.round(H * dpr);
      }
      const cs = getComputedStyle(line);
      const size = parseFloat(cs.fontSize);
      const font = `${cs.fontWeight} ${size}px ${cs.fontFamily}`;
      const ink = getComputedStyle(root).getPropertyValue("--ink").trim() || "#ecebe6";
      const slot = size * SLOT_EM;

      const prep = (ctx) => {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.font = font;
        if ("letterSpacing" in ctx) ctx.letterSpacing = cs.letterSpacing;
        ctx.fillStyle = ink;
        ctx.textBaseline = "alphabetic";
      };

      const s = snap.getContext("2d");
      s.setTransform(dpr, 0, 0, dpr, 0, 0);
      s.fillStyle = getComputedStyle(document.body).backgroundColor;
      s.fillRect(0, 0, W, H);
      prep(s);
      // CSS puts the baseline half the leading below the top of the line box
      const m = s.measureText("Good");
      const baseline = (slot - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
      const g = goodEl.getBoundingClientRect();
      s.fillText("Good", g.left, g.top + baseline);

      // the day reel, with the same fade top and bottom as its CSS mask
      const r = reelLayer.getContext("2d");
      prep(r);
      for (const el of track.children) {
        const b = el.getBoundingClientRect();
        r.fillText(el.textContent, b.left, b.top + baseline);
      }
      const box = reelEl.getBoundingClientRect();
      let fade;
      if (maskStops) {
        // phone layout: the reel fades sideways
        fade = r.createLinearGradient(box.left, 0, box.right, 0);
        maskStops.forEach(([p, a]) =>
          fade.addColorStop(Math.max(0, Math.min(1, p / box.width)), `rgba(0,0,0,${a})`));
      } else {
        fade = r.createLinearGradient(0, box.top, 0, box.bottom);
        [[0, 0], [0.22, 0.18], [0.4, 1], [0.6, 1], [0.78, 0.18], [1, 0]].forEach(([o, a]) =>
          fade.addColorStop(o, `rgba(0,0,0,${a})`));
      }
      r.globalCompositeOperation = "destination-in";
      r.fillStyle = fade;
      r.fillRect(box.left, box.top, box.width, box.height);
      r.globalCompositeOperation = "source-over";

      s.setTransform(1, 0, 0, 1, 0, 0);
      s.drawImage(reelLayer, 0, 0);
    }

    const CROSS = 2.8;   // seconds for the front to cross the screen
    const UNDER = 1.8;   // how long a point stays under water
    const EDGE = 70;     // swell width, CSS px (matches W in the shader)
    let run = 0;

    api.stop = () => {
      run++;
      canvas.classList.remove("on");
      document.body.classList.remove("underwater");
      api.running = false;
    };

    api.start = () => {
      if (api.running || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      api.running = true;
      const me = ++run;

      const dpr = Math.min(2, devicePixelRatio || 1);
      const W = innerWidth;
      const H = innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);

      setGlow(0);
      snapshot(dpr);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, snap);

      // The wave rises from below the screen and sweeps up to the top. Its
      // source sits a little left or right of centre, so the front arrives
      // gently curved and slightly tilted, never quite the same twice.
      const ox = W / 2 + (Math.random() - 0.5) * W * 0.8;
      const oy = H + Math.hypot(W, H) * (0.6 + Math.random() * 0.3);
      const near = Math.hypot(Math.max(0, -ox, ox - W), Math.max(0, -oy, oy - H));
      const far = Math.max(...[[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => Math.hypot(x - ox, y - oy)));
      const speed = (far - near + EDGE * 4) / CROSS;
      const total = CROSS + UNDER + 0.4;

      gl.uniform1i(U.tex, 0);
      gl.uniform2f(U.res, canvas.width, canvas.height);
      gl.uniform2f(U.origin, ox * dpr, oy * dpr);
      gl.uniform1f(U.dpr, dpr);

      const t0 = performance.now();
      function frame(nowMs) {
        if (me !== run) return;
        const t = (nowMs - t0) / 1000;
        const front = near - EDGE * 2 + speed * t;
        gl.uniform1f(U.front, front * dpr);
        gl.uniform1f(U.back, (front - speed * UNDER) * dpr);
        gl.uniform1f(U.t, t);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        if (t < total) requestAnimationFrame(frame);
        else api.stop();
      }
      frame(t0);
      canvas.classList.add("on");
      document.body.classList.add("underwater");
    };

    addEventListener("resize", () => api.running && api.stop());
    return api;
  })();

  // ---------------------------------------------------------------- reward

  // Keep playing and, after a while, the wave comes. "A while" is a random
  // 5–12 seconds of playing, re-rolled each time.
  //
  // "Playing" is any key (or finger) held down, or a press in the last
  // GRACE seconds (enough to bridge the gaps between taps). So smashing keys
  // counts, and so does holding one long note and listening to it.
  // While you play, progress builds second for second. When you stop, it
  // holds where it is for HOLD seconds, then sinks slowly at DRAIN times
  // the fill speed. No rubber-banding.
  const GRACE = 0.9;
  const HOLD = 3;
  const DRAIN = 0.35;
  const nextNeed = () => 5 + Math.random() * 7;
  const held = new Set();       // keys / fingers currently down
  let need = nextNeed();
  let progress = 0;             // seconds of playing banked so far
  let lastHit = -Infinity;

  function hit() {
    lastHit = performance.now() / 1000;
  }

  // The meter, top left, shows that progress and reaches its end mark exactly
  // when the celebration lands. It sits full while the wave passes, then
  // empties for the next one.
  const meterFill = document.getElementById("meter-fill");
  let meterShown = 0;
  let lastFrame = performance.now() / 1000;

  (function meter() {
    const t = performance.now() / 1000;
    const dt = Math.min(0.1, t - lastFrame);   // a hidden tab doesn't bank time
    lastFrame = t;

    let target;
    if (water.running) {
      progress = 0;                              // the wave doesn't count towards the next
      target = 1;
    } else {
      const idle = held.size > 0 ? 0 : t - lastHit;
      if (idle <= GRACE) progress += dt;
      else if (idle > GRACE + HOLD) progress = Math.max(0, progress - dt * DRAIN);
      if (progress >= need) {
        progress = 0;
        need = nextNeed();
        synth.celebrate();
        water.start();
        target = 1;
      } else {
        target = progress / need;
      }
    }

    // follow the fill and the slow drain exactly; only the big empty-out
    // after a wave is eased
    meterShown = target >= meterShown - 0.02 ? target : meterShown + (target - meterShown) * 0.08;
    if (meterShown < 0.001) meterShown = 0;
    meterFill.style.transform = `scaleX(${meterShown.toFixed(4)})`;
    requestAnimationFrame(meter);
  })();

  // ---------------------------------------------------------------- input

  // Left to right follows the key's column (pitch); height is loosely the
  // register, low rows lower on screen, with plenty of wander.
  function scatter(col, row, cols) {
    const x = 0.06 + (col / Math.max(1, cols - 1)) * 0.88 + (Math.random() - 0.5) * 0.05;
    const y = 0.88 - row * 0.24 + (Math.random() - 0.5) * 0.22;
    return [x, Math.max(0.04, Math.min(0.96, y))];
  }

  window.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.repeat) { e.preventDefault(); return; }

    if (e.code === "Escape") { synth.panic(); return; }

    if (e.code === "Space") {
      e.preventDefault();
      if (!synth.drone("Space")) return;
      held.add("Space");
      pulse();
      // the drone is the lowest sound, so it leaves the biggest dot, low down
      noteDot(0.1 + Math.random() * 0.8, 0.78 + Math.random() * 0.16, synth.patch.root - 12, 0.8);
      hit();
      return;
    }

    if (e.code === "Enter") {
      e.preventDefault();
      synth.burst();
      pulse();
      hit();
      // a spray of fine dots, falling from high to low like the sweep
      for (let i = 0; i < 14; i++) {
        dot(Math.random(), 0.15 + Math.random() * 0.7, 1 + Math.random() * 1.5, 1.1, {
          delay: i * 0.045, alpha: 0.7,
        });
      }
      return;
    }

    const pos = LAYOUT[e.code];
    if (!pos) return;
    e.preventDefault();

    const [col, row] = pos;
    const midi = synth.noteFor(col, row);
    const vel = e.shiftKey ? 1 : 0.8;
    synth.start(e.code, midi, vel);
    held.add(e.code);
    pulse();
    const [x, y] = scatter(col, row, ROWS[row].length);
    noteDot(x, y, midi, vel);
    hit();
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "Space" || LAYOUT[e.code]) {
      synth.stop(e.code);
      if (held.delete(e.code)) hit();   // letting go counts as the last moment of playing
    }
  });

  window.addEventListener("blur", () => { synth.panic(); held.clear(); });

  // Touch only (a mouse click makes no sound): on a phone the screen is the
  // keyboard. Left to right is the scale, bottom to top is the register.
  const pointers = new Map();
  window.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch") return;
    const cols = 12;
    const col = Math.min(cols - 1, Math.floor((e.clientX / innerWidth) * cols));
    const row = Math.min(3, Math.floor((1 - e.clientY / innerHeight) * 4));
    const id = "p" + e.pointerId;
    pointers.set(e.pointerId, id);
    held.add(id);
    const midi = synth.noteFor(col, row);
    synth.start(id, midi, 0.85);
    pulse();
    noteDot(e.clientX / innerWidth, e.clientY / innerHeight, midi, 0.85);
    hit();
  });
  const release = (e) => {
    const id = pointers.get(e.pointerId);
    if (id) { synth.stop(id); pointers.delete(e.pointerId); held.delete(id); hit(); }
  };
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);

  // Peek at today's patch from the console: good.patch
  // Trigger the wave without earning it: good.wave()
  window.good = {
    get patch() { return synth.patch; },
    wave() { const recipe = synth.celebrate(); water.start(); return recipe; },
  };
})();
