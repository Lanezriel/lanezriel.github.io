/**
 * Maps window scroll to a continuous stop index: 0 at the first section's top,
 * n-1 at the last one's, linear in between.
 */
export function trackScroll(ids: readonly string[], onProgress: (progress: number) => void): () => void {
  const tops = new Float64Array(ids.length);
  const last = ids.length - 1;

  const update = () => {
    const y = window.scrollY;
    if (y <= tops[0]) return onProgress(0);
    for (let i = 0; i < last; i++) {
      if (y < tops[i + 1]) return onProgress(i + (y - tops[i]) / Math.max(1, tops[i + 1] - tops[i]));
    }
    onProgress(last);
  };

  const measure = () => {
    for (let i = 0; i < ids.length; i++) {
      const el = document.getElementById(ids[i]);
      tops[i] = el ? el.getBoundingClientRect().top + window.scrollY : 0;
    }
    update();
  };

  const observer = new ResizeObserver(measure);
  observer.observe(document.body);
  window.addEventListener('scroll', update, { passive: true });
  measure();

  return () => {
    observer.disconnect();
    window.removeEventListener('scroll', update);
  };
}
