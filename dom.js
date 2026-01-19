export const dom = {
    body: null,
    timeDisplay: null,
    creditsDisplay: null,
    buttons: null,
    cameraGrid: null,
    cameraFeeds: null,
    recordingStatus: null,
    systemStatusText: null,
    statusIndicator: null,
    threatBar: null,
    threatValue: null,
    powerBar: null,
    powerValue: null,
    startScreen: null,
    gameOverScreen: null,
    startBtn: null,
    restartBtn: null,
    finalScore: null,
    terminalOverlay: null,
    jumpscareOverlay: null,
    jumpscareImage: null
};

export function initDom() {
    dom.body = document.body;
    dom.timeDisplay = document.getElementById('time-display');
    dom.creditsDisplay = document.getElementById('credits-display');
    dom.buttons = document.querySelectorAll('.control-btn');
    dom.cameraGrid = document.getElementById('camera-grid');
    dom.cameraFeeds = document.querySelectorAll('.camera-feed');
    dom.recordingStatus = document.getElementById('recording-status');
    dom.systemStatusText = document.querySelector('.system-status span');
    dom.statusIndicator = document.querySelector('.status-indicator');
    dom.threatBar = document.getElementById('threat-bar');
    dom.threatValue = document.getElementById('threat-value');
    dom.powerBar = document.getElementById('power-bar');
    dom.powerValue = document.getElementById('power-value');
    dom.startScreen = document.getElementById('start-screen');
    dom.gameOverScreen = document.getElementById('game-over-screen');
    dom.startBtn = document.getElementById('start-btn');
    dom.restartBtn = document.getElementById('restart-btn');
    dom.finalScore = document.getElementById('final-score');
    dom.terminalOverlay = document.getElementById('terminal-overlay');
    dom.jumpscareOverlay = document.getElementById('jumpscare-overlay');
    dom.jumpscareImage = document.getElementById('jumpscare-image');
}