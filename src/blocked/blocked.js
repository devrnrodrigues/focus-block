import '../popup/popup.css';
import { createIcons, ShieldCheck } from 'lucide';
import {
  THEME_STORAGE_KEY,
  applyThemeToDocument,
  loadTheme,
} from '../shared/theme.js';

createIcons({
  icons: {
    ShieldCheck,
  },
});

const MOTIVATIONAL_PHRASES = [
  'MANTENHA O FOCO ESTÚPIDO!',
  'NÃO CAIA EM TENTAÇÕES!',
  'SE MANTENHA FIRME!',
  'DISCIPLINA GERA RESULTADOS!',
  'NINGUÉM VAI FAZER POR VOCÊ!',
  'UMA COISA DE CADA VEZ!',
  'PROTEJA O SEU TEMPO!',
  'VOLTE AO QUE IMPORTA!',
  'VOCÊ ESTÁ NO CONTROLE!',
  'FOCO AGORA, RECOMPENSA DEPOIS!',
  'NÃO TROQUE O QUE VOCÊ QUER PELO AGORA!',
  'CADA MINUTO CONTA!',
  'RESISTIR É FICAR MAIS FORTE!',
  'MENOS DISTRAÇÃO, MAIS EVOLUÇÃO!',
  'SEU FUTURO AGRADECE!',
  'CONTINUE AVANÇANDO!',
  'A DISTRAÇÃO ESPERA, SEUS OBJETIVOS NÃO!',
  'CONSISTÊNCIA VENCE A VONTADE!',
  'VOCÊ PROMETEU A SI MESMO!',
  'PARE E VOLTE PARA A MISSÃO!',
  'NÃO QUEBRE A SUA SEQUÊNCIA!',
  'DOMINE O SEU TEMPO!',
  'SÓ MAIS UM POUCO DE FOCO!',
  'ESCOLHA O QUE TE FAZ CRESCER!',
  'VONTADE PASSA, ORGULHO FICA!',
];

const params = new URLSearchParams(window.location.search);
const site = params.get('site') || 'este site';
const blockedSiteEl = document.getElementById('blocked-site');
const phraseEl = document.getElementById('motivation-phrase');

if (blockedSiteEl) {
  blockedSiteEl.textContent = site;
}

if (phraseEl) {
  const randomIndex = Math.floor(Math.random() * MOTIVATIONAL_PHRASES.length);
  phraseEl.textContent = MOTIVATIONAL_PHRASES[randomIndex];
}

loadTheme().then(applyThemeToDocument);

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local' || !(THEME_STORAGE_KEY in changes)) return;
  applyThemeToDocument(changes[THEME_STORAGE_KEY].newValue);
});
