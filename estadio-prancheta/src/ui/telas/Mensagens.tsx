import { useEffect } from 'react';
import { enviar, useJogo } from '../loja';
import { dataDe, Painel, Vazio } from '../comum';

export function Mensagens() {
  const s = useJogo();
  useEffect(() => () => { enviar({ t: 'lerMensagens' }); }, []);
  return <Painel>{!s.mensagens.length && <Vazio>Nenhuma mensagem ainda.</Vazio>}
    <ul>{s.mensagens.map((m) => <li key={m.id} className="border-t border-linha py-3 first:border-0"><p className="flex flex-wrap justify-between gap-x-3"><b>{!m.lida && <span className="mr-2 rounded bg-cartao px-1.5 text-sm">Nova</span>}{m.titulo}</b><span className="text-sm text-fosco">{dataDe(m.quando)}</span></p><p className="mt-1 max-w-[70ch] text-[15px]">{m.corpo}</p></li>)}</ul>
  </Painel>;
}
