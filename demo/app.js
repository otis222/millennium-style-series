/**
 * Millennium Prize Problems — AI Gijinka Trilogy (21:9 Multi-Layer Live2D + Dynamic UI Engine)
 * Combines:
 *   1. True Multi-Layer Live2D WebGL1 Engine (`live2dEngine.js` + `live2d/{01_gemini,02_claude,03_gpt}/rig.json`):
 *      - 19–20 semantically decomposed ArtMesh layers (See-through LayerDiff + Anime2.5DRig physics)
 *      - Real AI-drawn closed-eye sprite crossfade (`eye_close`) + off-screen FBO sclera clipping for iris gaze
 *      - 120Hz double-spring hair, sleeve, ribbon, and dragon tail/wing physics over zero-warp clean background plates
 *      - True per-layer 2.5D depth parallax behind crisp foreground right-side UI cards (`cards_*.webp`)
 *      - Deterministic `?theme=0|1|2&hud=0|1&pose=rest|blink|left|right` query hooks for automated QA capture
 *   2. Canvas 2D 60fps Dynamic Mathematical UI Layer (`3840x1646` coordinate space):
 *      - Official Steam Wallpaper Engine `wallpaperRegisterAudioListener` + `wallpaperPropertyListener`
 *      - Browser Web Audio API microphone fallback + organic mathematical harmonic synthesizer
 *      - Hand-painted rotating polar astrolabe / vortex sprites + sweeping radar rings
 *      - Real-time animated mathematical curves + spring-damped audio-reactive bar histograms
 *      - Fingertip energy field particles + cutaway holographic shimmer + Swiss editorial clock
 */

