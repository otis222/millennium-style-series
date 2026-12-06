/**
 * Millennium Prize Problems — True Multi-Layer Live2D WebGL1 Engine
 * Architecture adapted from 852wa/Anime2.5DRig (MIT License) + shitagaki-lab/see-through (SIGGRAPH 2026)
 *
 * Features:
 *   - True 23-layer triangulated 2D ArtMesh deformation (zero background warping!)
 *   - Per-layer 2.5D depth parallax (back hair < torso < face < sclera/iris/lash < front hair/ears)
 *   - Off-screen FBO anti-aliased sclera clipping mask (left=R, right=G) for clean iris gaze tracking
 *   - Real AI-drawn closed-eye sprite crossfade (`eye_close`) + subtle lid compression + iris bounce
 *   - 120Hz frame-rate-independent double-spring hair strand physics (root=0.000px drift, silky tip lag)
 *   - Graceful, serene museum-wallpaper idle choreography + smooth mouse gaze/head follow
 */
(function (root) {
  "use strict";

  const VS =
    "attribute vec2 aPos;attribute vec2 aUV;uniform vec2 uRes;varying vec2 vUV;" +
    "void main(){vUV=aUV;vec2 c=aPos/uRes*2.0-1.0;gl_Position=vec4(c.x,-c.y,0.0,1.0);}";

  const FS =
    "#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n" +
    "varying vec2 vUV;uniform sampler2D uTex;uniform sampler2D uMask;uniform vec2 uRes;uniform float uAlpha;" +
    "uniform vec2 uMaskCh;uniform float uUseMask;uniform float uMaskOut;" +
    "void main(){vec4 c=texture2D(uTex,vUV);" +
    "if(uMaskOut>0.5){gl_FragColor=vec4(c.a);return;}" +
    "float m=1.0;if(uUseMask>0.5){m=dot(texture2D(uMask,gl_FragCoord.xy/uRes).rg,uMaskCh);}" +
    "gl_FragColor=c*(uAlpha*m);}";

  const FRONTISH = { "front hair": 1, "side hair": 1, ahoge: 1 };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function smooth(t) {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  }

  function meshSize(w, h, cell) {
    let nx = Math.max(2, Math.round(w / cell));
    let ny = Math.max(2, Math.round(h / cell));
    const maxVerts = 65535;
    if ((nx + 1) * (ny + 1) > maxVerts) {
      const s = Math.sqrt((maxVerts - 1) / ((nx + 1) * (ny + 1)));
      nx = Math.max(2, Math.floor(nx * s));
      ny = Math.max(2, Math.floor(ny * s));
    }
    return { nx, ny };
  }

  // Fixed-step 120Hz semi-implicit Euler damped spring (frame-rate independent)
  function stepSpring(s, target, k, c, dt) {
    if (!(dt > 0)) return;
    const steps = Math.max(1, Math.min(16, Math.ceil(dt * 120)));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      s.v += (-k * (s.x - target) - c * s.v) * h;
      s.x += s.v * h;
    }
    if (!Number.isFinite(s.x) || !Number.isFinite(s.v)) {
      s.x = target;
      s.v = 0;
    }
  }

  function createWebGLMeshRenderer(gl) {
    let prog = null;
    let loc = null;
    let maskTex = null;
    let maskFbo = null;
    let maskW = 0;
    let maskH = 0;

    function compile(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const msg = gl.getShaderInfoLog(s);
        gl.deleteShader(s);
        throw new Error("Live2D shader error: " + msg);
      }
      return s;
    }

    function init() {
      prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      for (const s of gl.getAttachedShaders(prog)) {
        gl.detachShader(prog, s);
        gl.deleteShader(s);
      }
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(prog));
      }
      gl.useProgram(prog);
      loc = {
        pos: gl.getAttribLocation(prog, "aPos"),
        uv: gl.getAttribLocation(prog, "aUV"),
      };
      for (const u of ["uRes", "uAlpha", "uTex", "uMask", "uMaskCh", "uUseMask", "uMaskOut"]) {
        loc[u] = gl.getUniformLocation(prog, u);
      }
      gl.enableVertexAttribArray(loc.pos);
      gl.enableVertexAttribArray(loc.uv);
      gl.uniform1i(loc.uTex, 0);
      gl.uniform1i(loc.uMask, 1);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      maskTex = null;
      maskFbo = null;
      maskW = 0;
      maskH = 0;
    }

    function makeTexture(image) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      if (image) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }

    function ensureMask(w, h) {
      if (maskTex && maskW === w && maskH === h) return;
      if (maskTex) gl.deleteTexture(maskTex);
      if (maskFbo) gl.deleteFramebuffer(maskFbo);
      maskTex = makeTexture(null);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      maskFbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, maskFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, maskTex, 0);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (!ok) throw new Error("Live2D eye mask FBO failed");
      maskW = w;
      maskH = h;
    }

    function upload(L, mesh) {
      L.vboPos = gl.createBuffer();
      L.vboUV = gl.createBuffer();
      L.ibo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, L.vboPos);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, L.vboUV);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.uvs, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, L.ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
      L.nIdx = mesh.indices.length;
      gl.activeTexture(gl.TEXTURE0);
      L.tex = makeTexture(mesh.image);
    }

    function dispose(L) {
      if (L.tex) gl.deleteTexture(L.tex);
      if (L.vboPos) gl.deleteBuffer(L.vboPos);
      if (L.vboUV) gl.deleteBuffer(L.vboUV);
      if (L.ibo) gl.deleteBuffer(L.ibo);
      L.tex = L.vboPos = L.vboUV = L.ibo = null;
    }

    function positions(L, data) {
      gl.bindBuffer(gl.ARRAY_BUFFER, L.vboPos);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
    }

    function bind(L) {
      gl.bindBuffer(gl.ARRAY_BUFFER, L.vboPos);
      gl.vertexAttribPointer(loc.pos, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, L.vboUV);
      gl.vertexAttribPointer(loc.uv, 2, gl.FLOAT, false, 0, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, L.tex);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, L.ibo);
    }

    function draw(frame) {
      const W = frame.width;
      const H = frame.height;
      gl.useProgram(prog);
      gl.uniform2f(loc.uRes, W, H);
      gl.uniform1f(loc.uUseMask, 0);

      const hasMask = { L: false, R: false };
      if (frame.masks.length && frame.items.some((i) => i.clip)) {
        ensureMask(W, H);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, maskFbo);
        gl.viewport(0, 0, W, H);
        gl.colorMask(true, true, true, true);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(loc.uMaskOut, 1);
        gl.uniform1f(loc.uAlpha, 1);
        for (const m of frame.masks) {
          gl.colorMask(m.side === "L", m.side === "R", false, false);
          hasMask[m.side] = true;
          bind(m.L);
          gl.drawElements(gl.TRIANGLES, m.L.nIdx, gl.UNSIGNED_SHORT, 0);
        }
        gl.colorMask(true, true, true, true);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }

      gl.uniform1f(loc.uMaskOut, 0);
      gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, maskTex);
      gl.activeTexture(gl.TEXTURE0);

      let masked = false;
      for (const it of frame.items) {
        bind(it.L);
        gl.uniform1f(loc.uAlpha, it.alpha);
        const clip = it.clip && hasMask[it.clip];
        if (clip) {
          gl.uniform1f(loc.uUseMask, 1);
          gl.uniform2f(loc.uMaskCh, it.clip === "L" ? 1 : 0, it.clip === "R" ? 1 : 0);
          masked = true;
        } else if (masked) {
          gl.uniform1f(loc.uUseMask, 0);
          masked = false;
        }
        gl.drawElements(gl.TRIANGLES, it.L.nIdx, gl.UNSIGNED_SHORT, 0);
      }
      gl.uniform1f(loc.uUseMask, 0);
    }

    init();
    return { init, upload, dispose, positions, draw };
  }

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Failed to load layer: " + url));
      img.src = url;
    });
  }

  class Live2DWallpaperEngine {
    constructor(canvas) {
      this.canvas = canvas;
      this.gl = canvas.getContext("webgl", {
        alpha: true,
        antialias: true,
        premultipliedAlpha: true,
        preserveDrawingBuffer: true,
      });
      if (!this.gl) {
        console.warn("[Live2D] WebGL1 unavailable");
        this.supported = false;
        return;
      }
      this.supported = true;
      this.renderer = createWebGLMeshRenderer(this.gl);
      this.rigs = new Map(); // themeIndex -> prepared rig
      this.loading = new Map();
      this.activeTheme = -1;
      this.current = null;
      this.simTime = 0;

      // Smooth parameter state (wallpaper-serene defaults)
      this.cur = {
        angleX: 0,
        angleY: 0,
        angleZ: 0,
        body: 0,
        eyeOpenL: 1,
        eyeOpenR: 1,
        eyeX: 0,
        eyeY: 0,
        brow: 0,
      };
      this.bounce = { x: 0, v: 0, dy: 0 };
      this.irisBounceT = -1;
      this.prevBlinkOpen = 1;
      this.overrideParams = null; // For deterministic multi-pose QA inspection
    }

    async loadTheme(themeIndex, manifestUrl) {
      if (!this.supported) return false;
      if (this.rigs.has(themeIndex)) return true;
      if (this.loading.has(themeIndex)) return this.loading.get(themeIndex);

      const p = (async () => {
        try {
          const bust = "";
          const resp = await fetch(manifestUrl + bust);
          if (!resp.ok) return false;
          const spec = await resp.json();
          const baseDir = manifestUrl.slice(0, manifestUrl.lastIndexOf("/") + 1);

          // Load all layer WebP/PNG images in parallel
          const imgs = await Promise.all(spec.layers.map((L) => loadImage(baseDir + L.file + bust)));
          const W = spec.canvas.w;
          const H = spec.canvas.h;
          const A = spec.anchors;
          const SK = A.skeleton || null;
          const preparedLayers = [];

          const segProj = (px, py, ax, ay, bx, by) => {
            const vx = bx - ax;
            const vy = by - ay;
            const l2 = Math.max(1e-6, vx * vx + vy * vy);
            const t = clamp(((px - ax) * vx + (py - ay) * vy) / l2, 0, 1);
            const qx = ax + vx * t;
            const qy = ay + vy * t;
            return { t, qx, qy, d: Math.hypot(px - qx, py - qy) };
          };

          const evalFreeArm = (x, y, arm, isRight) => {
            const S = arm.shoulder;
            const E = arm.elbow;
            const Wr = arm.wrist;
            const Tp = arm.tip;
            const p0 = segProj(x, y, S.x, S.y, E.x, E.y);
            const p1 = segProj(x, y, E.x, E.y, Wr.x, Wr.y);
            const p2 = segProj(x, y, Wr.x, Wr.y, Tp.x, Tp.y);
            let bt = p0.t;
            let bqx = p0.qx;
            let bqy = p0.qy;
            let bd = p0.d;
            if (p1.d < bd) { bt = 1 + p1.t; bqx = p1.qx; bqy = p1.qy; bd = p1.d; }
            if (p2.d < bd) { bt = 2 + p2.t; bqx = p2.qx; bqy = p2.qy; bd = p2.d; }

            const below = Math.max(0, y - bqy);
            let effD = bd;
            if (below > 0 && y >= arm.sleeveMinY && below < arm.sleeveDrop) {
              const dxFlare = Math.max(0, Math.abs(x - bqx) - below * 0.26);
              effD = Math.min(bd, Math.hypot(dxFlare, below * 0.22));
            }

            let sideOk = isRight
              ? smooth((x - arm.torsoCutX) / 95)
              : smooth((arm.torsoCutX - x) / 95);
            if (y > arm.skirtCutY) {
              sideOk *= isRight
                ? smooth((x - arm.skirtCutX) / 75)
                : smooth((arm.skirtCutX - x) / 75);
            }
            const cap = smooth(1 - (effD - arm.capsuleR * 0.65) / (arm.capsuleR * 0.75));
            const wS = cap * sideOk;
            const wE = wS * smooth((bt - 0.68) / 0.58);
            const wW = wS * smooth((bt - 1.72) / 0.45);
            const wSlv =
              wS *
              smooth((below - 35) / Math.max(60, arm.sleeveDrop * 0.55)) *
              smooth((bt - 0.35) / 0.5);
            return [wS, wE, wW, wSlv];
          };

          const evalBookArm = (x, y, arm) => {
            const dx = (x - arm.center.x) / arm.rx;
            const dy = (y - arm.center.y) / arm.ry;
            const r = Math.hypot(dx, dy);
            return (
              smooth((1.25 - r) / 0.47) *
              smooth((x - arm.minX) / 70) *
              smooth((y - arm.minY) / 70) *
              smooth((arm.maxY - y) / 80)
            );
          };

          for (let li = 0; li < spec.layers.length; li++) {
            const Lr = spec.layers[li];
            const img = imgs[li];
            const L = Object.assign({ visible: true, opacity: 1 }, Lr);
            const cell = (L.bn === "topwear" ? 24 : L.phys ? 28 : 42) * Math.max(0.6, W / 768);
            const { nx, ny } = meshSize(L.w, L.h, cell);
            const nv = (nx + 1) * (ny + 1);
            const base = new Float32Array(nv * 2);
            const uv = new Float32Array(nv * 2);
            let k = 0;
            for (let j = 0; j <= ny; j++) {
              for (let i = 0; i <= nx; i++) {
                base[k] = L.x + (L.w * i) / nx;
                base[k + 1] = L.y + (L.h * j) / ny;
                uv[k] = i / nx;
                uv[k + 1] = j / ny;
                k += 2;
              }
            }
            const idx = new Uint16Array(nx * ny * 6);
            let q = 0;
            for (let j = 0; j < ny; j++) {
              for (let i = 0; i < nx; i++) {
                const a = j * (nx + 1) + i;
                const b = a + 1;
                const c = a + nx + 1;
                const d = c + 1;
                idx[q++] = a;
                idx[q++] = b;
                idx[q++] = c;
                idx[q++] = b;
                idx[q++] = d;
                idx[q++] = c;
              }
            }
            L.base = base;
            L.cur = new Float32Array(base);

            // Precompute smooth 2D skeletal limb & draped-sleeve skinning weights on topwear!
            if (L.bn === "topwear" && SK) {
              const skel = {
                wLS: new Float32Array(nv),
                wLE: new Float32Array(nv),
                wLW: new Float32Array(nv),
                wLSlv: new Float32Array(nv),
                wRS: new Float32Array(nv),
                wRE: new Float32Array(nv),
                wRW: new Float32Array(nv),
                wRSlv: new Float32Array(nv),
                wRBook: new Float32Array(nv),
              };
              for (let v = 0; v < nv; v++) {
                const vx = base[v * 2];
                const vy = base[v * 2 + 1];
                if (SK.armL) {
                  const [wS, wE, wW, wSlv] = evalFreeArm(vx, vy, SK.armL, false);
                  skel.wLS[v] = wS;
                  skel.wLE[v] = wE;
                  skel.wLW[v] = wW;
                  skel.wLSlv[v] = wSlv;
                }
                if (SK.armR) {
                  if (SK.armR.mode === "free") {
                    const [wS, wE, wW, wSlv] = evalFreeArm(vx, vy, SK.armR, true);
                    skel.wRS[v] = wS;
                    skel.wRE[v] = wE;
                    skel.wRW[v] = wW;
                    skel.wRSlv[v] = wSlv;
                  } else if (SK.armR.mode === "book") {
                    skel.wRBook[v] = evalBookArm(vx, vy, SK.armR);
                  }
                }
              }
              L.skel = skel;
            }

            if (L.strands && L.strands.length) {
              const S = L.strands;
              const nS = S.length;
              let spacing = 120 * (W / 1024);
              if (nS > 1) {
                const ds = [];
                for (let s = 1; s < nS; s++) ds.push(Math.abs(S[s].x - S[s - 1].x));
                ds.sort((a, b) => a - b);
                spacing = Math.max(24, ds[ds.length >> 1]);
              }
              const sig = Math.max(1, spacing * 0.65);
              L.sw = new Float32Array(nv * nS);
              L.su = new Float32Array(nv);
              L.spr = S.map((s, si) => ({
                stiff: { x: 0, v: 0, dx: 0 },
                soft: { x: 0, v: 0, dx: 0 },
                phase: si * 1.37 + L.z * 0.71,
              }));
              for (let v = 0; v < nv; v++) {
                const vx = base[v * 2];
                const vy = base[v * 2 + 1];
                let tot = 0;
                for (let s = 0; s < nS; s++) {
                  const w = Math.exp(-Math.pow((vx - S[s].x) / sig, 2));
                  L.sw[v * nS + s] = w;
                  tot += w;
                }
                let rY = 0;
                let tY = 0;
                if (tot > 1e-6) {
                  for (let s = 0; s < nS; s++) {
                    L.sw[v * nS + s] /= tot;
                    rY += L.sw[v * nS + s] * S[s].rootY;
                    tY += L.sw[v * nS + s] * S[s].tipY;
                  }
                } else {
                  L.sw[v * nS] = 1;
                  rY = S[0].rootY;
                  tY = S[0].tipY;
                }
                L.su[v] = clamp((vy - rY) / Math.max(1, tY - rY), 0, 1);
              }
            }

            this.renderer.upload(L, { positions: L.cur, uvs: uv, indices: idx, image: img });
            preparedLayers.push(L);
          }

          const fh = A.face.y1 - A.face.y0;
          const fw = A.face.x1 - A.face.x0;
          const chest = A.chest || {
            cx: A.neckPivot.cx,
            cy: A.neckBottom + fh * 0.55,
            rx: Math.max(1, fw * 0.65),
            ry: Math.max(1, fh * 0.5),
          };

          const WP = SK && SK.waistPivot ? { x: SK.waistPivot.x, y: SK.waistPivot.y } : { x: A.bodyPivot.cx, y: A.bodyPivot.cy };
          const rig = {
            spec,
            W,
            H,
            A,
            SK,
            WP,
            FS: A.faceScale || Math.max(1, fw) / 333.0,
            NP: A.neckPivot,
            BP: A.bodyPivot,
            FC: { x: A.face.cx, y: A.face.cy },
            CHEST: chest,
            layers: preparedLayers,
            placement: spec.placement,
            sleeveSprL: { stiff: { x: 0, v: 0, dx: 0 }, soft: { x: 0, v: 0, dx: 0 } },
            sleeveSprR: { stiff: { x: 0, v: 0, dx: 0 }, soft: { x: 0, v: 0, dx: 0 } },
            fingertipStage: null,
            tuning: Object.assign(
              {
                idleAmp: 0.75,
                hairAmp: 1.35,
                hairSoft: 1.4,
                fhAmp: 1.15,
                fhSoft: 0.45,
                accAmp: 1.1,
                breathAmp: 1.0,
                bustAmp: 0.8,
                mouseHeadGain: 0.42,
                mouseEyeGain: 0.72,
                eyeEase: 0.25,
                headParallax: 0.72,
              },
              spec.tuning || {}
            ),
          };

          this.rigs.set(themeIndex, rig);
          if (this.activeTheme === themeIndex) {
            this.applyCanvasPlacement(rig);
          }
          return true;
        } catch (err) {
          console.warn("[Live2D] Could not load rig for theme", themeIndex, err);
          return false;
        } finally {
          this.loading.delete(themeIndex);
        }
      })();

      this.loading.set(themeIndex, p);
      return p;
    }

    hasTheme(themeIndex) {
      return this.rigs.has(themeIndex);
    }

    setTheme(themeIndex) {
      this.activeTheme = themeIndex;
      const rig = this.rigs.get(themeIndex) || null;
      this.current = rig;
      if (rig) {
        this.applyCanvasPlacement(rig);
        return true;
      }
      return false;
    }

    applyCanvasPlacement(rig) {
      this.current = rig;
      const p = rig.placement;
      if (this.canvas.width !== rig.W || this.canvas.height !== rig.H) {
        this.canvas.width = rig.W;
        this.canvas.height = rig.H;
      }
      this.canvas.style.left = ((p.x / p.stageW) * 100).toFixed(4) + "%";
      this.canvas.style.top = ((p.y / p.stageH) * 100).toFixed(4) + "%";
      this.canvas.style.width = ((p.w / p.stageW) * 100).toFixed(4) + "%";
      this.canvas.style.height = ((p.h / p.stageH) * 100).toFixed(4) + "%";
    }

    fadeAlpha(L, e, eyeEase) {
      if (!L.fade) return 1;
      const v = L.side === "L" ? e.eyeOpenL : e.eyeOpenR;
      const thresh = 0.14 + eyeEase * 0.42;
      if (L.fade === "eyeOpen") {
        return smooth((v - thresh) / 0.18);
      }
      if (L.fade === "eyeClose") {
        return 1 - smooth((v - thresh) / 0.18);
      }
      return 1;
    }

    getFingertipStagePos() {
      return this.current ? this.current.fingertipStage : null;
    }

    computeNeckParent(rig, e) {
      const FS = rig.FS;
      const NP = rig.NP;
      const WP = rig.WP;
      const T = rig.tuning;
      const ab = e.body * 0.036;
      const cb = Math.cos(ab);
      const sb = Math.sin(ab);
      const bodyShiftX = e.body * 14.5 * FS;
      const breathLift = e.breath * 8.2 * FS * T.breathAmp * e.motionScale;
      const nx0 = NP.cx - WP.x;
      const ny0 = NP.cy - breathLift - WP.y;
      const npNewX = WP.x + nx0 * cb - ny0 * sb + bodyShiftX;
      const npNewY = WP.y + nx0 * sb + ny0 * cb;
      return {
        ab,
        cb,
        sb,
        bodyShiftX,
        breathLift,
        dNPx: npNewX - NP.cx,
        dNPy: npNewY - NP.cy,
      };
    }

    deformLayer(rig, L, e, parent) {
      const b = L.base;
      const o = L.cur;
      const n = b.length;
      const A = rig.A;
      const SK = rig.SK;
      const FS = rig.FS;
      const NP = rig.NP;
      const WP = rig.WP;
      const FC = rig.FC;
      const CHEST = rig.CHEST;
      const T = rig.tuning;

      const isHead = L.group === "head";
      const az = e.angleZ * 0.062 + (isHead ? parent.ab * 0.55 : 0);
      const cz = Math.cos(az);
      const sz = Math.sin(az);
      const ab = parent.ab;
      const cb = parent.cb;
      const sb = parent.sb;
      const bodyShiftX = parent.bodyShiftX;
      const breathLift = parent.breathLift;

      const bn = L.bn;
      const eyeSide = L.side;
      const EA = eyeSide === "L" ? A.eyeL : eyeSide === "R" ? A.eyeR : null;
      const vOpen = eyeSide === "L" ? e.eyeOpenL : e.eyeOpenR;
      const nS = L.strands ? L.strands.length : 0;
      const kind = L.phys === "sway" ? "acc" : FRONTISH[bn] ? "fh" : "bh";
      const physOn = nS > 0 && e.physActive && L.su;
      const ampK = (kind === "acc" ? T.accAmp * 1.25 : kind === "fh" ? T.fhAmp : T.hairAmp) * e.motionScale;
      const softK = kind === "acc" ? 0.75 : kind === "fh" ? T.fhSoft : T.hairSoft;
      const powA = kind === "acc" ? 1.25 : kind === "fh" ? 1.75 : 2.05;
      const pScale = T.headParallax;

      // Pin bottom edge smoothly to 0 displacement so skirt & lower sleeves never detach from bottom border
      const bottomPinY = rig.H * 0.91;
      const bottomSpan = Math.max(1, rig.H - bottomPinY);
      const spineSpan = Math.max(1, WP.y - NP.cy);

      // Precompute forward-kinematic joint pivots for topwear arms & draped sleeves
      const skel = L.skel;
      let aL = null;
      let aR = null;
      let lEpx = 0, lEpy = 0, lWpx = 0, lWpy = 0;
      let rEpx = 0, rEpy = 0, rWpx = 0, rWpy = 0;
      const lS = e.armLSh || 0, lE = e.armLEl || 0, lW = e.armLWr || 0;
      const rS = e.armRSh || 0, rE = e.armREl || 0, rW = e.armRWr || 0;
      const slvL = e.sleeveLDX || 0;
      const slvR = e.sleeveRDX || 0;

      if (skel && SK) {
        aL = SK.armL || null;
        aR = SK.armR || null;
        if (aL) {
          const cS = Math.cos(lS), sS = Math.sin(lS);
          const dxE = aL.elbow.x - aL.shoulder.x, dyE = aL.elbow.y - aL.shoulder.y;
          lEpx = aL.shoulder.x + dxE * cS - dyE * sS;
          lEpy = aL.shoulder.y + dxE * sS + dyE * cS;
          const dxW = aL.wrist.x - aL.elbow.x, dyW = aL.wrist.y - aL.elbow.y;
          const cSE = Math.cos(lS + lE), sSE = Math.sin(lS + lE);
          lWpx = lEpx + dxW * cSE - dyW * sSE;
          lWpy = lEpy + dxW * sSE + dyW * cSE;
        }
        if (aR && aR.mode === "free") {
          const cS = Math.cos(rS), sS = Math.sin(rS);
          const dxE = aR.elbow.x - aR.shoulder.x, dyE = aR.elbow.y - aR.shoulder.y;
          rEpx = aR.shoulder.x + dxE * cS - dyE * sS;
          rEpy = aR.shoulder.y + dxE * sS + dyE * cS;
          const dxW = aR.wrist.x - aR.elbow.x, dyW = aR.wrist.y - aR.elbow.y;
          const cSE = Math.cos(rS + rE), sSE = Math.sin(rS + rE);
          rWpx = rEpx + dxW * cSE - dyW * sSE;
          rWpy = rEpy + dxW * sSE + dyW * cSE;
        }
      }

      for (let k = 0; k < n; k += 2) {
        let x = b[k];
        let y = b[k + 1];
        const vi = k >> 1;
        const bPin = y > bottomPinY ? 1.0 - smooth((y - bottomPinY) / bottomSpan) : 1.0;

        // 0. True 2D Skeletal Arm FK + Draped Sleeve Spring Physics (on topwear!)
        if (skel) {
          // Left outstretched casting arm (3-joint shoulder -> elbow -> wrist + billowing draped sleeve)
          const wLS = skel.wLS[vi];
          if (wLS > 0.002 && aL) {
            const ang1 = lS * wLS * bPin;
            if (Math.abs(ang1) > 1e-5) {
              const c1 = Math.cos(ang1), s1 = Math.sin(ang1);
              const rx = x - aL.shoulder.x, ry = y - aL.shoulder.y;
              x = aL.shoulder.x + rx * c1 - ry * s1;
              y = aL.shoulder.y + rx * s1 + ry * c1;
            }
            const wLE = skel.wLE[vi];
            if (wLE > 0.002) {
              const ang2 = lE * wLE * bPin;
              if (Math.abs(ang2) > 1e-5) {
                const c2 = Math.cos(ang2), s2 = Math.sin(ang2);
                const rx = x - lEpx, ry = y - lEpy;
                x = lEpx + rx * c2 - ry * s2;
                y = lEpy + rx * s2 + ry * c2;
              }
            }
            const wLW = skel.wLW[vi];
            if (wLW > 0.002) {
              const ang3 = lW * wLW * bPin;
              if (Math.abs(ang3) > 1e-5) {
                const c3 = Math.cos(ang3), s3 = Math.sin(ang3);
                const rx = x - lWpx, ry = y - lWpy;
                x = lWpx + rx * c3 - ry * s3;
                y = lWpy + rx * s3 + ry * c3;
              }
            }
            const wSlv = skel.wLSlv[vi];
            if (wSlv > 0.002 && Math.abs(slvL) > 1e-4) {
              // Draped sleeve billows horizontally even near lower ruffles; vertical lift fades at bottom frame
              const slvX = slvL * wSlv * (0.35 + 0.65 * bPin);
              x += slvX;
              y += Math.abs(slvX) * 0.12 * bPin;
            }
          }

          // Right arm: rigid-cradle grimoire book (Gemini/Claude) OR free 3-joint arm + sleeve (GPT)
          if (aR && aR.mode === "free") {
            const wRS = skel.wRS[vi];
            if (wRS > 0.002) {
              const ang1 = rS * wRS * bPin;
              if (Math.abs(ang1) > 1e-5) {
                const c1 = Math.cos(ang1), s1 = Math.sin(ang1);
                const rx = x - aR.shoulder.x, ry = y - aR.shoulder.y;
                x = aR.shoulder.x + rx * c1 - ry * s1;
                y = aR.shoulder.y + rx * s1 + ry * c1;
              }
              const wRE = skel.wRE[vi];
              if (wRE > 0.002) {
                const ang2 = rE * wRE * bPin;
                if (Math.abs(ang2) > 1e-5) {
                  const c2 = Math.cos(ang2), s2 = Math.sin(ang2);
                  const rx = x - rEpx, ry = y - rEpy;
                  x = rEpx + rx * c2 - ry * s2;
                  y = rEpy + rx * s2 + ry * c2;
                }
              }
              const wRW = skel.wRW[vi];
              if (wRW > 0.002) {
                const ang3 = rW * wRW * bPin;
                if (Math.abs(ang3) > 1e-5) {
                  const c3 = Math.cos(ang3), s3 = Math.sin(ang3);
                  const rx = x - rWpx, ry = y - rWpy;
                  x = rWpx + rx * c3 - ry * s3;
                  y = rWpy + rx * s3 + ry * c3;
                }
              }
              const wSlv = skel.wRSlv[vi];
              if (wSlv > 0.002 && Math.abs(slvR) > 1e-4) {
                const slvX = slvR * wSlv * (0.35 + 0.65 * bPin);
                x += slvX;
                y += Math.abs(slvX) * 0.12 * bPin;
              }
            }
          } else if (aR && aR.mode === "book") {
            const wBk = skel.wRBook[vi];
            if (wBk > 0.002) {
              const angBk = rS * wBk * bPin;
              if (Math.abs(angBk) > 1e-5) {
                const cbk = Math.cos(angBk), sbk = Math.sin(angBk);
                const rx = x - aR.shoulder.x, ry = y - aR.shoulder.y;
                x = aR.shoulder.x + rx * cbk - ry * sbk;
                y = aR.shoulder.y + rx * sbk + ry * cbk;
              }
              y += (e.armRBreathY || 0) * wBk * bPin;
            }
          }
        }

        // 1. Eye features (iris gaze tracking + FBO-clipped smooth lid compression + drawn eye_close)
        if (L.fade === "eyeOpen" && EA) {
          if (bn === "irides") {
            const ibx = e.irisBounceX || 1;
            const iby = e.irisBounceY || 1;
            x = EA.icx + (x - EA.icx) * ibx;
            y = EA.icy + (y - EA.icy) * iby;
            x += e.eyeX * 9.5 * FS;
            y += e.eyeY * 5.2 * FS;
            const tl = smooth((0.36 - vOpen) / 0.36);
            y = EA.closeY + (y - EA.closeY) * (1 - 0.72 * tl);
          } else {
            y = EA.closeY + (y - EA.closeY) * (1 - 0.78 * (1 - vOpen));
          }
        }
        if (L.fade === "eyeClose" && EA) {
          y -= vOpen * 2.2 * FS;
        }
        if (bn === "eyebrow") {
          y += (-e.brow * 6.5 + (1 - vOpen) * 2.6) * FS;
        }

        // 2. 2.5D head turn, tilt & per-layer depth parallax
        let hw = isHead ? 1.0 : L.group === "body" ? 0.08 : 0.0;
        if (bn === "neck") {
          hw = 0.62 * smooth((A.neckBottom - y) / Math.max(1, A.neckBottom - A.neckTop));
        }
        if (hw > 0) {
          const rx = x - NP.cx;
          const ry = y - NP.cy;
          const rx2 = rx * cz - ry * sz;
          const ry2 = rx * sz + ry * cz;
          x += (rx2 - rx) * hw;
          y += (ry2 - ry) * hw;
          const dd = L.depth;
          x += hw * FS * pScale * (e.angleX * (13 + 34 * (dd - 1)) + e.angleX * (NP.cy - y) * 0.024);
          y += hw * FS * pScale * (-e.angleY * (8 + 26 * (dd - 1)) - e.angleY * (dd - 1) * (y - FC.y) * 0.045);
        }

        // 3. Double-spring hair, wing & tail strand physics (root u=0 -> strictly 0.000px drift!)
        if (physOn) {
          const u = kind === "fh" ? Math.min(1, L.su[vi] * 1.45) : L.su[vi];
          const amp = Math.pow(u, powA) * ampK;
          const softMix = Math.min(1, Math.pow(u, 1.2) * softK);
          let dx = 0;
          for (let s = 0; s < nS; s++) {
            const w = L.sw[vi * nS + s];
            if (w < 0.001) continue;
            const sp = L.spr[s];
            dx += w * (sp.stiff.dx * (1 - softMix) + sp.soft.dx * softMix);
          }
          x += dx * amp;
          y += Math.abs(dx) * amp * 0.11;
        }

        // 4. Unified Organic Torso Breathing + Spine Sway (head inherits exact neck-pivot parent transform!)
        if (isHead) {
          // Exact parent coupling from torso breathing + spine lean at neckPivot -> ZERO neck gap!
          x += parent.dNPx;
          y += parent.dNPy - (e.breathHead - e.breath) * 2.2 * FS * T.breathAmp * e.motionScale;
        } else {
          // Smooth vertical torso weight: 0 at waistPivot/bottom -> 1 at shoulders/neck
          const torsoU = smooth((WP.y - y) / spineSpan);
          const brMul = T.breathAmp * e.motionScale * bPin;
          // Inhale lifts shoulders, chest, arms & wings smoothly
          y -= breathLift * torsoU * bPin;
          if (bn === "topwear") {
            // Subtle ribcage expansion on inhale (exclude rigid book core so book never stretches)
            const notBook = skel && aR && aR.mode === "book" ? 1.0 - skel.wRBook[vi] : 1.0;
            x = NP.cx + (x - NP.cx) * (1 + e.breath * 0.0085 * torsoU * brMul * notBook);
            const gx = (x - CHEST.cx) / CHEST.rx;
            const gy = (y - CHEST.cy) / CHEST.ry;
            y += this.bounce.dy * T.bustAmp * e.motionScale * Math.exp(-gx * gx - gy * gy) * notBook;
          }
          // Spine sway around waistPivot + subtle horizontal weight shift (bottom edge stays pinned!)
          if (bPin > 0.005) {
            const rx = x - WP.x;
            const ry = y - WP.y;
            const sx = WP.x + rx * cb - ry * sb + bodyShiftX * torsoU;
            const sy = WP.y + rx * sb + ry * cb;
            x = x + (sx - x) * bPin;
            y = y + (sy - y) * bPin;
          }
        }

        o[k] = x;
        o[k + 1] = y;
      }
    }

    updateFingertipStagePos(rig, e, parent) {
      if (!rig.SK || !rig.SK.armL) {
        rig.fingertipStage = null;
        return;
      }
      const aL = rig.SK.armL;
      const lS = e.armLSh || 0, lE = e.armLEl || 0, lW = e.armLWr || 0;
      const c1 = Math.cos(lS), s1 = Math.sin(lS);
      const ex = aL.shoulder.x + (aL.elbow.x - aL.shoulder.x) * c1 - (aL.elbow.y - aL.shoulder.y) * s1;
      const ey = aL.shoulder.y + (aL.elbow.x - aL.shoulder.x) * s1 + (aL.elbow.y - aL.shoulder.y) * c1;
      const c2 = Math.cos(lS + lE), s2 = Math.sin(lS + lE);
      const wx = ex + (aL.wrist.x - aL.elbow.x) * c2 - (aL.wrist.y - aL.elbow.y) * s2;
      const wy = ey + (aL.wrist.x - aL.elbow.x) * s2 + (aL.wrist.y - aL.elbow.y) * c2;
      const c3 = Math.cos(lS + lE + lW), s3 = Math.sin(lS + lE + lW);
      let x = wx + (aL.tip.x - aL.wrist.x) * c3 - (aL.tip.y - aL.wrist.y) * s3;
      let y = wy + (aL.tip.x - aL.wrist.x) * s3 + (aL.tip.y - aL.wrist.y) * c3;

      // Apply exact same torso breath & spine sway
      const WP = rig.WP;
      const spineSpan = Math.max(1, WP.y - rig.NP.cy);
      const torsoU = smooth((WP.y - y) / spineSpan);
      y -= parent.breathLift * torsoU;
      const rx = x - WP.x, ry = y - WP.y;
      x = WP.x + rx * parent.cb - ry * parent.sb + parent.bodyShiftX * torsoU;
      y = WP.y + rx * parent.sb + ry * parent.cb;

      const pl = rig.placement;
      rig.fingertipStage = {
        x: pl.x + (x * pl.w) / rig.W,
        y: pl.y + (y * pl.h) / rig.H,
      };
    }

    updateSprings(rig, e, t, dt) {
      const FS = rig.FS;
      const headDX = (e.angleX * 13 + e.angleZ * 0.062 * (rig.NP.cy - rig.FC.y) + e.body * 15) * FS;
      const bodyDX = (e.body * 22 + e.angleX * 2.2) * FS;

      for (const L of rig.layers) {
        if (!L.spr) continue;
        const base = L.group === "head" ? headDX : bodyDX;
        const windScale = L.phys === "sway" && L.group !== "head" ? 2.4 : 1.0;
        for (const sp of L.spr) {
          const w = e.physActive
            ? (1.75 * Math.sin(t * 0.72 + sp.phase) + 0.90 * Math.sin(t * 1.68 + sp.phase * 2.1)) * windScale * e.motionScale
            : 0;
          const txv = base + w * FS;
          stepSpring(sp.stiff, txv, 68, 9.2, dt);
          sp.stiff.dx = -(sp.stiff.x - txv) * 2.0;
          stepSpring(sp.soft, txv, 15, 1.45, dt);
          sp.soft.dx = -(sp.soft.x - txv) * 2.6;
        }
      }

      // 120Hz secondary cloth springs for left & right hanging draped sleeves!
      const slvBaseL = (e.body * 18 + (e.armLSh || 0) * 180 + (e.armLEl || 0) * 140) * FS;
      const slvWindL = e.physActive ? (3.2 * Math.sin(t * 0.88 + 0.6) + 1.5 * Math.sin(t * 1.95 + 1.4)) * e.motionScale * FS : 0;
      const txL = slvBaseL + slvWindL;
      stepSpring(rig.sleeveSprL.stiff, txL, 46, 6.2, dt);
      stepSpring(rig.sleeveSprL.soft, txL, 12, 1.35, dt);
      e.sleeveLDX = clamp(-((rig.sleeveSprL.stiff.x - txL) * 0.65 + (rig.sleeveSprL.soft.x - txL) * 1.25), -34 * FS, 34 * FS);

      const slvBaseR = (e.body * 18 - (e.armRSh || 0) * 170 - (e.armREl || 0) * 130) * FS;
      const slvWindR = e.physActive ? (3.0 * Math.sin(t * 0.82 + 2.3) + 1.4 * Math.sin(t * 1.85 + 0.4)) * e.motionScale * FS : 0;
      const txR = slvBaseR + slvWindR;
      stepSpring(rig.sleeveSprR.stiff, txR, 46, 6.2, dt);
      stepSpring(rig.sleeveSprR.soft, txR, 12, 1.35, dt);
      e.sleeveRDX = clamp(-((rig.sleeveSprR.stiff.x - txR) * 0.65 + (rig.sleeveSprR.soft.x - txR) * 1.25), -34 * FS, 34 * FS);

      const bustTgt = (e.breath * 4.2 - e.angleY * 4.8 + e.body * 4.2) * FS;
      stepSpring(this.bounce, bustTgt, 125, 4.5, dt);
      this.bounce.dy = -(this.bounce.x - bustTgt) * 2.5;
    }

    render(dt, opts) {
      if (!this.supported || !this.current) return false;
      const rig = this.current;
      const T = rig.tuning;
      const motion = opts.charMotion != null ? opts.charMotion : 1.0;
      const audioEnergy = opts.audioEnergy || 0;
      this.simTime += dt;
      const t = this.simTime;

      let e;
      if (this.overrideParams) {
        // Deterministic inspection pose for QA (rest, blink, left, right, armUp, armDown)
        e = Object.assign(
          {
            angleX: 0,
            angleY: 0,
            angleZ: 0,
            body: 0,
            eyeOpenL: 1,
            eyeOpenR: 1,
            eyeX: 0,
            eyeY: 0,
            brow: 0,
            breath: 0,
            breathHead: 0,
            armLSh: 0,
            armLEl: 0,
            armLWr: 0,
            armRSh: 0,
            armREl: 0,
            armRWr: 0,
            armRBreathY: 0,
            sleeveLDX: 0,
            sleeveRDX: 0,
            irisBounceX: 1,
            irisBounceY: 1,
            motionScale: 1,
            physActive: false,
          },
          this.overrideParams
        );
        if (e.physActive) {
          this.updateSprings(rig, e, t, dt || 1 / 60);
        }
      } else {
        // Expressive, graceful full-body Live2D choreography: head + spine sway + breathing + articulated arms & sleeves!
        const mx = clamp(opts.mouseX || 0, -1, 1);
        const my = clamp(opts.mouseY || 0, -1, 1);
        const idle = T.idleAmp * motion;
        const FS = rig.FS;

        const tgtAngleX = clamp(
          (0.18 * Math.sin(t * 0.36) + 0.07 * Math.sin(t * 0.94 + 0.8)) * idle + mx * T.mouseHeadGain * motion,
          -0.85,
          0.85
        );
        const tgtAngleY = clamp(
          (0.11 * Math.sin(t * 0.28 + 1.4) + 0.05 * Math.sin(t * 0.71)) * idle - my * T.mouseHeadGain * 0.72 * motion,
          -0.65,
          0.65
        );
        const tgtAngleZ = clamp(
          (0.14 * Math.sin(t * 0.24 + 0.5) + 0.05 * Math.cos(t * 0.61)) * idle + mx * 0.16 * motion,
          -0.55,
          0.55
        );
        const tgtBody = clamp(
          (0.36 * Math.sin(t * 0.44 + 0.6) + 0.14 * Math.sin(t * 0.92 + 2.1)) * idle + mx * 0.34 * motion,
          -0.75,
          0.75
        );
        const tgtEyeX = clamp(0.14 * Math.sin(t * 0.48 + 0.4) * idle + mx * T.mouseEyeGain * motion, -0.85, 0.85);
        const tgtEyeY = clamp(0.08 * Math.sin(t * 0.35 + 1.9) * idle - my * T.mouseEyeGain * 0.55 * motion, -0.65, 0.65);

        const eyeOpen = clamp(1.0 - (opts.blinkClosed || 0), 0, 1);
        if (this.prevBlinkOpen < 0.15 && eyeOpen >= 0.15) {
          this.irisBounceT = 0;
        }
        this.prevBlinkOpen = eyeOpen;
        if (this.irisBounceT >= 0) {
          this.irisBounceT += dt;
          if (this.irisBounceT > 0.45) this.irisBounceT = -1;
        }

        const kS = 1 - Math.exp(-dt * 8.5);
        const kB = 1 - Math.exp(-dt * 5.2);
        this.cur.angleX += (tgtAngleX - this.cur.angleX) * kS;
        this.cur.angleY += (tgtAngleY - this.cur.angleY) * kS;
        this.cur.angleZ += (tgtAngleZ - this.cur.angleZ) * kS;
        this.cur.body += (tgtBody - this.cur.body) * kB;
        this.cur.eyeX += (tgtEyeX - this.cur.eyeX) * kS;
        this.cur.eyeY += (tgtEyeY - this.cur.eyeY) * kS;
        this.cur.eyeOpenL = eyeOpen;
        this.cur.eyeOpenR = eyeOpen;
        this.cur.brow = 0.07 * Math.sin(t * 0.25) * idle;

        let ibx = 1;
        let iby = 1;
        if (this.irisBounceT >= 0) {
          const p = this.irisBounceT / 0.45;
          const damp = Math.exp(-2.8 * p);
          const sc = 1 + 0.075 * Math.sin(p * Math.PI * 3.5) * damp;
          const sq = 0.045 * Math.sin(p * Math.PI * 3.5 + Math.PI / 2) * damp;
          ibx = sc * (1 + sq);
          iby = sc * (1 - sq);
        }

        const breathPeriod = 3.8;
        const audioBreathBoost = 1.0 + Math.min(0.24, audioEnergy * 0.20);
        const breath = (0.5 + 0.5 * Math.sin((t * 2 * Math.PI) / breathPeriod)) * audioBreathBoost;
        const breathHead = (0.5 + 0.5 * Math.sin((t * 2 * Math.PI) / breathPeriod - 0.55)) * audioBreathBoost;

        // Articulated Left Casting Arm (smooth shoulder -> delayed elbow -> delicate wrist wave + mouse follow!)
        const armLSh = clamp(
          (0.062 * Math.sin(t * 1.15 - 0.35) + 0.022 * Math.sin(t * 2.05 + 0.7)) * idle
            + (breath - 0.5) * 0.026 * motion
            + (-my * 0.046 + mx * 0.016) * motion,
          -0.12,
          0.12
        );
        const armLEl = clamp(
          (0.056 * Math.sin(t * 1.15 - 1.05) + 0.020 * Math.sin(t * 2.05 - 0.1)) * idle
            + (-my * 0.030) * motion,
          -0.11,
          0.11
        );
        const armLWr = clamp(
          (0.072 * Math.sin(t * 1.15 - 1.68) + 0.024 * Math.cos(t * 1.82)) * idle
            + (-my * 0.026) * motion,
          -0.13,
          0.13
        );

        // Articulated Right Arm (coherent grimoire cradle on Gemini/Claude, free fluid arm on GPT!)
        const isFreeR = rig.SK && rig.SK.armR && rig.SK.armR.mode === "free";
        const armRSh = isFreeR
          ? clamp(
              (-0.056 * Math.sin(t * 1.08 + 1.1) - 0.020 * Math.sin(t * 1.95 + 0.3)) * idle
                + (my * 0.042 + mx * 0.015) * motion,
              -0.11,
              0.11
            )
          : clamp((-0.022 * Math.sin(t * 1.65 - 0.5) * idle - (breath - 0.5) * 0.026 * motion), -0.05, 0.05);
        const armREl = isFreeR
          ? clamp((-0.052 * Math.sin(t * 1.08 + 0.42) - 0.018 * Math.cos(t * 1.85)) * idle + my * 0.026 * motion, -0.10, 0.10)
          : 0;
        const armRWr = isFreeR
          ? clamp((-0.068 * Math.sin(t * 1.08 - 0.25) - 0.022 * Math.sin(t * 2.15)) * idle + my * 0.024 * motion, -0.12, 0.12)
          : 0;
        const armRBreathY = isFreeR ? 0 : -(breath - 0.5) * 5.2 * FS * motion;

        e = {
          angleX: this.cur.angleX,
          angleY: this.cur.angleY,
          angleZ: this.cur.angleZ,
          body: this.cur.body,
          eyeOpenL: this.cur.eyeOpenL,
          eyeOpenR: this.cur.eyeOpenR,
          eyeX: this.cur.eyeX,
          eyeY: this.cur.eyeY,
          brow: this.cur.brow,
          breath,
          breathHead,
          armLSh,
          armLEl,
          armLWr,
          armRSh,
          armREl,
          armRWr,
          armRBreathY,
          sleeveLDX: 0,
          sleeveRDX: 0,
          irisBounceX: ibx,
          irisBounceY: iby,
          motionScale: motion,
          physActive: motion > 0.01,
        };
        this.updateSprings(rig, e, t, dt);
      }

      const parent = this.computeNeckParent(rig, e);
      this.updateFingertipStagePos(rig, e, parent);

      const items = [];
      const masks = [];
      for (const L of rig.layers) {
        const isMask = L.bn === "eyewhite" && !!L.side;
        const alpha = L.visible ? this.fadeAlpha(L, e, T.eyeEase) * L.opacity : 0;
        if (alpha < 0.004 && !isMask) continue;
        this.deformLayer(rig, L, e, parent);
        this.renderer.positions(L, L.cur);
        if (isMask) masks.push({ L, side: L.side });
        if (alpha >= 0.004) {
          items.push({ L, alpha, clip: L.bn === "irides" && L.side ? L.side : null });
        }
      }

      this.renderer.draw({
        width: rig.W,
        height: rig.H,
        masks,
        items,
      });
      return true;
    }
  }

  root.Live2DWallpaperEngine = Live2DWallpaperEngine;
})(window);
