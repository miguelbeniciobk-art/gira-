# Grava a narração do modo história em jogo/vozes/ (MP3) com a voz livre "cadu", do Piper (dados CC0). Precisa de: pip install piper-tts, ffmpeg e o arquivo da voz.
# uso: vozes.py <cadu.onnx> [pasta de saída] [tom] [começo do nome...]; só regrava o que mudou de texto.
import sys, os, json, re, subprocess, hashlib, tempfile, wave
from piper_tts import PiperVoice, SynthesisConfig
J = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); voz = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else J + '/vozes'; tom = float(sys.argv[3]) if len(sys.argv) > 3 else .84; so = tuple(sys.argv[4:])
T = json.loads(subprocess.run(['node', '-e', f"console.log(JSON.stringify(require('{J}/ferramentas/carrega.js').narracoes()))"], capture_output=True, text=True, check=True).stdout)
# como se lê cada nome inventado
LE = {'MK-VII': 'eme cá sete', 'Azhkar': 'Ázcar', 'Ghorruum': 'Gorrum', 'Vermithrax': 'Vermitrács', 'Morgath': 'Mórgat', 'Ymra': 'Ímra', 'Vashtra': 'Váxtra', 'Kaimera': 'Caimêra', 'Ilyra': 'Ilíra', 'Aeon': 'Éon', 'Zahir': 'Zaír', "Xil'Tha": 'Xíuta', 'Serafiel': 'Serafiél'}
F = f'rubberband=pitch={tom}:formant=shifted,highpass=f=55,equalizer=f=130:t=q:w=1:g=4,equalizer=f=3200:t=q:w=1.2:g=4,acompressor=threshold=-20dB:ratio=3:attack=8:release=160:makeup=2,aecho=0.9:0.7:55|110|190:0.16|0.1|0.06,loudnorm=I=-16:TP=-1.5:LRA=9,apad=pad_dur=0.35'
os.makedirs(out, exist_ok=True); I = out + '/indice.json'; feito = json.load(open(I)) if os.path.exists(I) else {}; P = PiperVoice.load(voz)
for k, t in T.items():
    h = hashlib.sha1(t.encode()).hexdigest()[:12]
    if (so and not k.startswith(so)) or (feito.get(k) == h and os.path.exists(f'{out}/{k}.mp3')): continue
    for a, b in LE.items(): t = t.replace(a, b)
    t = re.sub(r'[“”]', '', t); t = '. '.join(x.capitalize() if x.isupper() else x for x in t.split('. ')) # texto todo em maiúsculas seria soletrado
    with tempfile.NamedTemporaryFile(suffix='.wav') as w:
        with wave.open(w.name, 'wb') as o: P.synthesize_wav(t, o, syn_config=SynthesisConfig(length_scale=1.14))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w.name, '-af', F, '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', f'{out}/{k}.mp3'], check=True)
    feito[k] = h; json.dump(feito, open(I, 'w'), indent=0)
for k in [k for k in feito if k not in T]: # textos que saíram do jogo
    del feito[k]; os.path.exists(f'{out}/{k}.mp3') and os.remove(f'{out}/{k}.mp3'); json.dump(feito, open(I, 'w'), indent=0)
print(len(feito), 'gravações')
