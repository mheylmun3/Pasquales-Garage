/* Continuous right-to-left showcase using the original gallery photos.
   The repeated groups enable a seamless wrap; cloned slides are hidden from AT. */
document.addEventListener("DOMContentLoaded", () => {
  const carousel = document.querySelector(".garage-carousel");
  if (!carousel) return;
  const viewport = carousel.querySelector(".carousel-viewport");
  const track = carousel.querySelector(".carousel-track");
  const originals = [...track.querySelectorAll(".car-slide")];
  const count = originals.length;
  if (count < 2) return;
  const controls = carousel.querySelector(".carousel-controls");
  const dots = carousel.querySelector(".carousel-dots");
  const status = carousel.querySelector(".carousel-status");
  const previous = document.getElementById("carouselPrev");
  const next = document.getElementById("carouselNext");
  const toggle = document.getElementById("carouselPlay");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let playing = !reduced.matches;
  let index = count, busy = false, timer = null, settle = null, startX = null;
  const logical = () => ((index % count) + count) % count;

  function clone(slide) {
    const copy = slide.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    copy.querySelectorAll("img").forEach(img => { img.alt = ""; });
    return copy;
  }

  originals.forEach((slide, i) => {
    slide.setAttribute("role", "group");
    slide.setAttribute("aria-roledescription", "slide");
    slide.setAttribute("aria-label", `${i+1} of ${count}`);
  });
  track.prepend(...originals.map(clone));
  track.append(...originals.map(clone));

  const dotButtons = originals.map((slide, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "carousel-dot";
    button.setAttribute("aria-label", "Show " + slide.querySelector("figcaption span").textContent + ", slide " + (i + 1));
    button.addEventListener("click", () => {
      if (busy) return;
      const diff = i - logical();
      if (diff !== 0) move(diff, true);
    });
    dots.append(button);
    return button;
  });

  function setPosition(animate) {
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const step = originals[0].getBoundingClientRect().width + gap;
    track.style.transition = animate && !reduced.matches ? "transform 560ms cubic-bezier(.22,.7,.25,1)" : "none";
    track.style.transform = `translate3d(${-index * step}px,0,0)`;
    dotButtons.forEach((b, i) => b.setAttribute("aria-current", i === logical() ? "true" : "false"));
  }

  function stopTimer() {
    if (timer !== null) window.clearTimeout(timer);
    timer = null;
  }

  function schedule() {
    stopTimer();
    if (playing && !document.hidden) timer = window.setTimeout(() => move(1, false), 4000);
  }

  function finish() {
    window.clearTimeout(settle);
    settle = null;
    index = count + logical();
    setPosition(false);
    busy = false;
    schedule();
  }

  function move(delta, manual) {
    if (busy) return;
    stopTimer();
    busy = true;
    index += delta;
    setPosition(true);
    if (manual) {
      const slide = originals[logical()];
      status.textContent = "Car " + (logical()+1) + " of " + count + ": " + slide.querySelector("figcaption span").textContent;
    }
    if (reduced.matches) finish();
    else settle = window.setTimeout(finish, 620);
  }

  function syncToggle() {
    toggle.textContent = playing ? "Pause" : "Play";
    toggle.setAttribute("aria-label", playing ? "Pause slideshow" : "Play slideshow");
  }

  previous.addEventListener("click", () => move(-1, true));
  next.addEventListener("click", () => move(1, true));
  toggle.addEventListener("click", () => { playing = !playing; syncToggle(); schedule(); });
  carousel.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault(); move(event.key === "ArrowLeft" ? -1 : 1, true);
    }
  });
  viewport.addEventListener("pointerdown", event => {
    if (event.pointerType === "touch" || event.pointerType === "pen") { startX = event.clientX; stopTimer(); }
  });
  viewport.addEventListener("pointerup", event => {
    if (startX !== null) { const distance = event.clientX - startX; startX = null; if (Math.abs(distance) > 35) move(distance > 0 ? -1 : 1, true); else schedule(); }
  });
  viewport.addEventListener("pointercancel", () => { startX = null; schedule(); });
  document.addEventListener("visibilitychange", schedule);
  reduced.addEventListener("change", event => { playing = !event.matches; syncToggle(); schedule(); });
  window.addEventListener("resize", () => { if (busy) finish(); else setPosition(false); });

  carousel.classList.add("is-ready");
  controls.hidden = false;
  dots.hidden = false;
  syncToggle();
  setPosition(false);
  schedule();
});
