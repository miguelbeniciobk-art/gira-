import { useEffect, useState } from 'react';
import type { Settings, SoundCommand, TtsCommand } from '../../../server/src/types';
import { socket } from '../socket';
import { soundPlayer } from './soundPlayer';
import { ttsQueue } from './ttsQueue';

export type AudioStatus = 'locked' | 'waiting' | 'ready';

/**
 * Navegadores só liberam áudio depois de um clique ou tecla. A primeira interação com o painel libera
 * som e voz. A trava garante que só uma aba toque, mesmo com o painel aberto duas vezes.
 */
export function useAudioUnlock(): AudioStatus {
  const [status, setStatus] = useState<AudioStatus>('locked');
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let release = () => {};
    let requested = false;

    const unlock = async () => {
      if (requested) return void soundPlayer.context.resume();
      requested = true;
      await soundPlayer.context.resume();
      if (signal.aborted) return;
      setStatus('waiting');
      await navigator.locks.request('live-hub-audio', { signal }, () => {
        setStatus('ready');
        return new Promise<void>((resolve) => { release = resolve; });
      }).catch(() => {});
    };
    window.addEventListener('pointerdown', unlock, { signal });
    window.addEventListener('keydown', unlock, { signal });
    return () => { controller.abort(); release(); };
  }, []);
  return status;
}

export function usePanelAudio(settings: Settings | undefined, status: AudioStatus, sounds: string[] | undefined) {
  const active = status === 'ready';
  const output = settings?.audio.output;
  const volume = settings?.audio.volume ?? 1;
  const tts = settings?.tts;

  useEffect(() => soundPlayer.setVolume(volume), [volume]);
  useEffect(() => { if (tts) ttsQueue.configure(tts); }, [tts]);
  useEffect(() => soundPlayer.refresh(), [sounds]);

  useEffect(() => {
    if (!active) return;
    const onTts = (command: TtsCommand) => ttsQueue.enqueue(command);
    const onSound = ({ file, volume, fallbackText }: SoundCommand) => {
      if (output !== 'panel') return;
      soundPlayer.play(file, volume).catch((error) => {
        console.warn(error);
        if (fallbackText) ttsQueue.enqueue({ id: crypto.randomUUID(), text: fallbackText, priority: 'rule' });
      });
    };
    const onStop = () => soundPlayer.stopAll();
    socket.on('tts', onTts);
    socket.on('sound', onSound);
    socket.on('stopSounds', onStop);
    return () => { socket.off('tts', onTts); socket.off('sound', onSound); socket.off('stopSounds', onStop); };
  }, [active, output]);
}
