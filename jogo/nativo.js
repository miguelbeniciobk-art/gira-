// Ponte com o aplicativo Android. No navegador comum, Nativo não existe e App.tem é false.
const App = (() => {
  const N = globalThis.Nativo, ouvintes = new Set(); let dados = {}; try { dados = N ? JSON.parse(N.info()) : {}; } catch { }
  globalThis.deNativo = t => { let m; try { m = JSON.parse(t); } catch { return; } for (const f of [...ouvintes]) f(m); };
  // O sensor do aparelho chega como um evento deviceorientation comum, porque o WebView pode não oferecer o dele.
  globalThis.deGiro = (alpha, beta, gamma) => { const v = { alpha, beta, gamma, absolute: false }, E = globalThis.DeviceOrientationEvent; dispatchEvent(E ? new E('deviceorientation', v) : Object.assign(new Event('deviceorientation'), v)); };
  return {
    tem: !!N, bt: !!dados.bt, temGiro: !!dados.giro, ouve: f => { ouvintes.add(f); return () => ouvintes.delete(f); }, chama: (f, ...a) => N[f](...a),
    giro: liga => N && dados.giro ? (N.giro(!!liga), true) : false, // ligue antes de Carta3D.liga() e desligue ao fechar a carta
    vibra: p => { try { if (N?.vibra) N.vibra(p.join(',')); else navigator.vibrate?.(p); } catch { } }, // p: [vibra, pausa, vibra, ...] em milissegundos
    // canal do convidado do app, por socket nativo (Wi-Fi) ou Bluetooth
    canal: entra => o => {
      const solta = App.ouve(m => { if (m.t === 'aberto') o.aoAbrir(); if (m.t === 'msg') o.aoReceber(m.d); if (m.t === 'recusado') { solta(); o.aoRecusar(m.m); } if (m.t === 'fechado') { solta(); o.aoFechar(); } });
      entra(); return { manda: t => N.manda(t), fecha: () => { solta(); N.saiDaSala(); } };
    },
  };
})();
