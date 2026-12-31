/* The showroom is a single fixed backdrop. Three independently transparent
   foreground layers share a common coordinate system. Only the outgoing plume
   and the moving brush are animated; the car and background never move. */
(() => {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const colors = window.matchMedia("(forced-colors: active)");
  if (motion.matches || colors.matches || !window.HTMLCanvasElement) return;

  const clamp = value => Math.max(0, Math.min(1, value));
  const ease = value => value * value * (3 - 2 * value);
  const load = name => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = "images/headings/option-b-layer-" + name + ".webp";
    if (img.decode) img.decode().then(() => resolve(img), reject);
    else if (img.complete && img.naturalWidth) resolve(img);
  });
  const assets = Promise.all(["background","car","flame","brush"].map(load));
  // Install the initial state before decoding, so the completed artwork
  // does not briefly flash before painting starts. On any failure, settle
  // back to the non-animated layout, without a background swap.
  const startScene = async art => {
    if (art.dataset.paintStarted || document.hidden || motion.matches || colors.matches) return;
    art.dataset.paintStarted = "true";
    const width = 1040, height = 188, sourceTop = 86;
    const anchorPx = 698, nozzlePx = 819;
    const anchor = anchorPx/width*100, nozzle = nozzlePx/width*100;
    const from = 71.25, duration = 2750;
    const flame = art.querySelector(".option-b-flame");
    if (!flame) return;
    const canvas = document.createElement("canvas");
    canvas.className = "option-b-flame-canvas";
    canvas.width = width;
    canvas.height = height;
    canvas.setAttribute("aria-hidden","true");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    // Keep the floor glow fixed to the showroom rather than stretching its
    // underlying floor texture as the airborne flame tip moves.
    const reflection = document.createElement("canvas");
    reflection.width = width;
    reflection.height = height;
    const reflectionCtx = reflection.getContext("2d");
    if (!reflectionCtx) return;
    flame.appendChild(canvas);
    let flameImage;
    let frame = 0, start, ended = false;
    const vars = ["--brush-x","--mist-opacity","--brush-front"];
    const set = (name,value,unit="%") => art.style.setProperty(name,value.toFixed(3)+unit);
    const finish = () => {
      if (ended) return;
      ended = true;
      cancelAnimationFrame(frame);
      art.classList.remove("is-option-b-painting");
      canvas.remove();
      vars.forEach(name=>art.style.removeProperty(name));
      document.removeEventListener("visibilitychange",onVisibility);
      window.removeEventListener("resize",finish);
      motion.removeEventListener?.("change",finish);
      colors.removeEventListener?.("change",finish);
    };
    const onVisibility = () => { if (document.hidden) finish(); };
    const apply = progress => {
      const travel = ease(clamp(progress / .94));
      const front = from + (nozzle-from)*travel;
      set("--brush-front",front);
      set("--brush-x",front-nozzle);
      // The plume's width is derived directly from the nozzle coordinate,
      // so its original narrow tip cannot get ahead of or lag behind it.
      // Keep the rear-quarter section static, and finish at scale 1.
      const scale = (front-anchor)/(nozzle-anchor);
      if (flameImage) {
        ctx.clearRect(0,0,width,height);
        if (scale >= .99999) {
          ctx.drawImage(flameImage,0,sourceTop,width,height,0,0,width,height);
        } else {
          // Stretch only the airborne part of the outgoing plume.
          ctx.drawImage(flameImage,anchorPx,sourceTop,width-anchorPx,height,
            anchorPx,0,(width-anchorPx)*scale,height);
          const airMatte = ctx.createLinearGradient(0,138,0,165);
          airMatte.addColorStop(0,"#fff");
          airMatte.addColorStop(1,"#ffffff00");
          ctx.globalCompositeOperation = "destination-in";
          ctx.fillStyle = airMatte;
          ctx.fillRect(0,0,width,height);
          ctx.globalCompositeOperation = "source-over";

          // Reveal only the orange floor glow, without moving the floor.
          // Its broad feather prevents any vertical line as it grows.
          const r = reflectionCtx;
          r.clearRect(0,0,width,height);
          r.drawImage(flameImage,anchorPx,sourceTop,width-anchorPx,height,
            anchorPx,0,width-anchorPx,height);
          const floorMatte = r.createLinearGradient(0,138,0,165);
          floorMatte.addColorStop(0,"#ffffff00");
          floorMatte.addColorStop(1,"#fff");
          r.globalCompositeOperation = "destination-in";
          r.fillStyle = floorMatte;
          r.fillRect(0,0,width,height);
          const edge = front/100*width + 30*travel;
          const floorReveal = r.createLinearGradient(edge-34,0,edge+12,0);
          floorReveal.addColorStop(0,"#fff");
          floorReveal.addColorStop(1,"#ffffff00");
          r.fillStyle = floorReveal;
          r.fillRect(0,0,width,height);
          r.globalCompositeOperation = "source-over";
          // Complementary vertical mattes sum smoothly across the floor.
          ctx.globalCompositeOperation = "lighter";
          ctx.drawImage(reflection,0,0);
          ctx.globalCompositeOperation = "source-over";
          // Copy the rear quarter in place; the join is a single integer
          // pixel boundary and the stationary car never moves.
          ctx.drawImage(flameImage,0,sourceTop,anchorPx,height,0,0,anchorPx,height);
        }
      }
      const mist=.36*ease(clamp(progress/.13))*(1-ease(clamp((progress-.80)/.20)));
      set("--mist-opacity",mist,"");
    };
    apply(0);
    art.classList.add("is-option-b-painting");
    document.addEventListener("visibilitychange",onVisibility);
    window.addEventListener("resize",finish,{once:true});
    motion.addEventListener?.("change",finish,{once:true});
    colors.addEventListener?.("change",finish,{once:true});
    try { [, , flameImage] = await assets; } catch { finish(); return; }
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
