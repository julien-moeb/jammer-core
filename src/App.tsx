import { useEffect, useState } from 'react';
import { TabBar, type Tab } from './components/TabBar';
import { audio } from './audio/sounds';
import { primeVoice } from './audio/voice';
import { useSystemDark } from './state/hooks';
import { useStore } from './state/store';
import { History } from './screens/History';
import { Library } from './screens/Library';
import { NextDayCheck, Onboarding, RedFlags } from './screens/Overlays';
import { Program } from './screens/Program';
import { Session } from './screens/Session';
import { SessionEnd } from './screens/SessionEnd';
import { SettingsScreen } from './screens/Settings';
import { Today } from './screens/Today';
import type { SessionId, SessionRecord } from './types';

export default function App() {
  const { settings, progress, ready } = useStore();
  const [tab, setTab] = useState<Tab>('today');
  const [running, setRunning] = useState<{ sessionId: SessionId; weekIndex: number } | null>(null);
  const [ended, setEnded] = useState<SessionRecord | null>(null);
  const [redFlags, setRedFlags] = useState(false);
  const [checkDismissed, setCheckDismissed] = useState(false);
  const systemDark = useSystemDark();
  const dark = settings.theme === 'dark' || (settings.theme === 'system' && systemDark);

  // Thème : sombre par défaut, clair disponible, suivi du réglage système.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#07060D' : '#F2F2F7');
  }, [dark]);

  // Déverrouillage du son iOS au premier toucher, n'importe où.
  useEffect(() => {
    audio.configureSession();
    const unlock = () => {
      audio.unlock();
      primeVoice();
      window.removeEventListener('touchend', unlock);
      window.removeEventListener('click', unlock);
    };
    window.addEventListener('touchend', unlock, { passive: true });
    window.addEventListener('click', unlock);
    return () => {
      window.removeEventListener('touchend', unlock);
      window.removeEventListener('click', unlock);
    };
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const showNextDay =
    ready && !running && !ended && !checkDismissed && settings.onboarded &&
    !!progress.pending && progress.pending.date.slice(0, 10) < todayIso;

  if (!settings.onboarded) return <Onboarding onDone={() => setTab('today')} />;

  return (
    <>
      <main className="pb-tabbar mx-auto max-w-xl">
        {tab === 'today' && (
          <Today
            onStart={(sessionId, weekIndex) => {
              audio.unlock();
              primeVoice();
              setRunning({ sessionId, weekIndex });
            }}
            onOpenRedFlags={() => setRedFlags(true)}
            onGoSettings={() => setTab('settings')}
          />
        )}
        {tab === 'program' && <Program />}
        {tab === 'library' && <Library />}
        {tab === 'history' && <History />}
        {tab === 'settings' && <SettingsScreen onOpenRedFlags={() => setRedFlags(true)} />}
      </main>
      <TabBar tab={tab} onChange={setTab} />

      {running && (
        <Session
          sessionId={running.sessionId}
          weekIndex={running.weekIndex}
          onExit={() => setRunning(null)}
          onFinish={(r) => {
            setRunning(null);
            setEnded(r);
          }}
          onOpenRedFlags={() => setRedFlags(true)}
        />
      )}
      {ended && <SessionEnd record={ended} onDone={() => { setEnded(null); setTab('today'); }} onOpenRedFlags={() => setRedFlags(true)} />}
      {showNextDay && <NextDayCheck onClose={() => setCheckDismissed(true)} onOpenRedFlags={() => { setCheckDismissed(true); setRedFlags(true); }} />}
      <div className="relative z-[70]">
        <RedFlags open={redFlags} onClose={() => setRedFlags(false)} />
      </div>
    </>
  );
}
