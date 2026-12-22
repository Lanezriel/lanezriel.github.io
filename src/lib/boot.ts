/**
 * Fades out and hides the boot loader of index.html (once the scene shows, or without it). Hidden, not
 * removed: its text is the page's LCP, and Lighthouse drops an LCP whose node leaves the layout.
 */
export function hideBoot(): void {
  const boot = document.getElementById('boot');
  if (!boot || boot.classList.contains('done')) return;
  boot.classList.add('done');
  boot.addEventListener('transitionend', () => (boot.hidden = true), { once: true });
  // No transition (reduced motion, hidden tab): hide anyway.
  setTimeout(() => (boot.hidden = true), 800);
}
