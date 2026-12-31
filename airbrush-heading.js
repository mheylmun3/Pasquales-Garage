/* One airbrush finishing pass. The original illustration is always the
   static fallback, including with JavaScript disabled or reduced motion. */
(() => {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const forcedColors = window.matchMedia("(forced-colors: active)");
  if (reducedMotion.matches || forcedColors.matches ||
      !window.CSS || !CSS.supports("clip-path", "inset(0)")) return;

  const duration = 3100;
  const clamp = value => Math.max(0, Math.min(1, value));
  const ease = value => value * value * (3 - 2 * value);

  for (const art of document.querySelectorAll(".airbrush-heading-art")) {
    const original = art.querySelector("picture");
    const image = original?.querySelector("img");
    if (!image) continue;

    const paint = async () => {
      if (art.dataset.paintFinished || art.dataset.paintStarted ||
          !image.naturalWidth || reducedMotion.matches || forcedColors.matches ||
          document.hidden) return;
      art.dataset.paintStarted = "true";

      // The airbrush is a separate composited layer using exactly the same
      // source artwork. Its left side is clipped away, so the car never moves.
      const brush = original.cloneNode(true);
      brush.className = "airbrush-brush-layer";
      brush.setAttribute("aria-hidden", "true");
      const brushImage = brush.querySelector("img");
      brushImage.removeAttribute("fetchpriority");
      art.append(brush);

      let frame, prepareTimer, ended = false;
      const finish = () => {
        if (ended) return;
        ended = true;
        cancelAnimationFrame(frame);
        clearTimeout(prepareTimer);
        art.classList.remove("is-painting", "is-preparing");
        for (const property of ["--pbk-sweep-front", "--pbk-sweep-lift", "--pbk-mist-opacity"])
          art.style.removeProperty(property);
        brush.remove();
        art.dataset.paintFinished = "true";
        document.removeEventListener("visibilitychange", onVisibility);
        window.removeEventListener("resize", finish);
        reducedMotion.removeEventListener?.("change", finish);
        forcedColors.removeEventListener?.("change", finish);
      };
      const onVisibility = () => { if (document.hidden) finish(); };
      document.addEventListener("visibilitychange", onVisibility);
      window.addEventListener("resize", finish, { once: true });
      reducedMotion.addEventListener?.("change", finish, { once: true });
      forcedColors.addEventListener?.("change", finish, { once: true });

      // Do not hide the finished art indefinitely if a browser cannot decode
      // the duplicate layer. The completed composition is safer than a blank.
      art.classList.add("is-preparing");
      prepareTimer = window.setTimeout(finish, 1000);
      try {
        if (brushImage.decode) await brushImage.decode();
        else if (!brushImage.complete) await new Promise((resolve, reject) => {
          brushImage.addEventListener("load", resolve, { once: true });
          brushImage.addEventListener("error", reject, { once: true });
        });
      } catch {
        finish();
        return;
      }
      if (ended || !brushImage.naturalWidth) { finish(); return; }
      clearTimeout(prepareTimer);

      // Each desktop/mobile source defines its own nozzle and rear bumper
      // coordinates. Start at the car's tail and finish exactly at the nozzle.
      const style = getComputedStyle(art);
      const from = parseFloat(style.getPropertyValue("--sweep-start"));
      const to = parseFloat(style.getPropertyValue("--sweep-end"));
      if (!Number.isFinite(from) || !Number.isFinite(to) || from >= to) { finish(); return; }

      const apply = (front, lift, mist) => {
        art.style.setProperty("--pbk-sweep-front", front.toFixed(3) + "%");
        art.style.setProperty("--pbk-sweep-lift", lift.toFixed(3) + "%");
        art.style.setProperty("--pbk-mist-opacity", mist.toFixed(3));
      };
      apply(from, -2, 0);
      art.classList.replace("is-preparing", "is-painting");

      let start;
      const draw = time => {
        if (ended || reducedMotion.matches || forcedColors.matches || document.hidden) { finish(); return; }
        if (start === undefined) start = time;
        const progress = clamp((time - start) / duration);
        // Brief paint start, smoothly accelerate across the tail, then
        // settle with a fading spray rather than a hard wipe or jump.
        const travel = ease(clamp((progress - .07) / .78));
        const lift = -2.5 * (1 - travel) - 1.4 * Math.sin(travel * Math.PI * 2);
        const mist = .8 * ease(clamp(progress / .12)) *
          (1 - ease(clamp((progress - .82) / .18))) *
          (.90 + .10 * Math.sin(progress * Math.PI * 10));
        apply(from + (to - from) * travel, lift, mist);
        if (progress < 1) frame = requestAnimationFrame(draw);
        else finish();
      };
      frame = requestAnimationFrame(draw);
    };

    if (image.complete) paint();
    else image.addEventListener("load", paint, { once: true });
  }
})();
