/**
 * Extracts the 11-character YouTube video ID from watch, youtu.be, shorts,
 * mobile, or embed URLs. Returns null if the URL is invalid.
 */
export function extractYouTubeId(rawUrl: string): string | null {
  const input = rawUrl.trim();
  if (!input) return null;

  let url: URL;
  try {
    url = new URL(input.startsWith('http') ? input : `https://${input}`);
  } catch {
    return null;
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
  let candidate = '';

  if (host === 'youtu.be') {
    candidate = url.pathname.replace(/^\/+/, '').split('/')[0] || '';
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const pathParts = url.pathname.replace(/^\/+/, '').split('/');
    if (pathParts[0] === 'watch') {
      candidate = url.searchParams.get('v') || '';
    } else if (
      pathParts[0] === 'shorts' ||
      pathParts[0] === 'embed' ||
      pathParts[0] === 'live'
    ) {
      candidate = pathParts[1] || '';
    }
  } else {
    return null;
  }

  return /^[a-zA-Z0-9_-]{11}$/.test(candidate) ? candidate : null;
}

export function getYouTubeThumbnailUrl(youtubeId: string): string {
  return `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`;
}

export function getYouTubeEmbedUrl(youtubeId: string, autoplay = false): string {
  return autoplay
    ? `https://www.youtube.com/embed/${youtubeId}?rel=0&autoplay=1&playsinline=1`
    : `https://www.youtube.com/embed/${youtubeId}?rel=0`;
}

export function createVideoSlug(title: string, fallbackId: string): string {
  const ascii = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
  if (ascii.length >= 3) {
    return ascii;
  }
  return `ep-${fallbackId.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 11)}`;
}
