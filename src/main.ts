import '@fontsource/bebas-neue/400.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import './styles/main.css';

import { $ } from './lib/dom';
import { initCounters, initReveal } from './lib/motion';
import { footerMarkup, heroMarkup, mainMarkup, navMarkup } from './sections/sections';
import { initHeroUi, initMeasured, initNav, initProcedure, initQuiz, initShareAndKiosk } from './sections/interactions';
import { initOrbitSim } from './sims/orbitSim';
import { initStatolithSim } from './sims/statolithSim';
import { initPrototype } from './sims/prototypeSim';
import { initExperimentSim } from './sims/experimentSim';

const app = $('#app');
app.innerHTML = `${navMarkup()}${heroMarkup()}<main id="main">${mainMarkup()}</main>${footerMarkup()}`;

initNav();
initReveal();
initCounters();
initProcedure();
initQuiz();
initShareAndKiosk();
initMeasured();

const safely = (name: string, fn: () => void): void => {
  try {
    fn();
  } catch (err) {
    console.error(`[${name}] failed to start`, err);
  }
};

safely('orbit', initOrbitSim);
safely('statolith', initStatolithSim);
safely('prototype', initPrototype);
safely('experiment', initExperimentSim);

// The 3D hero is the heaviest piece: load it in its own chunk so the page appears instantly.
const hero = $('.hero');
import('./sections/hero3d')
  .then(({ initHero }) => {
    const scene = initHero($<HTMLCanvasElement>('.hero-canvas', hero), hero);
    initHeroUi(scene);
    hero.classList.add('is-ready');
  })
  .catch((err) => {
    console.error('[hero] 3D scene failed', err);
    hero.classList.add('no-webgl', 'is-ready');
    initHeroUi(null);
  });

// Jump to a #section in the URL after content is rendered.
if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
