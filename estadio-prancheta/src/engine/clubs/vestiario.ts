import { A, GRUPOS, type Estado, type Grupo, type Jogador, type ResultadoPartida } from '../core/tipos';
import { limitar, media } from '../core/util';
import { nivelCargo } from './comissao';

const pertence: Record<Grupo, (e: Estado, j: Jogador) => boolean> = {
  lideres: (_e, j) => j.atr[A.lideranca]! >= 70 || j.personalidade === 'lider', veteranos: (_e, j) => j.idade >= 30, estrangeiros: (e, j) => j.nac !== e.pais, jovens: (_e, j) => j.idade <= 21,
};
export const membros = (e: Estado, clube: number, g: Grupo): Jogador[] => (e.elencos[clube] ?? []).map((id) => e.jogadores[id]!).filter((j) => !j.base && pertence[g](e, j));

/** Moral após a partida: resultado, atuação e espaço no time. */
export function moralDaPartida(e: Estado, r: ResultadoPartida): void {
  const porId = new Map(r.atuacoes.map((a) => [a.id, a]));
  for (const clube of [r.casa, r.fora]) {
    const saldo = clube === r.casa ? r.gc - r.gf : r.gf - r.gc, base = saldo > 0 ? 2.2 : saldo < 0 ? -2 : 0.1, aux = nivelCargo(e.clubes[clube]!, 'auxiliar');
    for (const id of e.elencos[clube] ?? []) {
      const j = e.jogadores[id]!;
      if (j.base) continue;
      const a = porId.get(id);
      const jogou = !!a && a.min >= 20;
      j.recentes = [...j.recentes, jogou ? 1 : 0].slice(-5);
      let d = base * (a ? 1 : 0.5) + (a ? limitar((a.nota - 6.5) * 1.1, -2, 2.5) : 0);
      if (!jogou && !j.lesao && !j.suspensao && j.recentes.length >= 4) {
        const espera = media(j.recentes);
        // Quem tem nível de titular e não joga perde a paciência; reservas aceitam melhor.
        if (espera < 0.4 && j.ovr >= e.forca[clube]! - 1.5) d -= j.personalidade === 'ambicioso' || j.personalidade === 'temperamental' ? 3.4 : j.personalidade === 'tranquilo' ? 1.2 : 2.2;
      }
      if (d < 0) d *= 1.12 - aux * 0.014;
      j.moral = limitar(j.moral + d + (62 - j.moral) * 0.05, 1, 100);
    }
  }
}
export function atualizarGrupos(e: Estado): void {
  for (const k in e.clubes) {
    const c = e.clubes[k]!;
    for (const g of GRUPOS) {
      const l = membros(e, c.id, g);
      const alvo = l.length ? media(l.map((j) => j.moral)) : 62;
      c.grupos[g] = Math.round(limitar(c.grupos[g] + (alvo - c.grupos[g]) * 0.22, 0, 100) * 10) / 10;
      const efeito = c.grupos[g] < 35 ? -0.8 : c.grupos[g] > 75 ? 0.4 : 0;
      if (efeito) for (const j of l) j.moral = limitar(j.moral + efeito, 1, 100);
    }
    // Líderes insatisfeitos contaminam o grupo inteiro.
    if (c.grupos.lideres < 32) for (const id of e.elencos[c.id] ?? []) { const j = e.jogadores[id]!; j.moral = limitar(j.moral - 0.5, 1, 100); }
  }
}
