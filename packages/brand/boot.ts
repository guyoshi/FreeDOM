/**
 * Shared FreeDOM opening/loading screen.
 * Every HTML entry includes the same #freedom-boot overlay and this module;
 * the animated logo itself is public/brand/freedom-logo-animated.svg.
 * It stays long enough for the logo animation, waits for window load, then
 * fades out. A CSS fallback in brand.css hides it even if this module fails.
 */
const MIN_VISIBLE_MS = 1450;
const startedAt = performance.now();

function dismissBoot(): void {
  const boot = document.getElementById('freedom-boot');
  if (!boot) return;
  const wait = Math.max(0, MIN_VISIBLE_MS - (performance.now() - startedAt));
  window.setTimeout(() => {
    boot.classList.add('is-done');
    boot.setAttribute('aria-hidden', 'true');
    window.setTimeout(() => boot.remove(), 520);
  }, wait);
}

if (document.readyState === 'complete') dismissBoot();
else window.addEventListener('load', dismissBoot, { once: true });