(() => {
  "use strict";

  const STAGE_W = 3840;
  const STAGE_H = 1646;

  // Theme-specific pixel-exact anchors & facial rig landmarks measured on 3840x1646 Phase 4 plates
  const THEMES = [
    {
      id: 0,
      name: "Gemini · P vs NP",
      eqTag: "P ⊆ NP · ARCHIVE 01",
      posterSrc: "assets/poster_01_gemini.webp",
      plateSrc: "assets/plate_01_gemini.webp",
      cardsSrc: "assets/cards_01_gemini.webp",
      live2dManifest: "live2d/01_gemini/rig.json",
      emblemSrc: "assets/emblem_01_gemini.png",
      rig: {
        eyeL: { cx: 2306, cy: 452, rx: 44, ry: 27 },
        eyeR: { cx: 2465, cy: 497, rx: 42, ry: 27 },
        eyeAngleRad: (14.0 * Math.PI) / 180,
        breathCenter: [2380, 960],
        windDir: [1.0, 0.75],
        lidColor: [0.76, 0.68, 0.69],
        lashColor: [0.18, 0.14, 0.20],
      },
      polar: { cx: 3265, cy: 374, r: 146, spinSpeed: 0.11, ringColor: "rgba(154, 168, 245, 0.52)", sweepColor: [130, 146, 255] },
      curveBox: { x: 3376, y: 706, w: 268, h: 214 },
      bars: {
        xs: [3421, 3461, 3501, 3541, 3581, 3621],
        width: 26,
        baseY: 1090,
        maxH: 122,
        colors: ["#1B264B", "#253463", "#405B8F", "#939EC4", "#C8A6DE", "#B29D6C"],
        baseHeights: [0.84, 0.88, 0.80, 0.72, 0.78, 0.82],
      },
      spark: { x: 924, y: 868, color: [188, 198, 255], core: "#FFFFFF", accent: "#B49BFF" },
      halo: { x: 2340, y: 530, r: 540, color: [206, 200, 255] },
      cutaway: { x: 3090, y: 1004, w: 284, h: 461 },
      field: { x: 180, y: 240, w: 1320, h: 1180 },
      particlePalette: ["rgba(166,184,255,", "rgba(218,186,255,", "rgba(255,246,216,"],
    },
    {
      id: 1,
      name: "Claude · Riemann Hypothesis",
      eqTag: "Re(s) = 1/2 · ARCHIVE 02",
      posterSrc: "assets/poster_02_claude.webp",
      plateSrc: "assets/plate_02_claude.webp",
      cardsSrc: "assets/cards_02_claude.webp",
      live2dManifest: "live2d/02_claude/rig.json",
      emblemSrc: "assets/emblem_02_claude.png",
      rig: {
        eyeL: { cx: 2070, cy: 394, rx: 35, ry: 22 },
        eyeR: { cx: 2170, cy: 344, rx: 42, ry: 26 },
        eyeAngleRad: (-20.0 * Math.PI) / 180,
        breathCenter: [2160, 880],
        windDir: [-1.0, 0.65],
        lidColor: [0.75, 0.66, 0.60],
        lashColor: [0.22, 0.14, 0.11],
      },
      polar: { cx: 3174, cy: 438, r: 156, spinSpeed: 0.085, ringColor: "rgba(226, 174, 114, 0.52)", sweepColor: [228, 134, 72] },
      curveBox: { x: 3296, y: 692, w: 324, h: 226 },
      bars: {
        xs: [3338, 3363, 3388, 3413, 3438, 3463, 3488, 3514],
        width: 18,
        baseY: 1072,
        maxH: 128,
        colors: ["#2E313B", "#A64522", "#2E313B", "#B54D26", "#C3A385", "#C9B398", "#B69B68", "#A58C5A"],
        baseHeights: [0.92, 0.90, 0.90, 0.88, 0.68, 0.56, 0.28, 0.28],
      },
      spark: { x: 1108, y: 846, color: [255, 206, 136], core: "#FFF9EA", accent: "#E37640" },
      zeros: [538, 676, 788, 1108],
      halo: { x: 2180, y: 440, r: 540, color: [255, 224, 182] },
      cutaway: { x: 2974, y: 968, w: 350, h: 507 },
      field: { x: 170, y: 240, w: 1260, h: 1180 },
      particlePalette: ["rgba(255,212,148,", "rgba(228,118,64,", "rgba(255,244,224,"],
    },
    {
      id: 2,
      name: "ChatGPT · Navier-Stokes",
      eqTag: "∇·u = 0 · ARCHIVE 03",
      posterSrc: "assets/poster_03_gpt.webp",
      plateSrc: "assets/plate_03_gpt.webp",
      cardsSrc: "assets/cards_03_gpt.webp",
      live2dManifest: "live2d/03_gpt/rig.json",
      emblemSrc: "assets/emblem_03_gpt.png",
      rig: {
        eyeL: { cx: 2204, cy: 486, rx: 35, ry: 22 },
        eyeR: { cx: 2304, cy: 435, rx: 42, ry: 25 },
        eyeAngleRad: (-17.0 * Math.PI) / 180,
        breathCenter: [2360, 980],
        windDir: [-1.15, 0.85],
        lidColor: [0.79, 0.75, 0.76],
        lashColor: [0.24, 0.24, 0.30],
      },
      polar: { cx: 3456, cy: 400, r: 150, spinSpeed: -0.22, ringColor: "rgba(118, 222, 212, 0.52)", sweepColor: [72, 214, 200] },
      curveBox: { x: 3434, y: 752, w: 248, h: 164 },
      bars: {
        xs: [3444, 3467, 3489, 3511, 3533, 3555, 3577, 3599, 3622, 3644],
        width: 15,
        baseY: 1134,
        maxH: 172,
        colors: ["#263A3B", "#1E5B57", "#2A3236", "#2B3C3E", "#335B5B", "#3C7572", "#4E948E", "#8FB3B5", "#BDC5C9", "#BCB49F"],
        baseHeights: [0.06, 0.16, 0.24, 0.34, 0.48, 0.62, 0.74, 0.80, 0.90, 0.96],
      },
      spark: { x: 1255, y: 825, color: [108, 238, 224], core: "#ECFFFD", accent: "#39B5A8" },
      halo: { x: 2310, y: 490, r: 510, color: [194, 240, 236] },
      cutaway: { x: 3210, y: 995, w: 320, h: 460 },
      field: { x: 180, y: 230, w: 1380, h: 1160 },
      particlePalette: ["rgba(116,240,228,", "rgba(220,248,246,", "rgba(182,208,236,"],
    },
  ];

  // Runtime state
  const state = {
    themeIndex: 0,
    prevThemeIndex: 0,
    themeMix: 1.0,
    slideshow: false,
    slideshowTimer: 0,
    slideshowInterval: 45,
    fitMode: "contain",
    parallaxStrength: 0.55,
    charMotion: 1.0,
    eyeBlinkEnabled: true,
    forceBlink: null,
    audioReactivity: 1.15,
    particleDensity: 0.85,
    showClock: true,
    showHud: true,
    time: 0,
    mouseX: 0,
    mouseY: 0,
    smoothMouseX: 0,
    smoothMouseY: 0,
    bands: new Float32Array(16).fill(0.58),
    rawBands: new Float32Array(16).fill(0.58),
    peakHold: new Float32Array(16).fill(0.62),
    hasWallpaperAudio: false,
    lastWeAudioTs: 0,
    micActive: false,
    micAnalyser: null,
    micFreqData: null,
    isWallpaperEngine: typeof window.wallpaperRegisterAudioListener === "function",
  };

  // Organic Eye-Blink State Machine (realistic timing + occasional double-blink)
  const blink = {
    value: 0,
    phase: "open", // "open" | "closing" | "hold" | "opening"
    timer: 0,
    nextWait: 2.8 + Math.random() * 2.4,
    doubleQueued: false,
  };

  function updateBlink(dt) {
    if (state.forceBlink !== null) {
      blink.value = state.forceBlink;
      return blink.value;
    }
    if (!state.eyeBlinkEnabled || state.charMotion <= 0.01) {
      blink.value = Math.max(0, blink.value - dt * 8);
      return blink.value;
    }

    blink.timer += dt;
    if (blink.phase === "open") {
      blink.value = 0;
      if (blink.timer >= blink.nextWait) {
        blink.phase = "closing";
        blink.timer = 0;
        blink.doubleQueued = Math.random() < 0.24;
      }
    } else if (blink.phase === "closing") {
      const dur = 0.082;
      const t = Math.min(1, blink.timer / dur);
      blink.value = t * t * (3 - 2 * t);
      if (t >= 1) {
        blink.phase = "hold";
        blink.timer = 0;
      }
    } else if (blink.phase === "hold") {
      blink.value = 1;
      if (blink.timer >= 0.036) {
        blink.phase = "opening";
        blink.timer = 0;
      }
    } else if (blink.phase === "opening") {
      const dur = 0.145;
      const t = Math.min(1, blink.timer / dur);
      blink.value = 1 - (1 - Math.pow(1 - t, 2.2));
      if (t >= 1) {
        blink.value = 0;
        blink.phase = "open";
        blink.timer = 0;
        if (blink.doubleQueued) {
          blink.doubleQueued = false;
          blink.nextWait = 0.14; // quick cute double blink!
        } else {
          blink.nextWait = 3.2 + Math.random() * 3.4;
        }
      }
    }
    return blink.value;
  }

  // DOM Elements
  const live2dCanvas = document.getElementById("live2dCanvas");
  const canvas = document.getElementById("fxCanvas");
  const ctx = canvas.getContext("2d", { alpha: true });
  const stageWrapper = document.getElementById("stageWrapper");
  const clockEl = document.getElementById("editorialClock");
  const clockTimeEl = document.getElementById("clockTime");
  const clockDateEl = document.getElementById("clockDate");
  const clockEqEl = document.getElementById("clockEq");
  const hudEl = document.getElementById("floatingHud");
  const posterEls = [
    document.getElementById("poster-0"),
    document.getElementById("poster-1"),
    document.getElementById("poster-2"),
  ];
  const plateEls = [
    document.getElementById("plate-0"),
    document.getElementById("plate-1"),
    document.getElementById("plate-2"),
  ];
  const cardsEls = [
    document.getElementById("cards-0"),
    document.getElementById("cards-1"),
    document.getElementById("cards-2"),
  ];

  // Initialize True Multi-Layer Live2D WebGL1 Engine (See-through + Anime2.5DRig)
  const live2d = window.Live2DWallpaperEngine && live2dCanvas ? new window.Live2DWallpaperEngine(live2dCanvas) : null;
  window.__live2d = live2d;
  const themeAssetsReady = [false, false, false];

  function ensureImgReady(el) {
    if (!el || !el.getAttribute("src")) return Promise.resolve(false);
    if (el.complete && el.naturalWidth > 0) {
      return el.decode ? el.decode().then(() => true).catch(() => true) : Promise.resolve(true);
    }
    return new Promise((resolve) => {
      el.addEventListener("load", () => {
        if (el.decode) el.decode().then(() => resolve(true)).catch(() => resolve(true));
        else resolve(true);
      }, { once: true });
      el.addEventListener("error", () => resolve(false), { once: true });
    });
  }

  function syncLive2DLayerVisibility(idx) {
    const active = Boolean(live2d && live2d.hasTheme(idx) && themeAssetsReady[idx]);
    document.body.classList.toggle("live2d-active", active);
    plateEls.forEach((el, i) => el && el.classList.toggle("active", active && i === idx));
    cardsEls.forEach((el, i) => el && el.classList.toggle("active", active && i === idx));
    if (live2d) live2d.setTheme(idx);
  }

  // Kick off async Live2D rig loading + wait for Clean Plate & Cards decode before hiding static poster (ZERO white flash!)
  if (live2d && live2d.supported) {
    THEMES.forEach((t, idx) => {
      if (!t.live2dManifest) return;
      Promise.all([
        live2d.loadTheme(idx, t.live2dManifest),
        ensureImgReady(plateEls[idx]),
        ensureImgReady(cardsEls[idx]),
      ]).then(([rigOk, plateOk, cardsOk]) => {
        if (rigOk && plateOk && cardsOk) {
          themeAssetsReady[idx] = true;
          if (state.themeIndex === idx) {
            syncLive2DLayerVisibility(idx);
          }
        }
      });
    });
  }

  // Preload rotating emblem sprites
  const emblemImgs = THEMES.map((t) => {
    const img = new Image();
    img.src = t.emblemSrc;
    return img;
  });

  // Particle pools
  const MAX_PARTICLES = 150;
  const particles = [];
  function resetParticle(p, theme, randomPos = false) {
    const f = theme.field;
    if (theme.id === 2) {
      p.x = randomPos ? f.x + Math.random() * f.w : theme.spark.x + (Math.random() - 0.5) * 420;
      p.y = randomPos ? f.y + Math.random() * f.h : theme.spark.y + (Math.random() - 0.5) * 340;
      p.vx = -(28 + Math.random() * 56);
      p.vy = (Math.random() - 0.5) * 26;
      p.size = 2.0 + Math.random() * 4.2;
      p.life = Math.random();
      p.maxLife = 4 + Math.random() * 6;
    } else {
      p.x = randomPos ? Math.random() * STAGE_W : f.x + Math.random() * (STAGE_W - 400);
      p.y = randomPos ? Math.random() * STAGE_H : f.y + f.h * (0.2 + Math.random() * 0.8);
      p.vx = (Math.random() - 0.5) * 14;
      p.vy = -(8 + Math.random() * 18);
      p.size = 1.8 + Math.random() * 4.5;
      p.life = Math.random();
      p.maxLife = 5 + Math.random() * 7;
    }
    p.phase = Math.random() * Math.PI * 2;
    p.colorIdx = Math.floor(Math.random() * 3);
    p.isStar = Math.random() < 0.28;
  }

  for (let i = 0; i < MAX_PARTICLES; i++) {
    const p = {};
    resetParticle(p, THEMES[0], true);
    particles.push(p);
  }

  function setTheme(idx, instant = false) {
    const clamped = ((idx % 3) + 3) % 3;
    if (instant || clamped === state.themeIndex) {
      state.prevThemeIndex = clamped;
      state.themeIndex = clamped;
      state.themeMix = 1.0;
    } else {
      state.prevThemeIndex = state.themeIndex;
      state.themeIndex = clamped;
      state.themeMix = 0.0;
    }
    document.body.classList.remove("theme-0", "theme-1", "theme-2");
    document.body.classList.add(`theme-${clamped}`);
    posterEls.forEach((el, i) => el.classList.toggle("active", i === clamped));
    syncLive2DLayerVisibility(clamped);
    document.querySelectorAll(".hud-btn[data-theme]").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.theme) === clamped);
    });
    clockEqEl.textContent = THEMES[clamped].eqTag;
    const theme = THEMES[clamped];
    for (let i = 0; i < particles.length; i++) {
      if (Math.random() < 0.5) resetParticle(particles[i], theme, true);
    }
  }

  function setFitMode(mode) {
    state.fitMode = mode === "cover" ? "cover" : "contain";
    document.body.classList.toggle("fit-cover", state.fitMode === "cover");
    document.body.classList.toggle("fit-contain", state.fitMode === "contain");
    document.getElementById("fitLabel").textContent = state.fitMode === "cover" ? "FILL" : "21:9";
    document.getElementById("btnFit").classList.toggle("on", state.fitMode === "cover");
  }

  function setCharMotion(val) {
    state.charMotion = Math.max(0, Math.min(2.0, val));
    const btn = document.getElementById("btnCharMotion");
    const lbl = document.getElementById("motionLabel");
    btn.classList.toggle("on", state.charMotion > 0.01);
    lbl.textContent = state.charMotion > 0.01 ? "LIVE" : "STILL";
  }

  function setShowClock(show) {
    state.showClock = Boolean(show);
    clockEl.classList.toggle("hidden", !state.showClock);
    document.getElementById("btnClock").classList.toggle("on", state.showClock);
  }

  function setShowHud(show) {
    state.showHud = Boolean(show);
    hudEl.classList.toggle("force-hidden", !state.showHud);
  }

  // Official Steam Wallpaper Engine Audio Listener
  if (typeof window.wallpaperRegisterAudioListener === "function") {
    window.wallpaperRegisterAudioListener((audioArray) => {
      if (!audioArray || audioArray.length < 64) return;
      state.hasWallpaperAudio = true;
      state.lastWeAudioTs = performance.now();
      for (let b = 0; b < 16; b++) {
        const start = Math.floor(b * 3.5);
        const end = Math.min(63, start + 4);
        let sum = 0;
        for (let k = start; k <= end; k++) {
          const l = audioArray[k] || 0;
          const r = audioArray[k + 64] || l;
          sum += (l + r) * 0.5;
        }
        const avg = sum / (end - start + 1);
        state.rawBands[b] = Math.min(1.35, Math.pow(avg * 1.45, 0.82));
      }
    });
  }

  // Official Steam Wallpaper Engine Property Listener
  window.wallpaperPropertyListener = {
    applyUserProperties(props) {
      if (props.theme) {
        const val = String(props.theme.value);
        if (val === "3") {
          state.slideshow = true;
          state.slideshowTimer = 0;
        } else {
          state.slideshow = false;
          setTheme(Number(val));
        }
        updateSlideshowBtn();
      }
      if (props.fitmode) setFitMode(props.fitmode.value);
      if (props.charmotion) setCharMotion(Number(props.charmotion.value) / 100);
      if (props.eyeblink) state.eyeBlinkEnabled = Boolean(props.eyeblink.value);
      if (props.parallax) state.parallaxStrength = Number(props.parallax.value) / 100;
      if (props.audioreact) state.audioReactivity = Number(props.audioreact.value) / 100;
      if (props.particles) state.particleDensity = Number(props.particles.value) / 100;
      if (props.showclock) setShowClock(props.showclock.value);
      if (props.showhud) setShowHud(props.showhud.value);
    },
  };

  async function toggleBrowserMic() {
    const lbl = document.getElementById("audioLabel");
    const btn = document.getElementById("btnAudio");
    if (state.micActive) {
      state.micActive = false;
      state.micAnalyser = null;
      lbl.textContent = "SYNTH";
      btn.classList.remove("on");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const actx = new (window.AudioContext || window.webkitAudioContext)();
      const src = actx.createMediaStreamSource(stream);
      const analyser = actx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.78;
      src.connect(analyser);
      state.micAnalyser = analyser;
      state.micFreqData = new Uint8Array(analyser.frequencyBinCount);
      state.micActive = true;
      lbl.textContent = "MIC";
      btn.classList.add("on");
    } catch (_) {
      lbl.textContent = "SYNTH";
      btn.classList.remove("on");
    }
  }

  function updateSlideshowBtn() {
    const btn = document.getElementById("btnSlideshow");
    const lbl = document.getElementById("slideshowLabel");
    btn.classList.toggle("on", state.slideshow);
    lbl.textContent = state.slideshow ? "AUTO" : "PLAY";
  }

  let idleTimeout = null;
  function wakeHud() {
    if (!state.showHud) return;
    hudEl.classList.remove("idle");
    clearTimeout(idleTimeout);
    idleTimeout = setTimeout(() => {
      if (!hudEl.matches(":hover")) hudEl.classList.add("idle");
    }, 3600);
  }

  window.addEventListener("mousemove", (e) => {
    state.mouseX = (e.clientX / window.innerWidth) * 2 - 1;
    state.mouseY = (e.clientY / window.innerHeight) * 2 - 1;
    wakeHud();
  });

  window.addEventListener("mouseleave", () => {
    state.mouseX = 0;
    state.mouseY = 0;
  });

  document.querySelectorAll(".hud-btn[data-theme]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.slideshow = false;
      updateSlideshowBtn();
      setTheme(Number(btn.dataset.theme));
    });
  });

  document.getElementById("btnCharMotion").addEventListener("click", () => {
    setCharMotion(state.charMotion > 0.01 ? 0 : 1.0);
  });

  document.getElementById("btnSlideshow").addEventListener("click", () => {
    state.slideshow = !state.slideshow;
    state.slideshowTimer = 0;
    updateSlideshowBtn();
  });

  document.getElementById("btnFit").addEventListener("click", () => {
    setFitMode(state.fitMode === "contain" ? "cover" : "contain");
  });

  document.getElementById("btnAudio").addEventListener("click", toggleBrowserMic);

  document.getElementById("btnClock").addEventListener("click", () => {
    setShowClock(!state.showClock);
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "1") { state.slideshow = false; updateSlideshowBtn(); setTheme(0); wakeHud(); }
    else if (e.key === "2") { state.slideshow = false; updateSlideshowBtn(); setTheme(1); wakeHud(); }
    else if (e.key === "3") { state.slideshow = false; updateSlideshowBtn(); setTheme(2); wakeHud(); }
    else if (e.code === "Space") { e.preventDefault(); state.slideshow = !state.slideshow; state.slideshowTimer = 0; updateSlideshowBtn(); wakeHud(); }
    else if (e.key.toLowerCase() === "m") { setCharMotion(state.charMotion > 0.01 ? 0 : 1.0); wakeHud(); }
    else if (e.key.toLowerCase() === "f") { setFitMode(state.fitMode === "contain" ? "cover" : "contain"); wakeHud(); }
    else if (e.key.toLowerCase() === "c") { setShowClock(!state.showClock); wakeHud(); }
    else if (e.key.toLowerCase() === "h") { setShowHud(!state.showHud); }
    else if (e.key.toLowerCase() === "a") { toggleBrowserMic(); wakeHud(); }
  });

  const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  function updateClock() {
    if (!state.showClock) return;
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    clockTimeEl.textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    clockDateEl.textContent = `${d.getFullYear()} · ${pad(d.getMonth() + 1)} · ${pad(d.getDate())} · ${WEEKDAYS[d.getDay()]}`;
  }
  updateClock();
  setInterval(updateClock, 500);

  function updateAudioBands(dt, t) {
    const weLive = state.hasWallpaperAudio && (performance.now() - state.lastWeAudioTs < 800);
    let hasSignal = false;

    if (weLive) {
      let energy = 0;
      for (let i = 0; i < 16; i++) energy += state.rawBands[i];
      if (energy > 0.04) hasSignal = true;
    } else if (state.micActive && state.micAnalyser) {
      state.micAnalyser.getByteFrequencyData(state.micFreqData);
      for (let b = 0; b < 16; b++) {
        const idx = Math.min(state.micFreqData.length - 1, b * 3 + 1);
        state.rawBands[b] = (state.micFreqData[idx] / 255) * 1.15;
      }
      hasSignal = true;
    }

    if (!hasSignal) {
      for (let i = 0; i < 16; i++) {
        const w1 = 0.5 + 0.5 * Math.sin(t * 1.35 + i * 0.58);
        const w2 = 0.5 + 0.5 * Math.sin(t * 2.45 - i * 0.92 + 1.4);
        const w3 = 0.5 + 0.5 * Math.cos(t * 0.72 + i * 0.31);
        state.rawBands[i] = 0.24 + 0.56 * (0.48 * w1 + 0.34 * w2 + 0.18 * w3);
      }
    }

    const react = state.audioReactivity;
    const attack = Math.min(1, dt * 15);
    const decay = Math.min(1, dt * 6.5);
    for (let i = 0; i < 16; i++) {
      const target = Math.min(1.25, state.rawBands[i] * react);
      const rate = target > state.bands[i] ? attack : decay;
      state.bands[i] += (target - state.bands[i]) * rate;
      if (state.bands[i] > state.peakHold[i]) {
        state.peakHold[i] = state.bands[i];
      } else {
        state.peakHold[i] = Math.max(state.bands[i], state.peakHold[i] - dt * 0.28);
      }
    }
  }

  function drawFourPointStar(x, y, rOuter, rInner, color, alpha, rot = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 === 0 ? rOuter : rInner;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function renderPolarCard(theme, t, energy) {
    const p = theme.polar;
    const sprite = emblemImgs[theme.id];

    ctx.save();
    ctx.translate(p.cx, p.cy);
    ctx.beginPath();
    ctx.arc(0, 0, p.r, 0, Math.PI * 2);
    ctx.clip();

    if (sprite && sprite.complete && sprite.naturalWidth > 0) {
      ctx.save();
      const breath = 1.0 + 0.024 * Math.sin(t * 1.4) + energy * 0.03;
      ctx.scale(breath, breath);
      ctx.rotate(t * p.spinSpeed);
      ctx.drawImage(sprite, -p.r, -p.r, p.r * 2, p.r * 2);
      ctx.restore();
    }

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const sweepAngle = t * (theme.id === 2 ? -0.65 : 0.45);
    const [sr, sg, sb] = p.sweepColor;
    for (let s = 0; s < 14; s++) {
      const a0 = sweepAngle - s * 0.048;
      const a1 = a0 - 0.052;
      const al = (1 - s / 14) * (0.14 + energy * 0.08);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, p.r * 0.96, a1, a0);
      ctx.closePath();
      ctx.fillStyle = `rgba(${sr}, ${sg}, ${sb}, ${al.toFixed(4)})`;
      ctx.fill();
    }

    ctx.rotate(-t * p.spinSpeed * 1.45);
    ctx.strokeStyle = p.ringColor;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 9]);
    ctx.beginPath();
    ctx.arc(0, 0, p.r * 0.86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      ctx.fillStyle = `rgba(${sr}, ${sg}, ${sb}, 0.85)`;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * p.r * 0.86, Math.sin(a) * p.r * 0.86, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, p.r * 0.48);
    coreGrad.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, ${(0.22 + energy * 0.22).toFixed(3)})`);
    coreGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, p.r * 0.48, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }

  function renderScientificCard(theme, t, energy) {
    const cb = theme.curveBox;
    ctx.save();
    ctx.globalCompositeOperation = "multiply";

    ctx.strokeStyle = "rgba(60, 62, 74, 0.10)";
    ctx.lineWidth = 1;
    for (let g = 0; g <= 4; g++) {
      const gy = cb.y + (cb.h * g) / 4;
      ctx.beginPath();
      ctx.moveTo(cb.x, gy);
      ctx.lineTo(cb.x + cb.w, gy);
      ctx.stroke();
    }

    if (theme.id === 0) {
      const N = 64;
      const polyPts = [];
      const expPts = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const x = cb.x + u * cb.w;
        const wave = Math.sin(t * 1.45 - u * 4.5) * 4.2 * (0.35 + energy * 0.65);
        const yPoly = cb.y + cb.h - Math.pow(u, 1.55) * (cb.h - 14) - 6 + wave * u * 0.6;
        const yExp = cb.y + cb.h - (0.35 * u + 0.65 * Math.pow(u, 0.72)) * (cb.h - 14) - 6 - wave * u;
        polyPts.push([x, Math.max(cb.y + 4, Math.min(cb.y + cb.h - 4, yPoly))]);
        expPts.push([x, Math.max(cb.y + 4, Math.min(cb.y + cb.h - 4, yExp))]);
      }

      const grad = ctx.createLinearGradient(cb.x, cb.y, cb.x + cb.w, cb.y + cb.h);
      grad.addColorStop(0, "rgba(130, 140, 214, 0.14)");
      grad.addColorStop(1, "rgba(116, 122, 198, 0.36)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cb.x, cb.y + cb.h);
      for (const [x, y] of polyPts) ctx.lineTo(x, y);
      ctx.lineTo(cb.x + cb.w, cb.y + cb.h);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#4844C6";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      expPts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();

      ctx.strokeStyle = "#5266A8";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      polyPts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();

      ctx.font = 'italic 20px "Palatino Linotype", Georgia, serif';
      ctx.fillStyle = "rgba(67, 70, 184, 0.90)";
      ctx.fillText("O(2ⁿ)", cb.x + 44, cb.y + 68);
      ctx.fillStyle = "rgba(85, 97, 150, 0.90)";
      ctx.fillText("O(nᵏ)", cb.x + cb.w - 86, cb.y + cb.h - 24);

      const tracerIdx = Math.floor(((0.5 + 0.36 * Math.sin(t * 0.72)) * N));
      const [tx, ty] = [
        (expPts[tracerIdx][0] + polyPts[tracerIdx][0]) * 0.5,
        (expPts[tracerIdx][1] + polyPts[tracerIdx][1]) * 0.5,
      ];
      ctx.globalCompositeOperation = "source-over";
      drawFourPointStar(tx, ty, 24 + energy * 10, 4.5, "#5A58E8", 0.88, t * 0.4);
      drawFourPointStar(tx, ty, 12 + energy * 4, 2.5, "#FFFFFF", 0.95, -t * 0.4);
      ctx.globalCompositeOperation = "multiply";
    } else if (theme.id === 1) {
      const N = 84;
      const midY = cb.y + cb.h * 0.52;
      const upperPts = [];
      const smoothPts = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const x = cb.x + u * cb.w;
        const ySmooth = cb.y + cb.h - 14 - Math.pow(u, 1.35) * (cb.h - 30);
        const h1 = Math.sin(u * 11.5 - t * 1.15) * 18;
        const h2 = Math.sin(u * 23.0 + t * 1.75) * 9;
        const h3 = Math.cos(u * 37.0 - t * 2.2) * 5;
        const env = (0.35 + 0.65 * Math.abs(u - 0.52) * 1.85) * (0.75 + energy * 0.55);
        const yOsc = cb.y + cb.h * 0.50 - (u - 0.45) * 68 + (h1 + h2 + h3) * env * 0.85;
        upperPts.push([x, Math.max(cb.y + 8, Math.min(cb.y + cb.h - 8, yOsc))]);
        smoothPts.push([x, ySmooth]);
      }

      const crossX = cb.x + cb.w * 0.52;
      const crossY = midY;
      ctx.fillStyle = "rgba(176, 74, 34, 0.82)";
      ctx.beginPath();
      ctx.moveTo(cb.x, cb.y + cb.h - 10);
      for (const [x, y] of upperPts) ctx.lineTo(x, y);
      ctx.lineTo(cb.x + cb.w, crossY + 26);
      ctx.lineTo(crossX, crossY);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "rgba(44, 48, 58, 0.84)";
      ctx.beginPath();
      ctx.moveTo(crossX, crossY);
      for (const [x, y] of upperPts) {
        if (x >= crossX) ctx.lineTo(x, y + 36);
      }
      ctx.lineTo(cb.x + cb.w, crossY + 46);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#2E303A";
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      smoothPts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();

      ctx.globalCompositeOperation = "source-over";
      for (let z = 0; z < 6; z++) {
        const idx = Math.floor(((z + 0.5) / 6) * N);
        const [zx, zy] = upperPts[idx];
        const pulse = 0.65 + 0.35 * Math.sin(t * 2.4 + z * 1.1);
        ctx.fillStyle = `rgba(255, 245, 232, ${pulse.toFixed(3)})`;
        ctx.strokeStyle = "#3A2C26";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(zx, zy - 10, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.globalCompositeOperation = "multiply";
    } else {
      const N = 72;
      const pts = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const x = cb.x + u * cb.w;
        const bell1 = Math.exp(-Math.pow((u - 0.44) / 0.13, 2)) * 0.84;
        const bell2 = Math.exp(-Math.pow((u - 0.72) / 0.12, 2)) * 0.48;
        const bell3 = Math.exp(-Math.pow((u - 0.24) / 0.10, 2)) * 0.34;
        const turb =
          (Math.sin(u * 26 - t * 2.3) * 0.055 +
            Math.cos(u * 42 + t * 3.1) * 0.032 +
            Math.sin(u * 14 - t * 1.2) * 0.045) *
          (0.6 + energy * 0.9);
        const amp = Math.max(0.05, Math.min(0.96, (bell1 + bell2 + bell3) * (0.82 + energy * 0.25) + turb));
        const y = cb.y + cb.h - amp * (cb.h - 10) - 4;
        pts.push([x, y]);
      }

      const grad = ctx.createLinearGradient(cb.x, cb.y, cb.x, cb.y + cb.h);
      grad.addColorStop(0, "rgba(64, 146, 142, 0.78)");
      grad.addColorStop(1, "rgba(138, 184, 182, 0.36)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cb.x, cb.y + cb.h - 4);
      for (const [x, y] of pts) ctx.lineTo(x, y);
      ctx.lineTo(cb.x + cb.w, cb.y + cb.h - 4);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#3E7D7A";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();

      const scanU = ((t * 0.16) % 1 + 1) % 1;
      const scanIdx = Math.max(0, Math.min(N, Math.floor(scanU * N)));
      const [sx, sy] = pts[scanIdx];
      ctx.strokeStyle = "rgba(46, 130, 126, 0.32)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx, cb.y + cb.h - 4);
      ctx.stroke();
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#56D8CA";
      ctx.beginPath();
      ctx.arc(sx, sy, 4.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = "multiply";
    }

    const bars = theme.bars;
    const count = bars.xs.length;
    for (let i = 0; i < count; i++) {
      const bandIdx = Math.min(15, Math.floor((i / count) * 14));
      const audioVal = state.bands[bandIdx];
      const peakVal = state.peakHold[bandIdx];
      const hNorm = Math.max(0.08, Math.min(1.0, bars.baseHeights[i] * 0.42 + audioVal * 0.62));
      const pNorm = Math.max(hNorm, Math.min(1.0, bars.baseHeights[i] * 0.42 + peakVal * 0.62));

      const bh = hNorm * bars.maxH;
      const bx = bars.xs[i] - bars.width * 0.5;
      const by = bars.baseY - bh;

      ctx.fillStyle = bars.colors[i % bars.colors.length];
      ctx.fillRect(bx, by, bars.width, bh);

      const py = bars.baseY - pNorm * bars.maxH - 3;
      ctx.fillStyle = "rgba(40, 44, 56, 0.45)";
      ctx.fillRect(bx, py, bars.width, 2);
    }

    ctx.restore();
  }

  function renderMathField(theme, dt, t, energy) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";

    const [hr, hg, hb] = theme.halo.color;
    const haloAlpha = 0.055 + 0.03 * Math.sin(t * 0.9) + energy * 0.035;
    const hGrad = ctx.createRadialGradient(theme.halo.x, theme.halo.y, theme.halo.r * 0.2, theme.halo.x, theme.halo.y, theme.halo.r * 1.15);
    hGrad.addColorStop(0, `rgba(${hr}, ${hg}, ${hb}, ${haloAlpha.toFixed(4)})`);
    hGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.arc(theme.halo.x, theme.halo.y, theme.halo.r * 1.15, 0, Math.PI * 2);
    ctx.fill();

    const sp = theme.spark;
    const tip = live2d ? live2d.getFingertipStagePos() : null;
    const [sr, sg, sb] = sp.color;
    const sparkPulse = 1.0 + 0.14 * Math.sin(t * 2.1) + energy * 0.25;
    const sGrad = ctx.createRadialGradient(sp.x, sp.y, 4, sp.x, sp.y, 170 * sparkPulse);
    sGrad.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, ${(0.42 + energy * 0.22).toFixed(3)})`);
    sGrad.addColorStop(0.4, `rgba(${sr}, ${sg}, ${sb}, 0.12)`);
    sGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 170 * sparkPulse, 0, Math.PI * 2);
    ctx.fill();

    // Synced dynamic energy glow + delicate conducting arc tethered to her live moving fingertip!
    if (tip) {
      const fGrad = ctx.createRadialGradient(tip.x, tip.y, 2, tip.x, tip.y, 88 * sparkPulse);
      fGrad.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, ${(0.42 + energy * 0.22).toFixed(3)})`);
      fGrad.addColorStop(0.45, `rgba(${sr}, ${sg}, ${sb}, 0.12)`);
      fGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 88 * sparkPulse, 0, Math.PI * 2);
      ctx.fill();

      drawFourPointStar(tip.x, tip.y, 34 * sparkPulse, 3.8, sp.core, 0.55 + energy * 0.22, t * 0.35);

      // Luminous conducting energy filaments smoothly linking her moving fingertip to the focal star/vortex
      const distTip = Math.hypot(tip.x - sp.x, tip.y - sp.y);
      if (distTip > 4 && distTip < 420) {
        const mx = (tip.x + sp.x) * 0.5;
        const my = (tip.y + sp.y) * 0.5;
        ctx.strokeStyle = `rgba(${sr}, ${sg}, ${sb}, ${(0.34 + energy * 0.18).toFixed(3)})`;
        ctx.lineWidth = 2.0;
        for (let k = -1; k <= 1; k += 2) {
          ctx.beginPath();
          ctx.moveTo(tip.x, tip.y);
          ctx.quadraticCurveTo(
            mx + Math.sin(t * 2.2 + k) * 18,
            my + k * (14 + 10 * Math.cos(t * 1.9)),
            sp.x,
            sp.y
          );
          ctx.stroke();
        }
      }
    }

    if (theme.id === 0) {
      drawFourPointStar(sp.x, sp.y, 128 * sparkPulse, 10, sp.core, 0.42 + energy * 0.25, 0);
      ctx.strokeStyle = `rgba(${sr}, ${sg}, ${sb}, ${(0.22 + energy * 0.14).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      for (let w = 0; w < 3; w++) {
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const u = i / 40;
          const x = sp.x - 520 * u;
          const y = sp.y - 160 * Math.sin(u * Math.PI * 1.4 + t * 0.9 + w * 0.55) * (1 - u * 0.35) + (w - 1) * 28;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    } else if (theme.id === 1) {
      const zY = sp.y;
      const lineGrad = ctx.createLinearGradient(340, zY, 1180, zY);
      lineGrad.addColorStop(0, "rgba(255, 206, 136, 0)");
      lineGrad.addColorStop(0.5, `rgba(255, 214, 152, ${(0.28 + energy * 0.18).toFixed(3)})`);
      lineGrad.addColorStop(1, "rgba(255, 206, 136, 0)");
      ctx.strokeStyle = lineGrad;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(340, zY);
      ctx.lineTo(1180, zY);
      ctx.stroke();

      theme.zeros.forEach((zx, idx) => {
        const zp = 0.72 + 0.35 * Math.sin(t * 2.2 - idx * 0.85) + energy * 0.25;
        const size = idx === 3 ? 118 : 42;
        drawFourPointStar(zx, zY, size * zp, size * 0.09, "#FFF5DC", 0.48 + 0.22 * zp, 0);
      });
    } else {
      ctx.strokeStyle = `rgba(104, 240, 226, ${(0.22 + energy * 0.16).toFixed(3)})`;
      ctx.lineWidth = 1.8;
      for (let w = 0; w < 4; w++) {
        ctx.beginPath();
        for (let i = 0; i <= 50; i++) {
          const u = i / 50;
          const x = sp.x - 860 * u;
          const swirl = Math.sin(u * 8.5 - t * 1.9 + w * 1.1) * (44 + 78 * u);
          const curl = Math.cos(u * 4.2 + t * 1.1 - w) * 32;
          const y = sp.y - 110 * u + swirl + curl;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }

    const activeCount = Math.floor(MAX_PARTICLES * state.particleDensity);
    const mouseStageX = (state.smoothMouseX * 0.5 + 0.5) * STAGE_W;
    const mouseStageY = (state.smoothMouseY * 0.5 + 0.5) * STAGE_H;

    for (let i = 0; i < activeCount; i++) {
      const p = particles[i];
      p.life += dt / p.maxLife;
      if (p.life >= 1 || p.x < 60 || p.x > STAGE_W - 60 || p.y < 60 || p.y > STAGE_H - 60) {
        resetParticle(p, theme, false);
        p.life = 0;
      }

      if (theme.id === 2) {
        const nx = p.x * 0.0032;
        const ny = p.y * 0.0032;
        const angle = Math.sin(nx + t * 0.45) * Math.cos(ny - t * 0.35) * Math.PI * 2.2;
        p.vx += (Math.cos(angle) * 46 - 48 - p.vx) * dt * 1.4;
        p.vy += (Math.sin(angle) * 58 - p.vy) * dt * 1.4;
      } else {
        p.vx += Math.sin(t * 0.8 + p.phase) * 4.5 * dt;
      }

      const dx = mouseStageX - p.x;
      const dy = mouseStageY - p.y;
      const dist2 = dx * dx + dy * dy;
      if (dist2 < 140000 && dist2 > 400) {
        const pull = (1 - Math.sqrt(dist2) / 374) * 38 * dt;
        p.vx += (dx / Math.sqrt(dist2)) * pull;
        p.vy += (dy / Math.sqrt(dist2)) * pull;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const fade = Math.sin(p.life * Math.PI);
      const alpha = fade * (0.34 + 0.38 * (0.5 + 0.5 * Math.sin(t * 2.8 + p.phase)) + energy * 0.16);
      const col = theme.particlePalette[p.colorIdx] + Math.min(0.92, alpha).toFixed(3) + ")";

      if (p.isStar) {
        drawFourPointStar(p.x, p.y, p.size * 3.1, p.size * 0.55, col, 1, t * 0.3 + p.phase);
      } else {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  function renderCutawayShimmer(theme, t) {
    const c = theme.cutaway;
    const cycle = (t % 7.5) / 7.5;
    if (cycle > 0.24) return;
    const progress = cycle / 0.24;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(c.x, c.y, c.w, c.h, 16);
    ctx.clip();

    const sweepPos = -c.w + progress * (c.w * 2.6 + c.h);
    ctx.globalCompositeOperation = "screen";
    const [sr, sg, sb] = theme.spark.color;
    const g = ctx.createLinearGradient(c.x + sweepPos - 90, c.y, c.x + sweepPos + 90, c.y + 180);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.5, `rgba(${sr}, ${sg}, ${sb}, 0.22)`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.restore();
  }

  // Main 60fps Loop
  let lastTs = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.max(0, Math.min(0.05, (now - lastTs) / 1000));
    lastTs = now;
    state.time += dt;

    if (state.slideshow) {
      state.slideshowTimer += dt;
      if (state.slideshowTimer >= state.slideshowInterval) {
        state.slideshowTimer = 0;
        setTheme(state.themeIndex + 1);
      }
    }

    // Smooth GPU cross-dissolve between posters
    if (state.themeMix < 1.0) {
      state.themeMix = Math.min(1.0, state.themeMix + dt * 1.35);
    }
    const smoothMix = state.themeMix * state.themeMix * (3 - 2 * state.themeMix);

    // Smooth damped 2.5D mouse coordinates
    state.smoothMouseX += (state.mouseX - state.smoothMouseX) * Math.min(1, dt * 4.5);
    state.smoothMouseY += (state.mouseY - state.smoothMouseY) * Math.min(1, dt * 4.5);

    const pwr = state.parallaxStrength;
    if (pwr > 0.005) {
      const rotY = state.smoothMouseX * 1.75 * pwr;
      const rotX = -state.smoothMouseY * 1.35 * pwr;
      const tx = -state.smoothMouseX * 14 * pwr;
      const ty = -state.smoothMouseY * 9 * pwr;
      const scale = 1.0 + 0.024 * pwr;
      stageWrapper.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotateX(${rotX.toFixed(3)}deg) rotateY(${rotY.toFixed(3)}deg) scale(${scale.toFixed(4)})`;
    } else {
      stageWrapper.style.transform = "none";
    }

    updateAudioBands(dt, state.time);
    const energy = (state.bands[1] + state.bands[2] + state.bands[4] + state.bands[6]) * 0.25;
    const blinkVal = updateBlink(dt);

    // 1. Render True 20-Layer Live2D Character (Zero Background Warping!)
    if (live2d && live2d.hasTheme(state.themeIndex)) {
      live2d.render(dt, {
        mouseX: state.smoothMouseX,
        mouseY: state.smoothMouseY,
        charMotion: state.charMotion,
        audioEnergy: energy,
        blinkClosed: blinkVal,
      });
    }

    // 2. Render Synchronized 2D Mathematical UI & Particle Overlay (pixel-locked to 4K cards!)
    ctx.clearRect(0, 0, STAGE_W, STAGE_H);
    const theme = THEMES[state.themeIndex];

    renderMathField(theme, dt, state.time, energy);
    renderPolarCard(theme, state.time, energy);
    renderScientificCard(theme, state.time, energy);
    renderCutawayShimmer(theme, state.time);
  }

  // Initial Setup (supports ?theme=0|1|2, ?hud=0, ?blink=0..1, ?motion=0..2, ?pose=rest|blink|left|right|tilt)
  document.body.classList.add("init-paint");
  const params = new URLSearchParams(window.location.search);
  const initTheme = params.has("theme") ? Number(params.get("theme")) : 0;
  setTheme(Number.isFinite(initTheme) ? initTheme : 0, true);
  setFitMode(params.get("fit") === "cover" ? "cover" : "contain");
  setShowClock(params.get("clock") !== "0");
  if (params.has("motion")) setCharMotion(Number(params.get("motion")));
  else setCharMotion(1.0);
  if (params.has("blink")) state.forceBlink = Math.max(0, Math.min(1, Number(params.get("blink"))));
  if (params.has("pose") && live2d) {
    const pose = params.get("pose");
    if (pose === "rest") live2d.overrideParams = { angleX: 0, angleY: 0, angleZ: 0, eyeOpenL: 1, eyeOpenR: 1 };
    else if (pose === "blink") live2d.overrideParams = { angleX: 0, angleY: 0, angleZ: 0, eyeOpenL: 0, eyeOpenR: 0 };
    else if (pose === "left") live2d.overrideParams = { angleX: -0.75, angleY: 0.15, angleZ: -0.35, body: -0.55, eyeX: -0.65, eyeOpenL: 1, eyeOpenR: 1, physActive: true };
    else if (pose === "right") live2d.overrideParams = { angleX: 0.75, angleY: -0.1, angleZ: 0.35, body: 0.55, eyeX: 0.65, eyeOpenL: 1, eyeOpenR: 1, physActive: true };
    else if (pose === "armUp") live2d.overrideParams = { angleX: -0.32, angleY: 0.24, angleZ: -0.22, body: -0.55, breath: 1.0, breathHead: 0.85, armLSh: 0.088, armLEl: 0.068, armLWr: 0.082, armRSh: -0.065, armREl: -0.055, armRWr: -0.065, armRBreathY: -5.5, sleeveLDX: -22, sleeveRDX: 20, eyeX: -0.3, eyeY: 0.2, eyeOpenL: 1, eyeOpenR: 1, physActive: true };
    else if (pose === "armDown") live2d.overrideParams = { angleX: 0.32, angleY: -0.20, angleZ: 0.22, body: 0.55, breath: 0.0, breathHead: 0.15, armLSh: -0.082, armLEl: -0.065, armLWr: -0.075, armRSh: 0.060, armREl: 0.052, armRWr: 0.060, armRBreathY: 4.5, sleeveLDX: 22, sleeveRDX: -20, eyeX: 0.3, eyeY: -0.2, eyeOpenL: 1, eyeOpenR: 1, physActive: true };
  }
  if (params.get("hud") === "0") setShowHud(false);
  setTimeout(() => document.body.classList.remove("init-paint"), 150);

  if (state.isWallpaperEngine) {
    hudEl.classList.add("idle");
  } else {
    wakeHud();
  }
  requestAnimationFrame(frame);
})();
