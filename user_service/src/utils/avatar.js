// Default neutral academic profile avatar used for new user accounts and unconfigured profiles
export const DEFAULT_AVATAR = '/default-avatar.svg';

export const getAvatarUrl = (url) => {
  if (!url || typeof url !== 'string' || url.trim() === '') {
    return DEFAULT_AVATAR;
  }
  return url;
};

/**
 * Normalize Unsplash image URLs to lightweight WebP dimensions for faster mobile loads.
 */
export const optimizeUnsplashUrl = (url, width = 720, quality = 70) => {
  if (!url || typeof url !== 'string' || !url.includes('images.unsplash.com')) {
    return url;
  }
  let next = url.includes('w=') ? url.replace(/w=\d+/g, `w=${width}`) : `${url}${url.includes('?') ? '&' : '?'}w=${width}`;
  next = next.includes('q=') ? next.replace(/q=\d+/g, `q=${quality}`) : `${next}&q=${quality}`;
  if (!next.includes('auto=')) next += '&auto=format';
  if (!next.includes('fit=')) next += '&fit=crop';
  if (!next.includes('fm=')) next += '&fm=webp';
  return next;
};

const readAsDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(blob);
  });

/**
 * Downscale and compress oversize avatar uploads client-side before sending to API.
 */
export async function compressAvatarFile(file, { maxSize = 512, quality = 0.82 } = {}) {
  if (!file || typeof window === 'undefined' || !file.type?.startsWith('image/') || file.type === 'image/svg+xml') {
    const dataUrl = file ? await readAsDataUrl(file).catch(() => '') : '';
    return { file, dataUrl };
  }

  try {
    const objectUrl = URL.createObjectURL(file);
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Image decode failed'));
      image.src = objectUrl;
    });
    URL.revokeObjectURL(objectUrl);

    const scale = Math.min(1, maxSize / Math.max(img.width || 1, img.height || 1));
    const targetW = Math.max(1, Math.round((img.width || maxSize) * scale));
    const targetH = Math.max(1, Math.round((img.height || maxSize) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      const dataUrl = await readAsDataUrl(file);
      return { file, dataUrl };
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const outputType = 'image/webp';
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, outputType, quality));
    if (!blob || blob.size >= file.size) {
      const dataUrl = await readAsDataUrl(file);
      return { file, dataUrl };
    }

    const baseName = (file.name || 'avatar').replace(/\.[^.]+$/, '');
    const compressedFile = new File([blob], `${baseName}.webp`, { type: blob.type });
    const dataUrl = await readAsDataUrl(blob);
    return { file: compressedFile, dataUrl };
  } catch (_) {
    const dataUrl = await readAsDataUrl(file).catch(() => '');
    return { file, dataUrl };
  }
}
