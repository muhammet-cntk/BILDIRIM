'use client';

import { useEffect } from 'react';
import { RotateCcw } from 'lucide-react';

interface DemoStorefrontWidgetLoaderProps {
  storeId: string;
}

export function DemoStorefrontWidgetLoader({ storeId }: DemoStorefrontWidgetLoaderProps) {
  useEffect(() => {
    const existingScript = document.querySelector(
      `script[data-store-id="${storeId}"][src*="social-proof.js"]`,
    );
    if (existingScript) {
      existingScript.remove();
    }

    const script = document.createElement('script');
    script.async = true;
    script.src = `/embed/social-proof.js?v=${Date.now()}`;
    script.setAttribute('data-store-id', storeId);
    document.body.appendChild(script);

    return () => {
      script.remove();
      document
        .querySelectorAll(`aside[data-sp-widget="${storeId}"]`)
        .forEach((node) => node.remove());
    };
  }, [storeId]);

  function handleResetSession() {
    try {
      sessionStorage.removeItem(`sp_dismissed_${storeId}`);
      sessionStorage.removeItem(`sp_shown_${storeId}`);
      sessionStorage.removeItem(`sp_session_${storeId}`);
    } catch {
      // Ignore storage errors
    }
    window.location.reload();
  }

  return (
    <button
      type="button"
      onClick={handleResetSession}
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
    >
      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Demo Oturumunu Sıfırla</span>
    </button>
  );
}
