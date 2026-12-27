/** Persistência em um arquivo JSON. Gravação atômica, para uma queda de energia não corromper o arquivo. */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { defaultSettings, settingsSchema, type Settings } from './schema.js';

const fileSchema = z.object({ settings: settingsSchema, goalCurrent: z.number() });

export class Store {
  settings: Settings = defaultSettings;
  goalCurrent = 0;
  readonly isFirstRun: boolean;
  private timer?: NodeJS.Timeout;

  constructor(private readonly file: string) {
    this.isFirstRun = !existsSync(file);
    if (this.isFirstRun) return;
    try {
      const raw = JSON.parse(readFileSync(file, 'utf8'));
      // Campos criados em versões novas recebem o valor padrão.
      const data = fileSchema.parse({ goalCurrent: 0, ...raw, settings: { ...defaultSettings, ...raw.settings } });
      this.settings = data.settings;
      this.goalCurrent = data.goalCurrent;
    } catch (error) {
      const backup = `${file}.invalido-${Date.now()}`;
      renameSync(file, backup);
      console.error(`[store] Configuração ilegível; usando os padrões. Original salvo em ${backup}`, error);
    }
  }

  /** Valida o resultado inteiro antes de aceitar; lança `ZodError` se algo estiver errado. */
  update(patch: Partial<Settings>): void {
    this.settings = settingsSchema.parse({ ...this.settings, ...patch });
    this.save();
  }

  setGoal(value: number): void {
    this.goalCurrent = Math.max(0, value);
    this.save();
  }

  /** Agrupa gravações: um controle deslizante gera dezenas de mudanças por segundo. */
  private save(): void {
    this.timer ??= setTimeout(() => this.flush(), 400);
  }

  flush(): void {
    if (!this.timer) return;
    clearTimeout(this.timer);
    this.timer = undefined;
    mkdirSync(path.dirname(this.file), { recursive: true });
    writeFileSync(`${this.file}.tmp`, JSON.stringify({ settings: this.settings, goalCurrent: this.goalCurrent }, null, 2));
    renameSync(`${this.file}.tmp`, this.file);
  }
}
