import type { AIReviewResult, Language } from '../types';

export async function analyzeStoryWithAI(payload: {
  title: string;
  text: string;
  language: Language;
  country: string;
}): Promise<AIReviewResult> {
  const apiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)
    ?.trim()
    .replace(/\/+$/, '');

  if (!apiBase) {
    throw new Error(
      payload.language === 'bn'
        ? 'স্ট্যাটিক হোস্টিংয়ে AI রিভিউ চালাতে একটি ব্যাকএন্ড API URL (VITE_API_BASE_URL) সেট করুন।'
        : 'AI story review is disabled on static-only hosting. Set VITE_API_BASE_URL to enable it.'
    );
  }

  const response = await fetch(`${apiBase}/api/analyze-story`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Story analysis failed (${response.status}).`);
  }

  return data as AIReviewResult;
}
