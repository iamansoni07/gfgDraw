interface CachedImage {
  img: HTMLImageElement;
  status: 'loading' | 'ready' | 'error';
}

const cache = new Map<string, CachedImage>();
const listeners = new Set<() => void>();

// Injected by the app so the renderer (also shipped in the canvas SDK) doesn't
// depend on the API client.
let resolveUrl: (src: string) => string = (src) => src;

export function setAssetUrlResolver(resolver: (src: string) => string): void {
  resolveUrl = resolver;
}

/** Called whenever an image finishes loading (or fails), so the canvas can repaint. */
export function onImageLoaded(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getCachedImage(src: string): CachedImage {
  let entry = cache.get(src);
  if (!entry) {
    const img = new Image();
    // Images come from the API's origin. Without CORS the canvas would be
    // tainted and PNG export (toBlob) would throw.
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    const created: CachedImage = { img, status: 'loading' };
    entry = created;
    cache.set(src, created);
    img.onload = () => {
      created.status = 'ready';
      listeners.forEach((listener) => listener());
    };
    img.onerror = () => {
      created.status = 'error';
      listeners.forEach((listener) => listener());
    };
    img.src = resolveUrl(src);
  }
  return entry;
}

/** Resolves once every image has loaded or failed, or after `timeoutMs`. */
export function waitForImages(srcs: string[], timeoutMs = 3000): Promise<void> {
  const pending = srcs.map((src) => getCachedImage(src)).filter((entry) => entry.status === 'loading');
  if (pending.length === 0) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = window.setTimeout(done, timeoutMs);
    const off = onImageLoaded(() => {
      if (pending.every((entry) => entry.status !== 'loading')) done();
    });
    function done() {
      window.clearTimeout(timer);
      off();
      resolve();
    }
  });
}

export function readImageSize(file: Blob): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      reject(new Error('This file is not an image the browser can read'));
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

export function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
