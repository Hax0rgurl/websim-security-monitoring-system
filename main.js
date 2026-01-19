import { initDom, dom } from './dom.js';
import { loadSounds } from './audio.js';
import { startGame, handleButtonClick, storeOriginalImages, initNetwork } from './gameplay.js';

async function init() {
    // Initialize DOM references
    initDom();

    // Load sounds
    loadSounds();

    // Initialize Network
    await initNetwork();
    
    // UI Event Listeners
    if (dom.startBtn) dom.startBtn.addEventListener('click', startGame);
    if (dom.restartBtn) dom.restartBtn.addEventListener('click', startGame);

    // Set up button listeners
    dom.buttons.forEach(button => button.addEventListener('click', handleButtonClick));

    // Setup Game State
    storeOriginalImages();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}