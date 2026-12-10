import api from '../services/api';
import { optimizeUnsplashUrl } from './avatar';

const seenImpressions = new Set();

export function trackAdImpressionOnce(adId) {
  if (!adId || seenImpressions.has(adId)) return;
  seenImpressions.add(adId);
  api.post(`/advertisements/${adId}/impression`).catch(() => {});
}

export function trackAdClick(adId) {
  if (!adId) return;
  api.post(`/advertisements/${adId}/click`).catch(() => {});
}

export function mapSponsorsAndAdsToSlides(sponsors = [], ads = [], fallbackSubtitle = 'Supporting pan-African research and university faculty.') {
  const adSlides = (ads || []).map((ad) => ({
    key: `ad-${ad.id}`,
    isAd: true,
    adId: ad.id,
    eyebrow: 'Sponsored Campaign',
    title: ad.headline || ad.business_name,
    subtitle: ad.description || `Featured by ${ad.business_name}`,
    imageUrl: optimizeUnsplashUrl(ad.banner_image_url),
    redirectUrl: ad.target_url || ''
  }));

  const sponsorSlides = (sponsors || []).map((sp, idx) => ({
    key: `sponsor-${sp.id || idx}`,
    isAd: false,
    adId: null,
    eyebrow: 'Official Partner',
    title: sp.sponsor_name,
    subtitle: fallbackSubtitle,
    imageUrl: optimizeUnsplashUrl(sp.banner_image_url),
    redirectUrl: sp.redirect_url || ''
  }));

  return [...adSlides, ...sponsorSlides];
}
