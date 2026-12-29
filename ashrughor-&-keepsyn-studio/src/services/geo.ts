import type { GeoInfo, Language } from '../types';
import { COUNTRIES } from '../constants/i18n';

const GEO_CACHE_KEY = 'ashrughor_geo_cache_v1';

export function detectDeviceType(): 'Mobile' | 'Tablet' | 'Desktop' | 'TV' {
  const ua = navigator.userAgent.toLowerCase();
  if (/smart-?tv|googletv|appletv|hbbtv|pov_tv|netcast|roku|firetv|aftb|aftt|crkey|web0s|tizen.*tv|bravia/.test(ua)) {
    return 'TV';
  }
  if (/ipad|tablet|(android(?!.*mobile))/.test(ua)) return 'Tablet';
  const navWithUAData = navigator as Navigator & {
    userAgentData?: { mobile?: boolean };
  };
  if (navWithUAData.userAgentData?.mobile === true) return 'Mobile';
  if (/mobi|iphone|ipod|android|blackberry|iemobile|opera mini/.test(ua)) return 'Mobile';
  return 'Desktop';
}

export function detectReferrerLabel(): string {
  const ref = (document.referrer || '').toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const utmSource = (params.get('utm_source') || params.get('source') || params.get('ref') || '').toLowerCase();
  const utmMedium = (params.get('utm_medium') || '').toLowerCase();
  const source = `${utmSource} ${utmMedium} ${ref}`;

  if (source.includes('tiktok')) return 'TikTok';
  if (source.includes('instagram') || source.includes('ig.')) return 'Instagram';
  if (source.includes('facebook') || source.includes('fb.') || source.includes('fbclid')) return 'Facebook';
  if (source.includes('whatsapp') || source.includes('wa.me')) return 'WhatsApp';
  if (source.includes('twitter') || source.includes('x.com') || source.includes('t.co')) return 'Twitter/X';
  if (source.includes('youtube') || source.includes('youtu.be')) return 'YouTube';
  if (source.includes('google')) return 'Google';
  return 'Direct/Other';
}

export function fallbackLanguageFromBrowser(): Language {
  const navLang = (navigator.language || '').toLowerCase();
  return navLang.startsWith('bn') ? 'bn' : 'en';
}

function resolveCountryName(code: string, fallbackName?: string): string {
  const found = COUNTRIES.find((c) => c.code === code.toUpperCase());
  if (found) return found.name;
  return fallbackName?.slice(0, 80) || 'Other Country';
}

export async function detectGeoLocation(): Promise<GeoInfo> {
  try {
    const cached = sessionStorage.getItem(GEO_CACHE_KEY);
    if (cached) {
      return JSON.parse(cached) as GeoInfo;
    }
  } catch {
    // Ignore storage errors
  }

  const fetchWithTimeout = async (url: string, ms = 1500): Promise<Response> => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), ms);
    try {
      return await fetch(url, { signal: controller.signal });
    } finally {
      window.clearTimeout(timer);
    }
  };

  let result: GeoInfo | null = null;

  try {
    const res = await fetchWithTimeout('https://ipwho.is/');
    if (res.ok) {
      const data = await res.json();
      if (data && data.success !== false && typeof data.country_code === 'string') {
        const code = data.country_code.toUpperCase();
        result = {
          countryCode: code,
          country: resolveCountryName(code, data.country),
          region: [data.city, data.region].filter(Boolean).join(', ').slice(0, 120),
        };
      }
    }
  } catch {
    // Fall through to secondary lookup
  }

  if (!result) {
    try {
      const res = await fetchWithTimeout('https://get.geojs.io/v1/ip/country.json');
      if (res.ok) {
        const data = await res.json();
        if (data && typeof data.country === 'string') {
          const code = data.country.toUpperCase();
          result = {
            countryCode: code,
            country: resolveCountryName(code, data.name),
            region: '',
          };
        }
      }
    } catch {
      // Fall through to browser locale fallback
    }
  }

  if (!result) {
    const isBn = fallbackLanguageFromBrowser() === 'bn';
    result = {
      countryCode: isBn ? 'BD' : 'US',
      country: isBn ? 'Bangladesh' : 'United States',
      region: '',
    };
  }

  try {
    sessionStorage.setItem(GEO_CACHE_KEY, JSON.stringify(result));
  } catch {
    // Ignore storage errors
  }

  return result;
}
