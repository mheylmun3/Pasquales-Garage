/* One finishing pass. The image is complete without JavaScript and with reduced motion. */
(() => {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (media.matches) return;
  for (const art of document.querySelectorAll(".airbrush-heading-art")) {
    const image = art.querySelector("img");
    if (!image) continue;
    const paint = () => {
      if (art.dataset.paintFinished || !image.naturalWidth || media.matches) return;
      art.dataset.paintFinished = "true";
      art.classList.add("is-painting");
      // Do not replay when resizing, changing filters, or returning via the back/forward cache.
      window.setTimeout(() => art.classList.remove("is-painting"), 1600);
    };
    if (image.complete) paint();
    else image.addEventListener("load", paint, { once: true });
  }
})();
