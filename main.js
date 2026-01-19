import { initAudio } from './audio.js';
import { initGame } from './game.js';

// removed function loadSound() {}
// removed function playSound() {}
// removed function stopSound() {}
// removed function unlockAudio() {}
// removed const state = {}
// removed const scaryGifMap = {}
// removed const dom = {}
// removed function handleButtonClick() {}
// removed function handleScan() {}
// removed function handleRecord() {}
// removed function handleAlarm() {}
// removed function handleNightVision() {}
// removed function updateTime() {}
// removed function updateCreditsUI() {}
// removed function updatePowerUI() {}
// removed function startGame() {}
// removed const TERMINAL_LINES = []
// removed function playTerminalSequence() {}
// removed function flashScaryImage() {}
// removed function gameOver() {}
// removed function gameLoop() {}
// removed function triggerBlackout() {}
// removed function updateThreatUI() {}
// removed function updateAmbiance() {}
// removed function storeOriginalImages() {}
// removed function spawnThreat() {}
// removed function restoreCamera() {}
// removed function updateSystemStatus() {}
// removed function startAmbience() {}
// removed function newUnlockAudio() {}

function init() {
    initAudio();
    initGame();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}