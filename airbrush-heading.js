/* The showroom is a single fixed backdrop. Three independently transparent
   foreground layers share a common coordinate system. Only the flame matte
   and the moving brush are animated; the car and background never move. */
(() => {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const colors = window.matchMedia("(forced-colors: active)");
  if (motion.matches || colors.matches || !window.CSS ||
      !CSS.supports("mask-image", "linear-gradient(90deg,#000,transparent)")) return;

  const clamp = value => Math.max(0, Math.min(1, value));
  const ease = value => value * value * (3 - 2 * value);
  const load = name => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = reject;
    img.src = "images/headings/option-b-layer-" + name + ".webp";
    if (img.decode) img.decode().then(resolve, reject);
    else if (img.complete && img.naturalWidth) resolve();
  });
  const assets = Promise.all(["background","car","flame","brush"].map(load));
  // Install the initial state before decoding, so the completed artwork
  // does not briefly flash before painting starts. On any failure, settle
  // back to the non-animated layout, without a background swap.
  const startScene = async art => {
    if (art.dataset.paintStarted || document.hidden || motion.matches || colors.matches) return;
    art.dataset.paintStarted = "true";
    const from = 67.5, nozzle = 78.6, duration = 2750;
    let frame = 0, start, ended = false;
    const vars = ["--flame-reveal","--brush-x","--brush-y","--mist-opacity","--brush-front"];
    const set = (name,value,unit="%") => art.style.setProperty(name,value.toFixed(3)+unit);
    const finish = () => {
      if (ended) return;
      ended = true;
      cancelAnimationFrame(frame);
      art.classList.remove("is-option-b-painting");
      vars.forEach(name=>art.style.removeProperty(name));
      document.removeEventListener("visibilitychange",onVisibility);
      window.removeEventListener("resize",finish);
      motion.removeEventListener?.("change",finish);
      colors.removeEventListener?.("change",finish);
    };
    const onVisibility = () => { if (document.hidden) finish(); };
    const apply = progress => {
      const travel = ease(clamp(progress / .88));
      const settle = ease(clamp((progress - .88) / .12));
      const front = from + (nozzle-from)*travel;
      set("--brush-front",front);
      set("--brush-x",front-nozzle);
      set("--brush-y",-1.25*(1-travel)-.9*Math.sin(travel*Math.PI*2));
      // Move a feathered reveal across *only* the flame extension.
      // The ending clears its matte, leaving the same brush and image pixels
      // in the same position, so there is no final-frame dissolve.
      set("--flame-reveal",front + 1.8 + (110-nozzle-1.8)*settle);
      const mist=.58*ease(clamp(progress/.13))*(1-ease(clamp((progress-.75)/.25)));
      set("--mist-opacity",mist,"");
    };
    apply(0);
    art.classList.add("is-option-b-painting");
    document.addEventListener("visibilitychange",onVisibility);
    window.addEventListener("resize",finish,{once:true});
    motion.addEventListener?.("change",finish,{once:true});
    colors.addEventListener?.("change",finish,{once:true});
    try { await assets; } catch { finish(); return; }
    if (ended || document.hidden || motion.matches || colors.matches) { finish(); return; }
    const draw = time => {
      if (ended || motion.matches || colors.matches || document.hidden) { finish(); return; }
      if (start === undefined) start=time;
      const progress=clamp((time-start)/duration);
      apply(progress);
      if (progress<1) frame=requestAnimationFrame(draw);
      else finish();
    };
    frame=requestAnimationFrame(draw);
  };
  document.querySelectorAll(".airbrush-heading-art").forEach(startScene);
})();
