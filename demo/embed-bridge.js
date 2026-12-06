/*
 * Embed bridge for the live wallpaper demo at the top of the submission web page.
 *
 * phase5_package_submission.py (export_demo) copies wallpaper_web/ into submission/web/demo/ and adds
 * this file to the copy as embed-bridge.js, loaded right after app.js. wallpaper_web/ itself is not
 * changed. The bridge drives app.js only through the Wallpaper Engine hook that app.js already defines
 * (window.wallpaperPropertyListener), and talks to the page above with postMessage:
 *
 *   page -> demo  {mpp: "theme", value: 0 | 1 | 2}       show one character (ends the auto cycle)
 *                 {mpp: "auto", value: true | false}     auto cycle on or off
 *                 {mpp: "visible", value: true | false}  hold the animation while the demo is scrolled away
 *                 {mpp: "hello"}                         ask for the current state
 *   demo -> page  {mpp: "state", theme: 0 | 1 | 2, auto: true | false}
 *
 * The auto cycle rides on the wallpaper's own slideshow switch (PLAY / AUTO in its floating switcher)
 * but moves on every AUTO_SECONDS instead of after the wallpaper's 45 s. The microphone button is hidden,
 * since a page embedded this way may not use the microphone, and the floating switcher is hidden in
 * frames narrower than HUD_MIN_WIDTH, where the page's own buttons do its job.
 */
(() => {
  "use strict";
  const hook = window.wallpaperPropertyListener;
  if (!hook) return;

  const AUTO_SECONDS = 12;
  const HUD_MIN_WIDTH = 600;
  const apply = (props) => hook.applyUserProperties(props);
  const slideBtn = document.getElementById("btnSlideshow");
  const micBtn = document.getElementById("btnAudio");
  if (micBtn) micBtn.style.display = "none";

  const themeNow = () => {
    const m = document.body.className.match(/\btheme-(\d)\b/);
    return m ? Number(m[1]) : 0;
  };
  const autoOn = () => Boolean(slideBtn && slideBtn.classList.contains("on"));
  const showTheme = (n) => apply({ theme: { value: String(((n % 3) + 3) % 3) } });
  const setAuto = (on) => apply({ theme: { value: on ? "3" : String(themeNow()) } });

  // Hold requestAnimationFrame callbacks while the demo is out of view (app.js runs one frame loop,
  // and clamps each step to 50 ms, so it resumes smoothly).
  const raf = window.requestAnimationFrame.bind(window);
  const held = [];
  let paused = false;
  window.requestAnimationFrame = (cb) => {
    if (!paused) return raf(cb);
    held.push(cb);
    return 0;
  };
  const setPaused = (p) => {
    if (p === paused) return;
    paused = p;
    if (!paused) held.splice(0).forEach((cb) => raf(cb));
  };

  // Auto cycle: while the slideshow switch is on, show the next character every AUTO_SECONDS.
  let waited = 0;
  setInterval(() => {
    if (paused || !autoOn()) {
      waited = 0;
      return;
    }
    waited += 0.5;
    if (waited < AUTO_SECONDS) return;
    waited = 0;
    showTheme(themeNow() + 1); // this switches the slideshow off ...
    setAuto(true); // ... so switch it back on, which also restarts the wallpaper's own 45 s timer
  }, 500);

  // The floating switcher only where it fits.
  const fitHud = () => apply({ showhud: { value: window.innerWidth >= HUD_MIN_WIDTH } });
  fitHud();
  window.addEventListener("resize", fitHud);

  // Tell the page above which character is showing and whether the auto cycle is on, whenever either changes.
  let last = "";
  const report = () => {
    const state = { mpp: "state", theme: themeNow(), auto: autoOn() };
    const key = `${state.theme}/${state.auto}`;
    if (key === last || window.parent === window) return;
    last = key;
    window.parent.postMessage(state, "*");
  };
  const watch = new MutationObserver(report);
  watch.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  if (slideBtn) watch.observe(slideBtn, { attributes: true, attributeFilter: ["class"] });

  window.addEventListener("message", (e) => {
    const d = e.data;
    if (e.source !== window.parent || !d || typeof d !== "object") return;
    if (d.mpp === "theme") showTheme(Number(d.value) || 0);
    else if (d.mpp === "auto") setAuto(Boolean(d.value));
    else if (d.mpp === "visible") setPaused(!d.value);
    else if (d.mpp === "hello") {
      last = "";
      report();
    }
  });

  // Start cycling unless the viewer asked for less motion.
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) setAuto(true);
  report();
})();
