export type MidtransSnapResult = Record<string, unknown>;

declare global {
  interface Window {
    snap?: {
      pay: (
        token: string,
        options?: {
          onSuccess?: (result: MidtransSnapResult) => void;
          onPending?: (result: MidtransSnapResult) => void;
          onError?: (result: MidtransSnapResult) => void;
          onClose?: () => void;
        }
      ) => void;
    };
  }
}

/**
 * Loads the Midtrans Snap JS SDK dynamically into the landing page.
 */
export const loadMidtransSnapScript = (): Promise<boolean> => {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && window.snap) {
      resolve(true);
      return;
    }

    const existingScript = document.getElementById('midtrans-snap-script');
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(true));
      existingScript.addEventListener('error', () => resolve(false));
      return;
    }

    const clientKey = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY || 'SB-Mid-client-your-client-key';
    const script = document.createElement('script');
    script.id = 'midtrans-snap-script';
    script.src = 'https://app.sandbox.midtrans.com/snap/snap.js';
    script.setAttribute('data-client-key', clientKey);
    script.async = true;

    script.onload = () => resolve(true);
    script.onerror = () => {
      console.warn('Failed to load Midtrans Snap script from sandbox CDN');
      resolve(false);
    };

    document.body.appendChild(script);
  });
};

export interface SnapCallbacks {
  onSuccess?: (result: MidtransSnapResult) => void;
  onPending?: (result: MidtransSnapResult) => void;
  onError?: (result: MidtransSnapResult) => void;
  onClose?: () => void;
}

/**
 * Opens the Midtrans Snap modal popup.
 */
export const openMidtransSnap = async (
  snapToken: string,
  callbacks: SnapCallbacks = {}
): Promise<boolean> => {
  await loadMidtransSnapScript();
  if (typeof window !== 'undefined' && window.snap && typeof window.snap.pay === 'function') {
    window.snap.pay(snapToken, callbacks);
    return true;
  }
  return false;
};
