/**
 * Returns the current site origin for sharing links on public static hosting.
 * Always reflects the live domain serving the app (custom domain, Netlify,
 * Vercel, Cloudflare Pages, Firebase Hosting, etc.).
 */
export function getShareBaseUrl(): string {
  if (typeof window === 'undefined') return '';
  return window.location.origin;
}

export function buildShareUrl(path = ''): string {
  const base = getShareBaseUrl().replace(/\/+$/, '');
  const cleanPath = !path || path === '/' ? '' : path.startsWith('/') ? path : `/${path}`;
  return base ? `${base}${cleanPath}` : cleanPath || '/';
}

export async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.left = '-9999px';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}
