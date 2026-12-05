import { useState } from 'react';
import { propertyShareUrl } from '../content/properties';

/** Copy the live gallery URL. Returns false when the slug is unknown or the browser refuses the clipboard. */
export async function copyPropertyShareUrl(slug: string): Promise<boolean> {
  const url = propertyShareUrl(slug);
  if (!url) return false;
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    try {
      const area = document.createElement('textarea');
      area.value = url;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.left = '-9999px';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function CopyPropertyButton({
  slug,
  label,
  bot,
  className,
}: {
  slug: string;
  label: string;
  bot: string;
  className?: string;
}) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const text = state === 'copied' ? 'Copied' : state === 'failed' ? 'Could not copy' : label;
  return (
    <button
      type="button"
      data-bot={bot}
      className={className}
      onClick={() => {
        void copyPropertyShareUrl(slug).then((ok) => {
          setState(ok ? 'copied' : 'failed');
          window.setTimeout(() => setState('idle'), 1600);
        });
      }}
    >
      {text}
    </button>
  );
}
