import { dom } from './dom.js';
import { state, TERMINAL_LINES } from './state.js';
import { playSound } from './audio.js';

export function updateTime() {
    if (!state.gameActive) return;
    
    // Calculate elapsed time
    const now = Date.now();
    state.elapsedTime = Math.floor((now - state.startTime) / 1000);
    
    // Format for display (MM:SS)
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
    
    // Color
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
    
    // Color changes based on level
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

export function flashScaryImage() {
    const scaryGifs = [
        '/THE NUN.gif',
        '/GIRL FROM GRUDGE (2).gif',
        '/TERRIFYER ART THE CLOWN (1).gif',
        '/PINHEAD.gif'
    ];
    dom.jumpscareImage.src = scaryGifs[Math.floor(Math.random() * scaryGifs.length)];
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
        
        // Jumpscare in the middle of the logs
        if (i === 25) {
            flashScaryImage();
            playSound('jumpscare');
        }

        // Variable speed
        await new Promise(r => setTimeout(r, Math.random() * 40 + 10));
    }
}