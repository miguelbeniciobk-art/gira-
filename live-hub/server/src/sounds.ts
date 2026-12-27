/** Biblioteca de sons: arquivos soltos em `server/sounds/`, servidos em `/sounds`. */
import { mkdirSync, watch, writeFileSync } from 'node:fs';
import { readdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import express, { Router } from 'express';
import { soundFile } from './schema.js';

export async function listSounds(dir: string): Promise<string[]> {
  const files = await readdir(dir);
  return files.filter((f) => soundFile.safeParse(f).success).sort((a, b) => a.localeCompare(b));
}

export function soundRoutes(dir: string): Router {
  const router = Router();
  router.get('/api/sounds', async (_req, res) => { res.json(await listSounds(dir)); });

  router.put('/api/sounds/:name', express.raw({ type: () => true, limit: '20mb' }), async (req, res) => {
    const name = soundFile.safeParse(String(req.params.name).replace(/[<>:"|?*\x00-\x1f]/g, '_'));
    if (!name.success) return void res.status(400).json({ error: 'Use um arquivo .mp3, .wav ou .ogg.' });
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) return void res.status(400).json({ error: 'Arquivo vazio.' });
    await writeFile(path.join(dir, name.data), req.body);
    res.status(201).json({ name: name.data });
  });

  router.delete('/api/sounds/:name', async (req, res) => {
    const name = soundFile.safeParse(req.params.name);
    if (!name.success) return void res.status(400).json({ error: 'Nome inválido.' });
    await unlink(path.join(dir, name.data)).catch((e: NodeJS.ErrnoException) => { if (e.code !== 'ENOENT') throw e; });
    res.status(204).end();
  });

  router.use('/sounds', express.static(dir, { fallthrough: false, cacheControl: false }));
  return router;
}

/** Percebe também arquivos copiados direto para a pasta. */
export function watchSounds(dir: string, onChange: (files: string[]) => void): void {
  let timer: NodeJS.Timeout | undefined;
  watch(dir, () => {
    clearTimeout(timer);
    timer = setTimeout(() => void listSounds(dir).then(onChange), 200);
  });
}

/** Sons sintetizados na primeira execução, para o soundboard já funcionar sem baixar nada. */
export function createStarterSounds(dir: string): void {
  mkdirSync(dir, { recursive: true });
  const { sin, exp, PI, sign } = Math;
  const tone = (f: number, t: number) => sin(2 * PI * f * t);
  const starters: Record<string, [seconds: number, wave: (t: number) => number]> = {
    'sino.wav': [1.2, (t) => exp(-4 * t) * (tone(880, t) + 0.5 * tone(2210, t)) / 1.5],
    'moeda.wav': [0.5, (t) => exp(-5 * t) * sign(tone(t < 0.08 ? 988 : 1319, t)) * 0.5],
    'fanfarra.wav': [1.3, (t) => {
      const f = [523, 659, 784, 1047][Math.min(3, Math.floor(t / 0.15))]!;
      return exp(-1.8 * Math.max(0, t - 0.45)) * (tone(f, t) + 0.4 * tone(2 * f, t) + 0.2 * tone(3 * f, t)) / 1.6;
    }],
    'erro.wav': [0.6, (t) => (t < 0.6 ? sign(tone(t < 0.25 ? 196 : 147, t)) * 0.4 * exp(-2 * t) : 0)],
    'laser.wav': [0.35, (t) => sin(2 * PI * (1800 * t - 2300 * t * t)) * exp(-5 * t)],
    'suspense.wav': [2, (t) => (tone(110, t) + tone(116.5, t) + 0.5 * tone(55, t)) / 2.5 * sin(PI * t / 2)],
  };
  for (const [name, [seconds, wave]] of Object.entries(starters)) {
    try {
      writeFileSync(path.join(dir, name), wav(seconds, wave), { flag: 'wx' });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
  }
}

function wav(seconds: number, wave: (t: number) => number, rate = 22_050): Buffer {
  const samples = Math.floor(seconds * rate);
  const buffer = Buffer.alloc(44 + samples * 2);
  buffer.write('RIFF', 0); buffer.writeUInt32LE(36 + samples * 2, 4); buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20); buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24); buffer.writeUInt32LE(rate * 2, 28); buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34); buffer.write('data', 36); buffer.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) {
    // Entrada e saída suaves evitam estalos.
    const edge = Math.min(1, i / 100, (samples - i) / 400);
    buffer.writeInt16LE(Math.round(Math.max(-1, Math.min(1, wave(i / rate) * edge)) * 28_000), 44 + i * 2);
  }
  return buffer;
}
