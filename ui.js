import { state } from './state.js';
import { TERMINAL_LINES } from './constants.js';
import { playSound } from './audio.js';

export const dom = {
    body: document.body,
    timeDisplay: document.getElementById('time-display'),
    creditsDisplay: document.getElementById('credits-display'),
    buttons: document.querySelectorAll('.control-btn'),
    cameraGrid: document.getElementById('camera-grid'),
    cameraFeeds: document.querySelectorAll('.camera-feed'),
    recordingStatus: document.getElementById('recording-status'),
    systemStatusText: document.querySelector('.system-status span'),
    statusIndicator: document.querySelector('.status-indicator'),
    threatBar: document.getElementById('threat-bar'),
    threatValue: document.getElementById('threat-value'),
    powerBar: document.getElementById('power-bar'),
    powerValue: document.getElementById('power-value'),
    startScreen: document.getElementById('start-screen'),
    gameOverScreen: document.getElementById('game-over-screen'),
    startBtn: document.getElementById('start-btn'),
    restartBtn: document.getElementById('restart-btn'),
    finalScore: document.getElementById('final-score'),
    terminalOverlay: document.getElementById('terminal-overlay'),
    jumpscareOverlay: document.getElementById('jumpscare-overlay'),
    jumpscareImage: document.getElementById('jumpscare-image')
};

export function updateTime() {
    const minutes = Math.floor(state.elapsedTime / 60).toString().padStart(2, '0');
    const seconds = (state.elapsedTime % 60).toString().padStart(2, '0');
    dom.timeDisplay.textContent = `UPTIME: ${minutes}:${seconds}`;
}

export function updateCreditsUI() {
    dom.creditsDisplay.textContent = `CREDITS: ${state.credits}`;
}

export function updatePowerUI() {
    dom.powerBar.style.width = `${Math.max(0, state.power)}%`;
    dom.powerValue.textContent = `${Math.floor(Math.max(0, state.power))}%`;
    
    if (state.power > 50) {
        dom.powerBar.style.backgroundColor = '#00ff00';
    } else if (state.power > 20) {
        dom.powerBar.style.backgroundColor = '#ffff00';
    } else {
        dom.powerBar.style.backgroundColor = '#ff0000';
    }
}

export function updateThreatUI() {
    dom.threatBar.style.width = `${state.threatLevel}%`;
    dom.threatValue.textContent = `${Math.floor(state.threatLevel)}%`;
    
    if (state.threatLevel < 50) {
        dom.threatBar.style.backgroundColor = '#00ff00';
    } else if (state.threatLevel < 80) {
        dom.threatBar.style.backgroundColor = '#ffff00';
    } else {
        dom.threatBar.style.backgroundColor = '#ff0000';
    }
}

export function updateSystemStatus() {
    const broken = document.querySelectorAll('.signal-lost, .dark-anomaly, .manifestation').length;
    
    if (broken === 0) {
        dom.systemStatusText.textContent = "CORE LOGIC: OPTIMAL | SENSORS: ONLINE";
        dom.systemStatusText.style.color = "#e0e0e0";
        dom.statusIndicator.style.backgroundColor = "#00ff00";
    } else if (broken < 3) {
        dom.systemStatusText.textContent = `ALERT: ANOMALIES DETECTED (${broken})`;
        dom.systemStatusText.style.color = "#ffff00";
        dom.statusIndicator.style.backgroundColor = "#ffff00";
    } else {
        dom.systemStatusText.textContent = "CRITICAL: SYSTEM INTEGRITY FAILING";
        dom.systemStatusText.style.color = "#ff0000";
        dom.statusIndicator.style.backgroundColor = "#ff0000";
    }
}

export function flashScaryImage(src = null) {
    const scaryGifs = [
        '/THE NUN.gif',
        '/GIRL FROM GRUDGE (2).gif',
        '/TERRIFYER ART THE CLOWN (1).gif',
        '/PINHEAD.gif'
    ];
    dom.jumpscareImage.src = src || scaryGifs[Math.floor(Math.random() * scaryGifs.length)];
    dom.jumpscareOverlay.classList.add('active');
    
    setTimeout(() => {
        dom.jumpscareOverlay.classList.remove('active');
    }, 400);
}

export async function playTerminalSequence() {
    dom.terminalOverlay.classList.remove('hidden');
    dom.terminalOverlay.innerHTML = '';
    
    const generateHex = () => Array(8).fill(0).map(()=>Math.floor(Math.random()*16).toString(16)).join('').toUpperCase();
    const totalLines = 40;
    
    for(let i=0; i<totalLines; i++) {
        const line = document.createElement('div');
        line.className = 'terminal-line';
        
        if (i < TERMINAL_LINES.length && Math.random() > 0.5) {
             line.textContent = `> ${TERMINAL_LINES[i % TERMINAL_LINES.length]}`;
        } else {
             line.textContent = `0x${generateHex()}  0x${generateHex()}  ERROR  [${Math.random().toFixed(5)}]`;
        }
        
        dom.terminalOverlay.appendChild(line);
        dom.terminalOverlay.scrollTop = dom.terminalOverlay.scrollHeight;
        
        if (i === 25) {
            flashScaryImage();
            playSound('jumpscare');
        }

        await new Promise(r => setTimeout(r, Math.random() * 40 + 10));
    }
}

export function showGameOverScreen() {
    const min = Math.floor(state.elapsedTime / 60).toString().padStart(2, '0');
    const sec = (state.elapsedTime % 60).toString().padStart(2, '0');
    
    dom.gameOverScreen.classList.remove('hidden');
    dom.finalScore.textContent = `SURVIVAL TIME: ${min}:${sec}`;
}