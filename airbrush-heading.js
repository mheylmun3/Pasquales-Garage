/* The finished scene uses the original Option B pixels. A softly feathered
   reveal and a precisely clipped moving airbrush from that same scene create
   the finishing pass; reduced motion and no-JS always show the finished art. */
(() => {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const colors = window.matchMedia("(forced-colors: active)");
  if (motion.matches || colors.matches || !window.CSS ||
      !CSS.supports("mask-image", "linear-gradient(90deg,#000,transparent)") ||
      !CSS.supports("mask-composite", "intersect") ||
      !CSS.supports("clip-path", "polygon(0% 0%,100% 0%,100% 100%)")) return;

  const clamp = value => Math.max(0, Math.min(1, value));
  const ease = value => value * value * (3 - 2 * value);
  const artwork = new Image();
  artwork.src = "images/headings/option-b-showroom-titleless.webp";
  const startScene = async art => {
    if (art.dataset.paintStarted || document.hidden || motion.matches || colors.matches) return;
    art.dataset.paintStarted = "true";
    try { if (artwork.decode) await artwork.decode(); } catch { return; }
    if (!artwork.naturalWidth || document.hidden || motion.matches || colors.matches) return;
    const from = 66, nozzle = 78.6, duration = 2750;
    let frame, start, ended = false;
    const vars = ["--scene-reveal","--brush-x","--brush-y","--brush-opacity","--mist-opacity","--brush-front"];
    const set = (name,value,unit="%") => art.style.setProperty(name,value.toFixed(3)+unit);
    const finish = () => {
      if (ended) return;
      ended = true;
      cancelAnimationFrame(frame);
      art.classList.remove("is-option-b-painting");
      vars.forEach(name=>art.style.removeProperty(name));
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", finish);
      motion.removeEventListener?.("change",finish);
      colors.removeEventListener?.("change",finish);
    };
    const onVisibility = () => { if (document.hidden) finish(); };
    const apply = (progress) => {
      const travel = ease(clamp(progress / .86));
      const settle = ease(clamp((progress - .86) / .14));
      const front = from + (nozzle-from)*travel;
      set("--brush-front",front);
      set("--brush-x",front-nozzle);
      set("--brush-y",-1.5*(1-travel)-1.15*Math.sin(travel*Math.PI*2));
      // Reveal the original flame trail behind the moving nozzle, then the
      // exact rest of the finished scene while the cutout gently dissolves.
      set("--scene-reveal",front-0.5+(110-nozzle)*settle);
      set("--brush-opacity",1-settle,"");
      const mist=.65*ease(clamp(progress/.12))*(1-ease(clamp((progress-.72)/.28)));
      set("--mist-opacity",mist,"");
    };
    apply(0);
    art.classList.add("is-option-b-painting");
    document.addEventListener("visibilitychange",onVisibility);
    window.addEventListener("resize",finish,{once:true});
    motion.addEventListener?.("change",finish,{once:true});
    colors.addEventListener?.("change",finish,{once:true});
    const draw = time => {
      if (ended || motion.matches || colors.matches || document.hidden) { finish(); return; }
      if (start === undefined) start = time;
      const progress = clamp((time-start)/duration);
      apply(progress);
      if (progress < 1) frame=requestAnimationFrame(draw);
      else finish();
    };
    frame=requestAnimationFrame(draw);
  };
  document.querySelectorAll(".airbrush-heading-art").forEach(startScene);
})();
