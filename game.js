import { state } from './state.js';
import { dom, updateTime, updateCreditsUI, updatePowerUI, updateThreatUI, updateSystemStatus, flashScaryImage, playTerminalSequence, showGameOverScreen } from './ui.js';
import { playSound, stopSound, unlockAudio, startAmbience, updateAmbienceVolume } from './audio.js';
import { SCARY_GIF_MAP } from './constants.js';

export function initGame() {
    storeOriginalImages();
    dom.buttons.forEach(button => button.addEventListener('click', handleButtonClick));
    
    if (dom.startBtn) dom.startBtn.addEventListener('click', startGame);
    if (dom.restartBtn) dom.restartBtn.addEventListener('click', startGame);
}

function handleButtonClick(e) {
    const button = e.currentTarget;
    const action = button.dataset.action;
    if (button.disabled) return;

    switch (action) {
        case 'scan': handleScan(button); break;
        case 'record': handleRecord(button); break;
        case 'alarm': handleAlarm(button); break;
        case 'night-vision': handleNightVision(button); break;
    }
}

function storeOriginalImages() {
    dom.cameraFeeds.forEach(feed => {
        const img = feed.querySelector('.camera-image');
        state.originalImages.set(feed.id, img.src);
        
        feed.addEventListener('click', () => {
            if (feed.classList.contains('signal-lost')) {
                restoreCamera(feed);
                playSound('scan');
                updateSystemStatus();
                state.credits += 1;
                updateCreditsUI();
            }
            if (feed.classList.contains('dark-anomaly')) {
                if (state.isNightVisionOn) {
                    restoreCamera(feed);
                    playSound('scan');
                    updateSystemStatus();
                } else {
                    playSound('scan');
                    feed.style.transform = "translateX(5px)";
                    setTimeout(()=>feed.style.transform = "", 100);
                }
            }
            if (feed.classList.contains('manifestation')) {
                 playSound('scan');
            }
        });
    });
}

export function startGame() {
    state.gameActive = true;
    state.threatLevel = 0;
    state.difficulty = 1;
    state.credits = 5; 
    state.power = 100;
    state.isBlackout = false;
    state.startTime = Date.now();
    
    updateCreditsUI();
    updatePowerUI();

    dom.cameraFeeds.forEach(feed => restoreCamera(feed));
    
    dom.startScreen.classList.add('hidden');
    dom.gameOverScreen.classList.add('hidden');
    dom.terminalOverlay.classList.add('hidden');
    dom.jumpscareOverlay.classList.remove('active');
    dom.body.classList.remove('glitch', 'alarm-active', 'shake-screen', 'night-vision');
    
    state.isNightVisionOn = false;
    state.isAlarmOn = false;
    dom.buttons.forEach(btn => btn.classList.remove('active'));
    
    updateThreatUI();
    updateSystemStatus();
    
    unlockAudio().then(() => {
        startAmbience();
        playSound('scan');
    });
    
    if (state.loopId) clearInterval(state.loopId);
    state.loopId = setInterval(gameLoop, 500);
}

function gameLoop() {
    if (!state.gameActive) return;
    updateTime();
    
    if (!state.isBlackout) {
        state.power = Math.min(100, state.power + 0.5);
        if (state.isNightVisionOn) state.power -= 1.5;
        if (state.isAlarmOn) state.power -= 2.0;
        
        if (state.power <= 0) triggerBlackout();
        updatePowerUI();
    }
    
    if (Date.now() % 1000 < 500) {
        state.difficulty = 1 + Math.floor(state.elapsedTime / 30) * 0.2;
        
        const spawnChance = 0.15 * state.difficulty;
        if (Math.random() < spawnChance && !state.isBlackout) {
            spawnThreat();
        }

        const broken = document.querySelectorAll('.signal-lost').length;
        const dark = document.querySelectorAll('.dark-anomaly').length;
        const manifestations = document.querySelectorAll('.manifestation').length;
        
        let threatIncrease = (broken * 1) + (dark * 1.5);
        
        if (manifestations > 0) {
            if (state.isAlarmOn) {
                threatIncrease -= (manifestations * 2);
            } else {
                threatIncrease += (manifestations * 5);
            }
        }
        
        if (broken === 0 && dark === 0 && manifestations === 0) {
            threatIncrease -= 2;
        }
        
        state.threatLevel = Math.max(0, Math.min(100, state.threatLevel + threatIncrease));
        updateThreatUI();
        updateAmbienceVolume(state.threatLevel);
        
        if (state.threatLevel >= 100) {
            gameOver();
        }
    }
    
    if (state.isAlarmOn) {
        document.querySelectorAll('.manifestation').forEach(feed => {
            if (Math.random() < 0.2) { 
                restoreCamera(feed);
                playSound('scan');
                updateSystemStatus();
            }
        });
    }
}

