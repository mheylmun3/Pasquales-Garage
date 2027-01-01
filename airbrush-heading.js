/* The showroom, car, and every flame pixel remain in their original positions.
   The brush lays down the remaining design with a moving, feathered paint matte. */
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
    img.src = "images/headings/option-b-layer-" + name + ".webp" + (name === "car" || name === "flame" ? "?v=2" : "");
    if (img.decode) img.decode().then(() => resolve(img), reject);
    else if (img.complete && img.naturalWidth) resolve(img);
  });
  const assets = Promise.all(["background", "car", "flame", "brush"].map(load));
  const width = 1040, height = 188, sourceTop = 86;
  // Physical nozzle position in the shared artwork coordinate system.
  const nozzleX = 819, nozzleY = 83;
  const fromX = 734, duration = 2500;

  // Render the complete original flame sprite at its native coordinates.
  // Only its opacity changes. A rounded, soft spray frontier leaves finished
  // strokes behind the brush, rather than stretching or moving the artwork.
  const paint = (ctx, mask, flameImage, tipX, settle) => {
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(flameImage, 0, sourceTop, width, height, 0, 0, width, height);
    if (settle >= 1) return;

    mask.clearRect(0, 0, width, height);
    for (let y = 0; y < height; y += 2) {
      const floor = ease(clamp((y - 139) / 22));
      const distance = Math.min(58, Math.abs(y + 1 - nozzleY));
      // Feather the advancing edge, letting the spray reach the tip at its
      // center and taper back on the outer strokes. The floor glow follows
      // more diffusely, without moving or replacing any showroom texture.
      const edge = tipX - 2 - (.23 * distance + .014 * distance * distance) * (1 - floor) + 8 * floor + 88 * settle;
      const feather = 28 + 16 * floor;
      const gradient = mask.createLinearGradient(edge - feather, 0, edge + 4, 0);
      gradient.addColorStop(0, "#fff");
      gradient.addColorStop(.42, "rgba(255,255,255,.94)");
      gradient.addColorStop(.75, "rgba(255,255,255,.44)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      mask.fillStyle = gradient;
      mask.fillRect(0, y, width, 2);
    }
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(mask.canvas, 0, 0);
    ctx.globalCompositeOperation = "source-over";
  };

  const startScene = async art => {
    if (art.dataset.paintStarted || document.hidden || motion.matches || colors.matches) return;
    art.dataset.paintStarted = "true";
    const flame = art.querySelector(".option-b-flame");
    if (!flame) return;
    const canvas = document.createElement("canvas");
    canvas.className = "option-b-flame-canvas";
    canvas.width = width;
    canvas.height = height;
    canvas.setAttribute("aria-hidden", "true");
    const ctx = canvas.getContext("2d");
    const matte = document.createElement("canvas");
    matte.width = width;
    matte.height = height;
    const mask = matte.getContext("2d");
    if (!ctx || !mask) return;

    let flameImage;
    let frame = 0, start, ended = false;
    const vars = ["--brush-x", "--mist-opacity", "--brush-front"];
    const set = (name, value, unit = "%") => art.style.setProperty(name, value.toFixed(3) + unit);
    const finish = () => {
      if (ended) return;
      ended = true;
      cancelAnimationFrame(frame);
      art.classList.remove("is-option-b-painting");
      canvas.remove();
      vars.forEach(name => art.style.removeProperty(name));
      document.removeEventListener("visibilitychange", onVisibility);
      motion.removeEventListener?.("change", finish);
      colors.removeEventListener?.("change", finish);
    };
    const onVisibility = () => { if (document.hidden) finish(); };
    const apply = progress => {
      // The nozzle sweeps from the already-painted rear quarter to the end
      // of the prepared flame design, then the remaining overspray settles.
      const travel = ease(clamp(progress / .88));
      const tipX = fromX + (nozzleX - fromX) * travel;
      const settle = ease(clamp((progress - .83) / .17));
      set("--brush-front", tipX / width * 100);
      set("--brush-x", (tipX - nozzleX) / width * 100);
      if (flameImage) paint(ctx, mask, flameImage, tipX, settle);
      const spray = (.28 + .44 * ease(clamp(progress / .10))) * (1 - ease(clamp((progress - .79) / .21)));
      set("--mist-opacity", spray, "");
    };

    // Establish the initial brush pose and painted car before loading the
    // remaining transparent artwork. The fallback is the completed design.
    flame.appendChild(canvas);
    apply(0);
    art.classList.add("is-option-b-painting");
    document.addEventListener("visibilitychange", onVisibility);
    motion.addEventListener?.("change", finish, { once: true });
    colors.addEventListener?.("change", finish, { once: true });
    try { [, , flameImage] = await assets; } catch { finish(); return; }
    if (ended || document.hidden || motion.matches || colors.matches) { finish(); return; }
    apply(0);
    const draw = time => {
      if (ended || motion.matches || colors.matches || document.hidden) { finish(); return; }
      if (start === undefined) start = time;
      const progress = clamp((time - start) / duration);
      apply(progress);
      if (progress < 1) frame = requestAnimationFrame(draw);
      else finish();
    };
    frame = requestAnimationFrame(draw);
  };
  document.querySelectorAll(".airbrush-heading-art").forEach(startScene);
})();
