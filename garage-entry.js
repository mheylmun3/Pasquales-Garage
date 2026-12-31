/* Garage entrance. Play automatically once per page visit, below the header.
   No controls, no changes to the gallery or later scroll reveals. */
(() => {
  const header = document.querySelector(".shop-header");
  const mask = document.querySelector(".garage-entry-mask");
  const door = mask?.querySelector(".garage-entry-door");
  if (!header || !mask || !door || typeof door.animate !== "function") return;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const forcedColors = matchMedia("(forced-colors: active)");
  if (motion.matches || forcedColors.matches || location.hash) return;

  const rails = mask.querySelectorAll(".garage-entry-rail,.garage-entry-lintel");
  let opening, railAnimations = [], observer, active = true, started = false, timeout;
  const fit = () => {
    const top = Math.max(0, header.getBoundingClientRect().bottom);
    mask.style.setProperty("--entry-top", top + "px");
    if (top >= innerHeight - 12) stop();
  };
  function stop() {
    if (!active) return;
    active = false;
    mask.hidden = true;
    opening?.cancel();
    railAnimations.forEach(animation => animation.cancel());
    observer?.disconnect();
    clearTimeout(timeout);
    window.removeEventListener("resize", fit);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("pagehide", stop);
    document.removeEventListener("keydown", onKey);
    document.removeEventListener("focusin", onFocus);
    document.removeEventListener("visibilitychange", onVisibility);
    motion.removeEventListener?.("change", onPreference);
    forcedColors.removeEventListener?.("change", onPreference);
    header.removeEventListener("click", onNavigation);
  }
  const onScroll = () => { if (scrollY > 4) stop(); };
  const onKey = event => { if (event.key === "Escape") stop(); };
  const onFocus = event => { if (!header.contains(event.target)) stop(); };
  const onNavigation = event => { if (event.target.closest("a,button")) stop(); };
  const onPreference = event => { if (event.matches) stop(); };
  const onVisibility = () => {
    if (document.hidden) { if (started) stop(); }
    else if (document.readyState !== "loading") begin();
  };

  function begin() {
    if (!active || started || document.hidden) return;
    if (scrollY > 4 || motion.matches || forcedColors.matches) { stop(); return; }
    started = true;
    fit();
    if (!active) return;
    // A hand-lift motion: accelerate from the floor, ease down into a
    // mid-travel regrip (46–54% raised), then accelerate again and settle
    // gently at the top. Consecutive curves have similar endpoint speeds,
    // so the door never jerks or comes to an artificial full stop.
    const duration = 2550;
    try {
      opening = door.animate([
        { transform: "translateY(0)", offset: 0 },
        { transform: "translateY(0)", offset: .10, easing: "cubic-bezier(.32,0,.64,.94)" },
        { transform: "translateY(-46%)", offset: .46, easing: "cubic-bezier(.333,.17,.667,.76)" },
        { transform: "translateY(-54%)", offset: .64, easing: "cubic-bezier(.30,.062,.62,.911)" },
        { transform: "translateY(-97%)", offset: .92, easing: "cubic-bezier(.28,.135,.64,1)" },
        { transform: "translateY(calc(-100% - 26px))", offset: 1 }
      ], { duration, fill: "both" });
      railAnimations = Array.from(rails, element => element.animate([
        { opacity: 1, offset: 0 },
        { opacity: 1, offset: .87 },
        { opacity: 0, offset: 1 }
      ], { duration, fill: "both" }));
      opening.onfinish = stop;
      timeout = setTimeout(stop, duration + 300);
    } catch { stop(); }
  }

  fit();
  if (!active) return;
  mask.hidden = false;
  window.addEventListener("resize", fit);
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("pagehide", stop, { once: true });
  document.addEventListener("keydown", onKey);
  document.addEventListener("focusin", onFocus);
  document.addEventListener("visibilitychange", onVisibility);
  motion.addEventListener?.("change", onPreference);
  forcedColors.addEventListener?.("change", onPreference);
  header.addEventListener("click", onNavigation);
  if ("ResizeObserver" in window) {
    observer = new ResizeObserver(() => { if (active) fit(); });
    observer.observe(header);
  }
  // The mask is already closed before the main page is parsed. Start when
  // the page is ready so the original carousel appears behind the door.
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", begin, { once: true });
  } else begin();
})();
