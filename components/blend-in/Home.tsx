'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { MAX_NAME } from '@/lib/blend-in/engine';
import type { Lang } from '@/lib/blend-in/topics';
import Chameleon from './Chameleon';
import { createRoom, savedName, useBrowserValue } from './client';
import { errorText, STRINGS, type Strings } from './strings';
import { Button, DISPLAY, ErrorNote, Field, Heading, Panel } from './ui';

export function HowTo({ t }: { t: Strings }) {
  return (
    <Panel className="bg-[#B8B6EA]">
      <Heading>{t.howTitle}</Heading>
      <ol className="mt-3 list-decimal space-y-2 pl-6 text-lg leading-snug marker:font-bold">
        {t.how.map((step) => <li key={step}>{step}</li>)}
      </ol>
      <p className="mt-3 border-t-2 border-[#1B1B1B] pt-3 text-base leading-snug">{t.scoring}</p>
    </Panel>
  );
}

export default function Home() {
  const router = useRouter();
  const browserLang = useBrowserValue<Lang>(() => (navigator.language.startsWith('es') ? 'es' : 'en'), 'en');
  const [picked, setPicked] = useState<Lang | null>(null);
  const lang = picked ?? browserLang;
  const t = STRINGS[lang];
  const saved = useBrowserValue(savedName, '');
  const [typed, setTyped] = useState<string | null>(null);
  const name = typed ?? saved;
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function host(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      router.push(`/blend-in/${await createRoom(name.trim(), lang)}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div lang={lang} className="space-y-7">
      <div className="flex justify-end gap-2">
        {(['en', 'es'] as const).map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={lang === l}
            onClick={() => setPicked(l)}
            className={`min-h-11 rounded-md border-2 border-[#1B1B1B] px-3 text-base ${lang === l ? 'bg-[#1B1B1B] text-[#F4EDE1]' : 'bg-[#FFFAF2]'}`}
          >
            {l === 'en' ? 'English' : 'Español'}
          </button>
        ))}
      </div>

      <header className="text-center">
        <Chameleon className="mx-auto w-full max-w-[300px]" />
        <h1 style={DISPLAY} className="text-7xl font-bold leading-none tracking-tight">Blend In</h1>
        <p className="mx-auto mt-3 max-w-sm text-balance text-xl leading-snug">{t.tagline}</p>
        <p className="mt-2 text-base">{t.meta}</p>
      </header>

      <Panel className="bg-[#F0C49B]">
        <form onSubmit={host} className="space-y-4">
          <Field label={t.yourName} value={name} maxLength={MAX_NAME} onChange={(e) => setTyped(e.target.value)} />
          <Button type="submit" tone="main" className="w-full" disabled={busy || !name.trim()}>
            {busy ? t.creating : t.create}
          </Button>
          <ErrorNote>{error && errorText(t, error)}</ErrorNote>
        </form>
      </Panel>

      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === 5) router.push(`/blend-in/${code}`);
        }}
      >
        <Heading>{t.haveCode}</Heading>
        <div className="flex items-end gap-3">
          <div className="min-w-0 flex-1">
            <Field
              label={t.code}
              value={code}
              maxLength={5}
              autoCapitalize="characters"
              spellCheck={false}
              className="font-[family-name:var(--font-jetbrains-mono)] uppercase tracking-[0.2em]"
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
            />
          </div>
          <Button type="submit" disabled={code.length !== 5}>{t.enter}</Button>
        </div>
      </form>

      <HowTo t={t} />
    </div>
  );
}
