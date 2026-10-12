/* Wires up the interactive parts of the home page: the Shruti tanpura, the raag clock and its swara keys,
   the programme finder and the contact slip. Written as plain DOM code; initLanding() returns a cleanup
   that stops sound, clears timers and removes listeners when React unmounts the page. */
export function initLanding() {
  const controller = new AbortController();
  const signal = controller.signal;
  const intervals = [];
  const track = (id) => { intervals.push(id); return id; };


  /* ---------- Swaras ---------- */
  const SWARAS = [
    { dv: "सा", ro: "Sa" }, { dv: "रे", ro: "Re", k: 1 }, { dv: "रे", ro: "Re" }, { dv: "ग", ro: "Ga", k: 1 }, { dv: "ग", ro: "Ga" },
    { dv: "म", ro: "Ma" }, { dv: "म", ro: "Ma", t: 1 }, { dv: "प", ro: "Pa" }, { dv: "ध", ro: "Dha", k: 1 }, { dv: "ध", ro: "Dha" },
    { dv: "नि", ro: "Ni", k: 1 }, { dv: "नि", ro: "Ni" }, { dv: "सां", ro: "Sa'" }
  ];
  const cls = (i) => SWARAS[i].k ? "komal" : SWARAS[i].t ? "tivra" : "";

  /* Kali/safed pitch names used on the harmonium */
  const PITCHES = ["Safed 1 · C", "Kali 1 · C♯", "Safed 2 · D", "Kali 2 · D♯", "Safed 3 · E", "Safed 4 · F", "Kali 3 · F♯", "Safed 5 · G", "Kali 4 · G♯", "Safed 6 · A", "Kali 5 · A♯", "Safed 7 · B"];
  const pitchSel = document.createElement("select"); /* mirrors the keyboard for code that reads the pitch */
  PITCHES.forEach((p, i) => { const o = document.createElement("option"); o.value = i; o.textContent = p; pitchSel.appendChild(o); });
  let saIndex = 1;
  try { const s = localStorage.getItem("som-sa"); if (s !== null && PITCHES[+s]) saIndex = +s; } catch {}
  pitchSel.value = saIndex;
  /* Sa sits in C3–B3 for a comfortable singing register */
  function sa() { const c = document.getElementById("cents"); return 130.81 * Math.pow(2, saIndex / 12 + (c ? +c.value : 0) / 1200); }

  /* ---------- Sound ----------
     Every sound is rendered in the page as a real audio clip (16-bit WAV) and played through an
     <audio> element. Phones play that even with the silent switch on, which mutes Web Audio.
     If the element can't play a clip, the same samples go through Web Audio instead. */
  const SR = 44100;
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}

  /* Harmonium voice. A free reed gives a bright, buzzy wave with a strong mid-range, so each reed is a
     wavetable of many harmonics with a formant lift near 1.4 kHz. Two reeds tuned a few cents apart
     give the beating of a double-reed harmonium, and a slow swell imitates the bellows. */
  const TABLE = 4096, tables = {};
  function reedTable(freq) {
    const key = Math.round(freq);
    if (tables[key]) return tables[key];
    const t = new Float32Array(TABLE);
    for (let h = 1; h * freq < Math.min(7000, SR / 2 - 500); h++) {
      const fh = h * freq;
      const a = Math.pow(h, -0.85) * (1 + 1.3 * Math.exp(-Math.pow((fh - 1400) / 800, 2))) * (h % 2 ? 1 : 0.8);
      const ph = h * 0.7;
      for (let i = 0; i < TABLE; i++) t[i] += a * Math.sin(2 * Math.PI * h * i / TABLE + ph);
    }
    return (tables[key] = normalize(t, 1));
  }
  /* opts.loop: snap every reed to a whole number of cycles in the clip so it loops without a click */
  function addHarmonium(out, start, freq, dur, amp, opts) {
    opts = opts || {};
    const n0 = Math.round(start * SR), len = Math.min(out.length - n0, Math.round(dur * SR));
    const L = opts.loop ? len / SR : 0;
    const snap = (f) => L ? Math.round(f * L) / L : f;
    const reeds = [snap(freq), snap(freq * Math.pow(2, 4 / 1200))];
    const tab = reedTable(freq);
    const att = (opts.attack || 0.07) * SR, rel = (opts.release || 0.12) * SR;
    const swellHz = L ? 2 / L : 0.6;
    for (let n = 0; n < len; n++) {
      const t = n / SR;
      let s = 0;
      for (let r = 0; r < 2; r++) {
        const p = (t * reeds[r]) % 1 * TABLE, i = p | 0, f = p - i;
        s += tab[i] + f * (tab[(i + 1) % TABLE] - tab[i]);
      }
      const env = opts.loop ? 1 : Math.min(1, n / att, (len - n) / rel);
      out[n0 + n] += amp * env * (1 + 0.06 * Math.sin(2 * Math.PI * swellHz * t)) * s * 0.5;
    }
  }
  /* A gentle low-pass for warmth, as the harmonium's wooden case softens the reeds */
  function warm(x, cutoff) { const k = 1 - Math.exp(-2 * Math.PI * cutoff / SR); let y = 0; for (let i = 0; i < x.length; i++) { y += k * (x[i] - y); x[i] = y; } return x; }
  function normalize(x, peak) { let m = 0; for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i])); if (m) for (let i = 0; i < x.length; i++) x[i] *= peak / m; return x; }

  function wavBytes(x) {
    const b = new ArrayBuffer(44 + x.length * 2), v = new DataView(b);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, "RIFF"); v.setUint32(4, 36 + x.length * 2, true); w(8, "WAVE"); w(12, "fmt ");
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, SR, true); v.setUint32(28, SR * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    w(36, "data"); v.setUint32(40, x.length * 2, true);
    for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true);
    return new Uint8Array(b);
  }
  function clip(samples) { return { samples, bytes: wavBytes(samples) }; }
  function srcFor(c, how) {
    if (how === "blob") return c.blob || (c.blob = URL.createObjectURL(new Blob([c.bytes], { type: "audio/wav" })));
    if (!c.data) { let s = ""; for (let i = 0; i < c.bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, c.bytes.subarray(i, i + 0x8000)); c.data = "data:audio/wav;base64," + btoa(s); }
    return c.data;
  }

  let ctx = null;
  function webAudio(c, loop) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error("no audio");
    if (!ctx) ctx = new AC();
    if (ctx.state === "suspended") ctx.resume();
    const buf = ctx.createBuffer(1, c.samples.length, SR); buf.getChannelData(0).set(c.samples);
    const node = ctx.createBufferSource(); node.buffer = buf; node.loop = !!loop; node.connect(ctx.destination);
    const t0 = ctx.currentTime; node.start();
    return { stop: () => { try { node.stop(); } catch {} }, time: () => ctx.currentTime - t0 };
  }
  /* Tries <audio> with a blob URL, then a data URL, then Web Audio; remembers what worked */
  let how = "blob";
  async function play(c, loop) {
    while (how !== "webaudio") {
      const a = new Audio(); a.loop = !!loop; a.src = srcFor(c, how);
      try { await a.play(); return { stop: () => { a.pause(); a.removeAttribute("src"); a.load(); }, time: () => a.currentTime }; }
      catch { how = how === "blob" ? "data" : "webaudio"; }
    }
    return webAudio(c, loop);
  }

  /* ---------- Shruti: recorded tanpura loops ----------
     Each pitch is a 45-second recording cut into a seamless loop, with half a second of the loop's own
     wrap-around on each side, so looping from 0.5 s to 45.5 s never clicks. */
  const FILES = ["C", "Csharp", "D", "Dsharp", "E", "F", "Fsharp", "G", "Gsharp", "A", "Asharp", "B"];
  const LOOP_START = 0.5, LOOP_END = 45.5;
  const stringsBox = document.querySelector(".strings");
  const droneBtn = document.getElementById("drone");
  const soundStatus = document.getElementById("sound-status");
  const volEl = document.getElementById("vol"), centsEl = document.getElementById("cents"), centsOut = document.getElementById("cents-out");
  try { const v = localStorage.getItem("som-vol"); if (v !== null) volEl.value = v; const c = localStorage.getItem("som-cents"); if (c !== null) centsEl.value = c; } catch {}
  const rate = () => Math.pow(2, +centsEl.value / 1200);
  const vol = () => Math.pow(+volEl.value / 100, 1.6);

  /* Keyboard */
  const kb = document.getElementById("kb");
  const WHITE = [0, 2, 4, 5, 7, 9, 11], BLACK = [[1, 1], [3, 2], [6, 4], [8, 5], [10, 6]]; /* [pitch, after white key n] */
  const keyBtns = [];
  const addKey = (i, cls, style) => {
    const [name, west] = PITCHES[i].split(" · ");
    const b = document.createElement("button"); b.type = "button"; b.className = cls;
    if (style) b.style.left = style;
    b.setAttribute("aria-label", name + ", " + west);
    b.innerHTML = `<span class="kw">${west}</span><span class="kn">${name.replace("Safed ", "S").replace("Kali ", "K")}</span>`;
    b.addEventListener("click", () => setSa(i), { signal });
    kb.appendChild(b); keyBtns[i] = b;
  };
  WHITE.forEach(i => addKey(i, "w"));
  BLACK.forEach(([i, n]) => addKey(i, "b", `calc(${n} * (100% + 3px) / 7 - 1.5px)`));

  function paintSa() {
    keyBtns.forEach((b, i) => b.setAttribute("aria-pressed", i === saIndex ? "true" : "false"));
    document.getElementById("sa-name").textContent = PITCHES[saIndex];
  }

  /* Audio: Web Audio for gapless looping, crossfades and the string meter. A silent <audio> element plays
     alongside so iPhones route sound to the speaker even when the silent switch is on. */
  let master = null, analyser = null, current = null, fallback = null, unlock = null, loading = false;
  const buffers = {};
  function getCtx() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (!master) {
      master = ctx.createGain(); master.gain.value = vol();
      analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
      master.connect(analyser); analyser.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  function startUnlock() {
    if (unlock) return;
    unlock = new Audio(srcFor(clip(new Float32Array(SR / 2)), "blob")); unlock.loop = true;
    unlock.play().catch(() => {});
  }
  function decode(buf) { return new Promise((res, rej) => { const p = ctx.decodeAudioData(buf, res, rej); if (p && p.then) p.then(res, rej); }); }
  async function loadBuffer(i) {
    if (buffers[i]) return buffers[i];
    const r = await fetch("/tanpura/" + FILES[i] + ".mp3");
    if (!r.ok) throw new Error("load " + r.status);
    return (buffers[i] = await decode(await r.arrayBuffer()));
  }
  function startSource(buf, fade) {
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf; src.loop = true; src.loopStart = LOOP_START; src.loopEnd = Math.min(LOOP_END, buf.duration);
    src.playbackRate.value = rate();
    g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(1, ctx.currentTime + fade);
    src.connect(g); g.connect(master); src.start(0, LOOP_START);
    return { src, g };
  }
  function fadeOut(v, secs) {
    if (!v) return;
    const t = ctx.currentTime; v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t + secs);
    try { v.src.stop(t + secs + 0.05); } catch {}
  }
  function setPlaying(on) {
    droneBtn.setAttribute("aria-pressed", on ? "true" : "false");
    droneBtn.setAttribute("aria-label", on ? "Stop tanpura" : "Play tanpura");
    if (on) meter(); else stringsBox.style.setProperty("--amp", 0);
  }
  const playing = () => !!(current || fallback);

  async function startDrone() {
    if (loading) return;
    loading = true; droneBtn.dataset.loading = "true";
    soundStatus.textContent = buffers[saIndex] ? "" : "Loading the tanpura…";
    const want = saIndex;
    try {
      if (!getCtx()) throw new Error("no web audio");
      startUnlock();
      const buf = await loadBuffer(want);
      if (want !== saIndex) { loading = false; droneBtn.dataset.loading = "false"; return startDrone(); }
      current = startSource(buf, 1.2);
      soundStatus.textContent = "";
    } catch {
      /* Fall back to a plain looping <audio> element */
      try {
        fallback = new Audio("/tanpura/" + FILES[saIndex] + ".mp3"); fallback.loop = true;
        fallback.preservesPitch = false; fallback.playbackRate = rate(); fallback.volume = vol();
        await fallback.play(); fallback.currentTime = LOOP_START;
        soundStatus.textContent = "";
      } catch {
        fallback = null;
        soundStatus.textContent = "The tanpura couldn't play here. Check your volume and connection, then try again.";
      }
    }
    loading = false; droneBtn.dataset.loading = "false";
    setPlaying(playing());
    if (playing()) timerStart();
  }
  function stopDrone(fade) {
    if (current) { fadeOut(current, fade || 0.4); current = null; }
    if (fallback) { fallback.pause(); fallback = null; }
    if (unlock) { unlock.pause(); unlock = null; }
    setPlaying(false); timerPause();
  }
  droneBtn.addEventListener("click", () => playing() ? stopDrone() : startDrone(), { signal });

  async function setSa(i) {
    saIndex = i; pitchSel.value = i; paintSa();
    try { localStorage.setItem("som-sa", i); } catch {}
    if (fallback) { stopDrone(); return startDrone(); }
    if (current) {
      try {
        soundStatus.textContent = buffers[i] ? "" : "Loading the tanpura…";
        const buf = await loadBuffer(i);
        if (i !== saIndex || !current) return;
        fadeOut(current, 0.8); current = startSource(buf, 0.8);
        soundStatus.textContent = "";
      } catch { soundStatus.textContent = "That pitch couldn't load. Check your connection and pick it again."; }
    }
  }
  pitchSel.addEventListener("change", () => setSa(+pitchSel.value), { signal });

  volEl.addEventListener("input", () => {
    if (master) master.gain.setTargetAtTime(vol(), ctx.currentTime, 0.05);
    if (fallback) fallback.volume = vol();
    try { localStorage.setItem("som-vol", volEl.value); } catch {}
  }, { signal });
  function showCents() { const c = +centsEl.value; centsOut.textContent = (c > 0 ? "+" : "") + c + " ¢"; }
  centsEl.addEventListener("input", () => {
    showCents();
    if (current) current.src.playbackRate.setTargetAtTime(rate(), ctx.currentTime, 0.05);
    if (fallback) fallback.playbackRate = rate();
    try { localStorage.setItem("som-cents", centsEl.value); } catch {}
  }, { signal });
  centsEl.addEventListener("dblclick", () => { centsEl.value = 0; centsEl.dispatchEvent(new Event("input")); }, { signal });

  /* The strings swell with the loudness of the recording */
  const td = new Uint8Array(1024);
  let smooth = 0;
  function meter() {
    if (!playing()) return;
    let amp = 0.35 + 0.15 * Math.sin(performance.now() / 600);
    if (current && analyser) {
      analyser.getByteTimeDomainData(td);
      let s = 0; for (let i = 0; i < td.length; i++) { const v = (td[i] - 128) / 128; s += v * v; }
      amp = Math.min(1, Math.sqrt(s / td.length) * 4.5);
    }
    smooth += (amp - smooth) * 0.25;
    stringsBox.style.setProperty("--amp", smooth.toFixed(3));
    requestAnimationFrame(meter);
  }

  /* Riyaz timer: counts practice time while the tanpura plays; with a target, it fades out at the end */
  const timeEl = document.getElementById("riyaz-time");
  let target = 0, elapsed = 0, tick = null;
  const fmt = (s) => String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(Math.floor(s % 60)).padStart(2, "0");
  function showTime() { timeEl.textContent = target ? fmt(Math.max(0, target * 60 - elapsed)) : fmt(elapsed); }
  function timerStart() {
    if (tick) return;
    tick = track(setInterval(() => {
      elapsed++; showTime();
      if (target && elapsed >= target * 60) {
        stopDrone(4); elapsed = 0;
        soundStatus.textContent = `Riyaz complete: ${target} minutes. Well done.`;
        showTime();
      }
    }, 1000));
  }
  function timerPause() { clearInterval(tick); tick = null; }
  document.querySelectorAll(".tchip").forEach(b => b.addEventListener("click", () => {
    target = +b.dataset.min; elapsed = 0; showTime();
    document.querySelectorAll(".tchip").forEach(x => x.setAttribute("aria-pressed", x === b ? "true" : "false"));
  }, { signal }));

  paintSa(); showCents(); showTime();

  /* ---------- Swara and aaroh clips ---------- */
  const noteClips = {};
  function noteClip(i) {
    const k = saIndex + ":" + document.getElementById("cents").value + ":" + i;
    if (noteClips[k]) return noteClips[k];
    const x = new Float32Array(Math.round(1.1 * SR)); addHarmonium(x, 0, sa() * Math.pow(2, i / 12), 1.1, 1);
    return (noteClips[k] = clip(normalize(warm(x, 4200), 0.75)));
  }
  const NOTE = 0.5;
  function aarohClip(seq) {
    const x = new Float32Array(Math.round((seq.length * NOTE + 0.7) * SR));
    seq.forEach((n, j) => addHarmonium(x, j * NOTE, sa() * Math.pow(2, n / 12), j === seq.length - 1 ? 1.2 : NOTE + 0.05, 1, { attack: 0.04, release: 0.06 }));
    return clip(normalize(warm(x, 4200), 0.75));
  }
  let notePlaying = null;
  async function playNote(c) {
    if (notePlaying) notePlaying.stop();
    const st = document.getElementById("note-status");
    try { notePlaying = await play(c, false); st.textContent = ""; return true; }
    catch { st.textContent = "This browser blocked sound. Check your volume and try again, or open the page in another browser."; return false; }
  }

  /* ---------- Raag clock ---------- */
  const PRAHARS = [
    { start: 6, name: "Early morning", raags: ["Bhairav", "Ahir Bhairav"] },
    { start: 9, name: "Late morning", raags: ["Todi", "Asavari"] },
    { start: 12, name: "Midday", raags: ["Brindavani Sarang"] },
    { start: 15, name: "Afternoon", raags: ["Bhimpalasi", "Multani"] },
    { start: 18, name: "Sunset and evening", raags: ["Yaman", "Bhupali", "Marwa"] },
    { start: 21, name: "Night", raags: ["Bihag", "Desh"] },
    { start: 0, name: "Midnight", raags: ["Malkauns", "Darbari Kanada", "Bageshree"] },
    { start: 3, name: "Before dawn", raags: ["Lalit"] }
  ];
  const RAAGS = {
    "Bhairav": { thaat: "Bhairav", mood: "Devotional, grave", aaroh: [0, 1, 4, 5, 7, 8, 11, 12], notes: [0, 1, 4, 5, 7, 8, 11] },
    "Ahir Bhairav": { thaat: "Bhairav", mood: "Gentle, dawn-lit", aaroh: [0, 1, 4, 5, 7, 9, 10, 12], notes: [0, 1, 4, 5, 7, 9, 10] },
    "Todi": { thaat: "Todi", mood: "Pleading, intense", aaroh: [0, 1, 3, 6, 7, 8, 11, 12], notes: [0, 1, 3, 6, 7, 8, 11] },
    "Asavari": { thaat: "Asavari", mood: "Serious, reflective", aaroh: [0, 2, 5, 7, 8, 12], notes: [0, 2, 3, 5, 7, 8, 10] },
    "Brindavani Sarang": { thaat: "Kafi", mood: "Bright, cooling", aaroh: [0, 2, 5, 7, 11, 12], notes: [0, 2, 5, 7, 10, 11] },
    "Bhimpalasi": { thaat: "Kafi", mood: "Longing, tender", aaroh: [0, 3, 5, 7, 10, 12], notes: [0, 2, 3, 5, 7, 9, 10] },
    "Multani": { thaat: "Todi", mood: "Restless, glowing", aaroh: [0, 3, 6, 7, 11, 12], notes: [0, 1, 3, 6, 7, 8, 11] },
    "Yaman": { thaat: "Kalyan", mood: "Serene, devotional", aaroh: [0, 2, 4, 6, 7, 9, 11, 12], notes: [0, 2, 4, 6, 7, 9, 11] },
    "Bhupali": { thaat: "Kalyan", mood: "Calm, open", aaroh: [0, 2, 4, 7, 9, 12], notes: [0, 2, 4, 7, 9] },
    "Marwa": { thaat: "Marwa", mood: "Tense, twilight", aaroh: [0, 1, 4, 6, 9, 11, 12], notes: [0, 1, 4, 6, 9, 11] },
    "Bihag": { thaat: "Bilawal", mood: "Romantic, joyful", aaroh: [0, 4, 5, 7, 11, 12], notes: [0, 2, 4, 5, 6, 7, 9, 11] },
    "Desh": { thaat: "Khamaj", mood: "Monsoon, romantic", aaroh: [0, 2, 5, 7, 11, 12], notes: [0, 2, 4, 5, 7, 9, 10, 11] },
    "Malkauns": { thaat: "Bhairavi", mood: "Deep, meditative", aaroh: [0, 3, 5, 8, 10, 12], notes: [0, 3, 5, 8, 10] },
    "Darbari Kanada": { thaat: "Asavari", mood: "Majestic, solemn", aaroh: [0, 2, 3, 5, 7, 8, 10, 12], notes: [0, 2, 3, 5, 7, 8, 10] },
    "Bageshree": { thaat: "Kafi", mood: "Yearning, quiet", aaroh: [0, 3, 5, 9, 10, 12], notes: [0, 2, 3, 5, 7, 9, 10] },
    "Lalit": { thaat: "Marwa", mood: "Mysterious, awakening", aaroh: [0, 1, 4, 5, 6, 8, 11, 12], notes: [0, 1, 4, 5, 6, 8, 11] }
  };
  const fmtH = (h) => { const hh = ((h % 24) + 24) % 24; const ap = hh < 12 ? "am" : "pm"; const d = hh % 12 === 0 ? 12 : hh % 12; return d + " " + ap; };
  const praharOf = (h) => PRAHARS.findIndex(p => h >= p.start && h < p.start + 3);

  const svg = document.getElementById("clock-svg");
  const NS = "http://www.w3.org/2000/svg";
  const el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const ang = (h) => (h / 24) * 2 * Math.PI - Math.PI / 2; /* midnight at the top */
  const pt = (h, r) => [Math.cos(ang(h)) * r, Math.sin(ang(h)) * r];
  function arcPath(h0, h1, r0, r1) {
    const [a, b] = pt(h0, r1), [c, d] = pt(h1, r1), [e, f] = pt(h1, r0), [g, h] = pt(h0, r0);
    return `M${a} ${b} A${r1} ${r1} 0 0 1 ${c} ${d} L${e} ${f} A${r0} ${r0} 0 0 0 ${g} ${h} Z`;
  }
  const arcs = [];
  PRAHARS.forEach((p, i) => {
    const path = el("path", { d: arcPath(p.start + 0.06, p.start + 2.94, 92, 150), class: "arc", tabindex: "0", role: "button", "aria-label": p.name + ", " + fmtH(p.start) + " to " + fmtH(p.start + 3) });
    path.addEventListener("click", () => selectPrahar(i), { signal });
    path.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); selectPrahar(i); } }, { signal });
    svg.appendChild(path); arcs.push(path);
    const [tx, ty] = pt(p.start + 1.5, 121);
    const t = el("text", { x: tx, y: ty + 5, "text-anchor": "middle", "font-family": "Rozha One, Georgia, serif", "font-size": "15", "pointer-events": "none" });
    t.textContent = ["१", "२", "३", "४", "५", "६", "७", "८"][i];
    svg.appendChild(t); p.label = t;
  });
  [0, 6, 12, 18].forEach(h => {
    const [x, y] = pt(h, 163);
    const t = el("text", { x, y: y + 4, "text-anchor": "middle", "font-family": "IBM Plex Mono, monospace", "font-size": "10", fill: "var(--muted)" });
    t.textContent = fmtH(h); svg.appendChild(t);
  });
  const sun = el("circle", { cx: 0, cy: 0, r: 70, fill: "var(--surface)", stroke: "var(--line)" });
  svg.appendChild(sun);
  const centerT = el("text", { x: 0, y: -4, "text-anchor": "middle", "font-family": "Rozha One, Georgia, serif", "font-size": "22", fill: "var(--ink)" });
  const centerS = el("text", { x: 0, y: 18, "text-anchor": "middle", "font-family": "IBM Plex Mono, monospace", "font-size": "10", fill: "var(--muted)" });
  svg.appendChild(centerT); svg.appendChild(centerS);
  const needle = el("line", { x1: 0, y1: 0, x2: 0, y2: -152, stroke: "var(--accent)", "stroke-width": 2.5, "stroke-linecap": "round" });
  const hub = el("circle", { cx: 0, cy: 0, r: 4, fill: "var(--accent)" });
  svg.insertBefore(needle, sun.nextSibling); svg.appendChild(hub);

  let currentPrahar = 0, currentRaag = null;
  function drawNow() {
    const d = new Date(); const h = d.getHours() + d.getMinutes() / 60;
    const [x, y] = pt(h, 152); needle.setAttribute("x2", x); needle.setAttribute("y2", y);
    centerT.textContent = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    centerS.textContent = "your time";
    return h;
  }
  function paintArcs() {
    const nowP = praharOf(new Date().getHours());
    arcs.forEach((a, i) => {
      const sel = i === currentPrahar;
      a.setAttribute("fill", sel ? "var(--accent)" : i === nowP ? "var(--accent-soft)" : "var(--surface)");
      a.setAttribute("stroke", sel ? "var(--accent)" : "var(--line)");
      PRAHARS[i].label.setAttribute("fill", sel ? "#1D1A3A" : "var(--ink)");
    });
  }

  const listEl = document.getElementById("raag-list");
  function selectPrahar(i) {
    currentPrahar = i; const p = PRAHARS[i];
    const nowP = praharOf(new Date().getHours());
    document.getElementById("prahar-when").textContent = "Prahar " + (i + 1) + " · " + fmtH(p.start) + " to " + fmtH(p.start + 3) + (i === nowP ? " · now" : "");
    document.getElementById("prahar-name").textContent = p.name;
    listEl.innerHTML = "";
    p.raags.forEach((r) => {
      const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = r;
      b.addEventListener("click", () => selectRaag(r), { signal }); listEl.appendChild(b);
    });
    paintArcs(); selectRaag(p.raags[0]);
  }

  const keysEl = document.getElementById("keys");
  const keyEls = SWARAS.map((s, i) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "key";
    b.setAttribute("aria-label", (s.k ? "komal " : s.t ? "tivra " : "") + s.ro);
    b.innerHTML = `<span class="dv ${cls(i)}">${s.dv}</span><span class="ro">${s.ro}</span>`;
    b.addEventListener("click", () => { playNote(noteClip(i)); flash(i, 600); }, { signal });
    keysEl.appendChild(b); return b;
  });
  function flash(i, ms) { keyEls[i].classList.add("lit"); setTimeout(() => keyEls[i].classList.remove("lit"), ms); }

  function selectRaag(name) {
    currentRaag = name; const r = RAAGS[name];
    [...listEl.children].forEach(c => c.setAttribute("aria-pressed", c.textContent === name ? "true" : "false"));
    document.getElementById("raag-meta").innerHTML = `<span>Raag <b>${name}</b></span><span>Thaat <b>${r.thaat}</b></span><span>Mood <b>${r.mood}</b></span>`;
    document.getElementById("raag-aaroh").innerHTML = "Aaroh&nbsp;&nbsp;" + r.aaroh.map(i => `<span class="${cls(i)}">${SWARAS[i].ro}</span>`).join(" &nbsp;");
    const set = new Set(r.notes.concat([12]));
    keyEls.forEach((k, i) => k.classList.toggle("in", set.has(i)));
  }
  document.getElementById("play-aaroh").addEventListener("click", async () => {
    if (!currentRaag) return;
    const seq = RAAGS[currentRaag].aaroh;
    if (!(await playNote(aarohClip(seq)))) return;
    seq.forEach((n, j) => setTimeout(() => flash(n, NOTE * 900), j * NOTE * 1000 + 30));
  }, { signal });

  drawNow();
  currentPrahar = praharOf(new Date().getHours());
  selectPrahar(currentPrahar);
  track(setInterval(() => { drawNow(); }, 30000));

  /* ---------- Programme finder ---------- */
  const answers = {};
  const progs = [...document.querySelectorAll(".program")];
  const resultEl = document.getElementById("finder-result");
  const NAMES = { hindustani: "Foundations of Hindustani Vocals", bollywood: "Bollywood & Contemporary Vocals", riyaz: "Riyaz for Working Professionals", karaoke: "Karaoke Pro", kids: "Kids Tune Factory" };
  document.querySelectorAll("#finder .chip").forEach(b => b.addEventListener("click", () => {
    const q = b.dataset.q; answers[q] = b.dataset.v;
    document.querySelectorAll(`#finder .chip[data-q="${q}"]`).forEach(x => x.setAttribute("aria-pressed", x === b ? "true" : "false"));
    const left = ["0", "1", "2"].filter(k => !answers[k]).length;
    if (left) { resultEl.textContent = left === 1 ? "One more answer and we'll mark a programme." : `${left} more answers and we'll mark a programme.`; return; }
    let pick;
    if (answers[0] === "kid") pick = answers[1] === "classical" ? "hindustani" : "kids";
    else if (answers[2] === "little") pick = "riyaz";
    else if (answers[1] === "karaoke") pick = "karaoke";
    else if (answers[1] === "film") pick = "bollywood";
    else pick = "hindustani";
    const why = {
      kids: "Songs, games and the basics of music in a small, friendly group.",
      riyaz: "Short daily plans with weekend corrections keep you moving even in a busy week.",
      karaoke: "You'll master popular songs that suit your voice and learn to sing them with confidence.",
      bollywood: "You'll work on songs that suit your range, with expression and mic technique.",
      hindustani: answers[0] === "kid" ? "Hindustani classical is open to children from 7, and builds a strong foundation." : answers[1] === "both" ? "Classical fundamentals make every other style easier later. Start here." : "Swaras, alankars and your first bandish, with a weekly live class."
    }[pick];
    progs.forEach(p => p.classList.toggle("match", p.dataset.p === pick));
    resultEl.innerHTML = `We suggest <b>${NAMES[pick]}</b>. ${why}`;
    const sel = document.getElementById("f-interest"); sel.value = NAMES[pick];
  }, { signal }));

  /* ---------- Contact ---------- */
  function copy(text, btn, done) {
    const ok = () => { const o = btn.textContent; btn.textContent = done; setTimeout(() => btn.textContent = o, 1600); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(ok, () => fallback());
    } else fallback();
    function fallback() { btn.textContent = "Select the text and copy"; }
  }
  document.getElementById("copy-mail").addEventListener("click", (e) => copy("info@soundofmusesacademy.com", e.currentTarget, "Copied"), { signal });

  const form = document.getElementById("interest");
  const fields = ["f-name", "f-where", "f-interest", "f-msg"];
  try { const saved = JSON.parse(localStorage.getItem("som-draft") || "{}"); fields.forEach(f => { if (saved[f]) document.getElementById(f).value = saved[f]; }); } catch {}
  form.addEventListener("input", () => { try { const o = {}; fields.forEach(f => o[f] = document.getElementById(f).value); localStorage.setItem("som-draft", JSON.stringify(o)); } catch {} }, { signal });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("f-name").value.trim();
    const status = document.getElementById("form-status");
    if (!name) { status.textContent = "Add your name so we know who to reply to."; document.getElementById("f-name").focus(); return; }
    const where = document.getElementById("f-where").value.trim();
    const interest = document.getElementById("f-interest").value;
    const msg = document.getElementById("f-msg").value.trim();
    const sa = PITCHES[saIndex].split(" · ")[0];
    const text = `To: info@soundofmusesacademy.com\nSubject: ${interest} — ${name}\n\nNamaste,\n\nI'm ${name}${where ? " (" + where + ")" : ""} and I'm interested in ${interest}.\n${msg ? "\n" + msg + "\n" : ""}\nMy Sa feels comfortable around ${sa}.\n\nThank you,\n${name}`;
    document.getElementById("draft-text").textContent = text;
    document.getElementById("draft").hidden = false;
    status.textContent = "Your message is ready below. Copy it into your email app and send it to us.";
  }, { signal });
  document.getElementById("copy-draft").addEventListener("click", (e) => copy(document.getElementById("draft-text").textContent, e.currentTarget, "Copied"), { signal });


  return () => {
    controller.abort();
    intervals.forEach(clearInterval);
    stopDrone();
    if (notePlaying) notePlaying.stop();
    ["kb", "keys", "clock-svg", "raag-list"].forEach((id) => { const el = document.getElementById(id); if (el) el.innerHTML = ""; });
  };
}
