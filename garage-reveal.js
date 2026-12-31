/* Reveal Garage content once as it enters the viewport. The default page
   remains fully visible if JavaScript, IntersectionObserver, or motion is off. */
(() => {
  if (!('IntersectionObserver' in window)) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const items = [...document.querySelectorAll(
    '.garage-section > .section-heading, .garage-section > .section-intro, ' +
    '.garage-section .build-feature, .garage-section .regina-card, ' +
    '.garage-section .museum-card, .garage-section > .projects-note'
  )];
  const reveal = element => {
    element.classList.remove('garage-reveal-pending');
    observer.unobserve(element);
  };
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) reveal(entry.target);
  }, { rootMargin: '0px 0px -5% 0px', threshold: 0 });
  if (!motion.matches) {
    for (const item of items) {
      if (item.getBoundingClientRect().top < window.innerHeight * .95) continue;
      item.classList.add('garage-reveal-pending');
      observer.observe(item);
    }
  }
  document.addEventListener('focusin', e => {
    const target = e.target.closest('.garage-reveal-pending');
    if (target) reveal(target);
  });
  motion.addEventListener?.('change', e => {
    if (e.matches) items.forEach(reveal);
  });
})();
