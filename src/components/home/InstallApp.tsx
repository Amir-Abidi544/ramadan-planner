import { useEffect, useId, useState } from 'react';
import { t, type Lang } from '../../i18n';
import { Download } from '../ui/icons';

/** Chrome/Edge/Android event, not yet in the DOM typings. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type Mode = 'other' | 'ios' | 'installed';

function detect(): Mode {
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return 'installed';
  return /iphone|ipad|ipod/i.test(navigator.userAgent) ? 'ios' : 'other';
}

/**
 * "Install the app" card at the end of the home page, in every language. The button is always
 * there: it opens the browser's own install dialog when one is offered (Android, Chrome, Edge),
 * and otherwise shows the steps (Share menu on iPhone, browser menu elsewhere). Hidden only
 * inside the installed app.
 * Server-rendered with the generic text, so the page does not jump when it loads.
 */
export default function InstallApp({ lang }: { lang: Lang }) {
  const d = t(lang).home.install;
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [mode, setMode] = useState<Mode>('other');
  const [showSteps, setShowSteps] = useState(false);
  const stepsId = useId();

  useEffect(() => {
    // Browser-only facts, read once after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from the browser
    setMode(detect());
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPromptEvent);
    };
    const onInstalled = () => {
      setPrompt(null);
      setMode('installed');
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (mode === 'installed') return null;

  async function install() {
    if (!prompt) {
      // No install prompt from this browser (iPhone, Firefox, or not offered yet): show the steps.
      setShowSteps((v) => !v);
      return;
    }
    await prompt.prompt();
    await prompt.userChoice;
    setPrompt(null);
  }

  const steps = mode === 'ios' ? d.ios : d.other;

  return (
    <section aria-labelledby="install-title" className="mx-auto max-w-6xl px-4">
      <div className="grid gap-4 rounded-xl bg-sand-soft p-5 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
        <img src="/icons/icon-192.png" alt="" width={48} height={48} className="rounded-xl" />
        <div className="min-w-0">
          <h2 id="install-title" className="font-sans text-base font-semibold">
            {d.title}
          </h2>
          <p className="mt-1 text-sm text-ink">{d.text}</p>
          {showSteps && !prompt && (
            <p id={stepsId} className="mt-2 text-sm text-ink" role="status">
              {steps}
            </p>
          )}
        </div>
        <button
          type="button"
          className="btn btn-primary max-sm:w-full"
          onClick={install}
          aria-expanded={prompt ? undefined : showSteps}
          aria-controls={prompt ? undefined : stepsId}
        >
          <Download />
          {d.button}
        </button>
      </div>
    </section>
  );
}
