# Paula Presentes Gráficos

Transforma imagens e textos em gráficos de ponto cruz (só pontos inteiros, linhas DMC).
Separado do sistema de estoque deste repositório.

- `web/`: o aplicativo. Abra `web/index.html` no navegador. Precisa de internet para as fontes do catálogo.
- `android/`: casca do APK. `compilar.sh` precisa do build-tools e da plataforma do Android SDK, e da chave de assinatura (não fica no repositório; sem a mesma chave o celular não aceita atualização por cima).
- `pc/`: versão Windows. `npm install && npm run build` gera `dist/PaulaPresentesGraficos.exe`.

Para trocar a logo: `web/icone.png`, `pc/icone.png` (512 px) e `android/res/mipmap-xxhdpi/icone.png` (192 px).