async function handleScan(button) {
    if (state.isBlackout) return;
    const POWER_COST = 25;
    if (state.power < POWER_COST) {
        button.classList.add('disabled');
        setTimeout(() => button.classList.remove('disabled'), 200);
        return;
    }

    state.power -= POWER_COST;
    updatePowerUI();

    state.isScanning = true;
    button.classList.add('disabled');
    button.disabled = true;

    let fixedCount = 0;
    for (const feed of dom.cameraFeeds) {
        feed.classList.add('scanning');
        playSound('scan');
        
        if (feed.classList.contains('signal-lost') || feed.classList.contains('dark-anomaly')) {
            restoreCamera(feed);
            fixedCount++;
        }
        await new Promise(resolve => setTimeout(resolve, 150));
        feed.classList.remove('scanning');
    }

    if (fixedCount > 0) updateSystemStatus();
    state.isScanning = false;
    button.classList.remove('disabled');
    button.disabled = false;
}

function handleRecord(button) {
    if (state.isBlackout) return;
    state.isRecording = !state.isRecording;
    button.classList.toggle('active', state.isRecording);
    dom.recordingStatus.style.display = state.isRecording ? 'flex' : 'none';
}

function handleAlarm(button) {
    if (state.isBlackout) return;
    state.isAlarmOn = !state.isAlarmOn;
    button.classList.toggle('active', state.isAlarmOn);
    dom.body.classList.toggle('alarm-active', state.isAlarmOn);
    if (state.isAlarmOn) playSound('alarm', true);
    else stopSound('alarm');
}

function handleNightVision(button) {
    if (state.isBlackout) return;
    state.isNightVisionOn = !state.isNightVisionOn;
    button.classList.toggle('active', state.isNightVisionOn);
    dom.body.classList.toggle('night-vision', state.isNightVisionOn);
    playSound('night-vision');
}

function triggerBlackout() {
    state.isBlackout = true;
    state.power = 0;
    state.isNightVisionOn = false;
    state.isAlarmOn = false;
    
    dom.body.classList.remove('night-vision', 'alarm-active');
    dom.buttons.forEach(b => b.classList.remove('active'));
    dom.body.style.filter = "brightness(0.2)";
    playSound('static-loop'); 
    
    setTimeout(() => {
        state.isBlackout = false;
        state.power = 40;
        dom.body.style.filter = "";
        playSound('scan');
    }, 5000);
}

function spawnThreat() {
    if (state.isScanning) return; 

    const healthyFeeds = Array.from(dom.cameraFeeds).filter(feed => 
        !feed.classList.contains('signal-lost') && 
        !feed.classList.contains('dark-anomaly') &&
        !feed.classList.contains('manifestation')
    );
    
    if (healthyFeeds.length === 0) return;

    const target = healthyFeeds[Math.floor(Math.random() * healthyFeeds.length)];
    const img = target.querySelector('.camera-image');
    const rand = Math.random();
    
    if (rand < 0.5) {
        img.src = './tv-static.png';
        target.classList.add('signal-lost');
        playSound('scan'); 
    } else if (rand < 0.8) {
        target.classList.add('dark-anomaly');
        playSound('scan');
    } else {
        img.src = './tv-static.png';
        target.classList.add('signal-lost-brief');
        setTimeout(() => {
            if (target.classList.contains('signal-lost-brief')) {
                target.classList.remove('signal-lost-brief');
                target.classList.add('manifestation');
                if (SCARY_GIF_MAP[target.id]) {
                    img.src = SCARY_GIF_MAP[target.id];
                }
                img.style.filter = "";
                playSound('scan'); 
            }
        }, 300);
    }
    updateSystemStatus();
}

function restoreCamera(feed) {
    const img = feed.querySelector('.camera-image');
    if (state.originalImages.has(feed.id)) {
        img.src = state.originalImages.get(feed.id);
        img.style.filter = ""; 
        feed.classList.remove('signal-lost', 'dark-anomaly', 'manifestation', 'signal-lost-brief');
        feed.style.borderColor = '';
        feed.style.boxShadow = '';
    }
}

async function gameOver() {
    state.gameActive = false;
    clearInterval(state.loopId);
    
    dom.body.classList.add('alarm-active', 'shake-screen');
    playSound('alarm', true);

    const feeds = Array.from(dom.cameraFeeds);
    feeds.sort(() => Math.random() - 0.5);

    flashScaryImage('/TERRIFYER ART THE CLOWN (1).gif');
    playSound('jumpscare');
    await new Promise(r => setTimeout(r, 200));

    for (const feed of feeds) {
        const img = feed.querySelector('.camera-image');
        if (Math.random() > 0.5) img.src = '/PINHEAD.gif';
        else img.src = './tv-static.png';
        feed.classList.add('signal-lost');
        feed.style.borderColor = 'red';
        playSound('scan'); 
        await new Promise(r => setTimeout(r, 100)); 
    }

    await new Promise(r => setTimeout(r, 500));
    dom.terminalOverlay.classList.remove('hidden');
    dom.terminalOverlay.innerHTML = "<div style='color:red; font-size: 2em; text-align: center; margin-top: 20%'>SYSTEM BREACHED</div>";
    
    await new Promise(r => setTimeout(r, 1000));
    dom.terminalOverlay.classList.add('hidden');
    flashScaryImage('/PINHEAD.gif');
    playSound('jumpscare'); 
    
    await new Promise(r => setTimeout(r, 1500));
    showGameOverScreen();
    stopSound('alarm');
    stopSound('ambience');
    dom.body.classList.remove('shake-screen');
}