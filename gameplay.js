import { state, MONSTER_GIFS } from './state.js';
import { dom } from './dom.js';
import { playSound, stopSound, initAudio, updateAmbianceVolume } from './audio.js';
import * as ui from './ui.js';

let shakeTimeout = null;

export function handleButtonClick(e) {
    const button = e.currentTarget;
    const action = button.dataset.action;

    if (button.disabled) return;

    switch (action) {
        case 'scan':
            handleScan(button);
            break;
        case 'record':
            handleRecord(button);
            break;
        case 'alarm':
            handleAlarm(button);
            break;
        case 'night-vision':
            handleNightVision(button);
            break;
    }
}

async function handleScan(button) {
    if (state.isBlackout) return;

    // Power cost instead of credits for scan
    const POWER_COST = 15;
    
    if (state.power < POWER_COST) {
        // playSound('error'); 
        button.classList.add('disabled');
        setTimeout(() => button.classList.remove('disabled'), 200);
        return;
    }

    state.power -= POWER_COST;
    ui.updatePowerUI();

    state.isScanning = true;
    button.classList.add('disabled');
    button.disabled = true;

    // Scan fixes 'signal-lost' and 'dark-anomaly'
    let fixedCount = 0;
    for (const feed of dom.cameraFeeds) {
        feed.classList.add('scanning');
        playSound('scan');
        
        if (feed.classList.contains('signal-lost') || feed.classList.contains('dark-anomaly')) {
            restoreCamera(feed);
            fixedCount++;
        }
        // Manifestations are NOT fixed by scan, only Alarm

        await new Promise(resolve => setTimeout(resolve, 150));
        feed.classList.remove('scanning');
    }

    if (fixedCount > 0) {
        ui.updateSystemStatus();
    }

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
    if (state.isAlarmOn) {
        playSound('alarm', true);
    } else {
        stopSound('alarm');
    }
}

function handleNightVision(button) {
    if (state.isBlackout) return;
    state.isNightVisionOn = !state.isNightVisionOn;
    button.classList.toggle('active', state.isNightVisionOn);
    dom.body.classList.toggle('night-vision', state.isNightVisionOn);
    playSound('night-vision');
}

export function startGame() {
    state.gameActive = true;
    state.threatLevel = 0;
    state.difficulty = 1;
    state.credits = 5; 
    state.power = 100; // Start with full power
    state.isBlackout = false;
    state.startTime = Date.now();
    state.recordingTape = [];
    
    ui.updateCreditsUI();
    ui.updatePowerUI();

    // Reset Cameras
    dom.cameraFeeds.forEach(feed => {
        feed.classList.remove('signal-lost');
        feed.classList.remove('dark-anomaly');
        feed.classList.remove('manifestation');
        feed.style.borderColor = ''; // Reset border
        restoreCamera(feed);
    });
    
    // Reset UI
    dom.startScreen.classList.add('hidden');
    dom.gameOverScreen.classList.add('hidden');
    dom.terminalOverlay.classList.add('hidden');
    dom.jumpscareOverlay.classList.remove('active');
    dom.body.classList.remove('glitch');
    dom.body.classList.remove('alarm-active');
    dom.body.classList.remove('shake-screen');
    dom.body.classList.remove('night-vision');
    state.isNightVisionOn = false;
    state.isAlarmOn = false;
    dom.buttons.forEach(btn => btn.classList.remove('active'));
    
    ui.updateThreatUI();
    ui.updateSystemStatus();
    
    // Start Audio
    initAudio();
    playSound('scan');
    
    // Start Loops
    if (state.loopId) clearInterval(state.loopId);
    if (shakeTimeout) clearTimeout(shakeTimeout);
    state.loopId = setInterval(gameLoop, 500); 
}

function gameLoop() {
    if (!state.gameActive) return;
    
    ui.updateTime();
    
    // --- RECORDING ---
    if (state.isRecording && !state.isBlackout && !state.isScanning) {
        recordFrame();
    }
    
    // --- POWER MECHANICS ---
    if (!state.isBlackout) {
        // Base regen
        state.power = Math.min(100, state.power + 0.8);
        
        // Drain from active systems
        if (state.isNightVisionOn) state.power -= 1.2;
        if (state.isAlarmOn) state.power -= 1.5;
        
        // Blackout check
        if (state.power <= 0) {
            triggerBlackout();
        }
        ui.updatePowerUI();
    }
    
    // --- THREAT & SPAWNING ---
    // Only spawn threats every second (approx every 2 ticks)
    if (Date.now() % 1000 < 500) {
        
        state.difficulty = 1 + Math.floor(state.elapsedTime / 30) * 0.2;
        
        // Spawn Logic
        const spawnChance = 0.10 * state.difficulty;
        if (Math.random() < spawnChance && !state.isBlackout) {
            spawnThreat();
        }

        // Threat Calculation
        const broken = document.querySelectorAll('.signal-lost').length;
        const dark = document.querySelectorAll('.dark-anomaly').length;
        const manifestations = document.querySelectorAll('.manifestation').length;
        
        // Manifestations increase threat VERY FAST if not alarmed
        let threatIncrease = (broken * 0.5) + (dark * 0.8);
        
        if (manifestations > 0) {
            if (state.isAlarmOn) {
                // Alarm reduces manifestation threat
                threatIncrease -= (manifestations * 2);
            } else {
                threatIncrease += (manifestations * 2.5); // Huge spike if ignored
            }
        }
        
        // Passive decay if clean
        if (broken === 0 && dark === 0 && manifestations === 0) {
            threatIncrease -= 4;
        }
        
        state.threatLevel = Math.max(0, Math.min(100, state.threatLevel + threatIncrease));
        ui.updateThreatUI();
        
        updateAmbianceVolume(state.threatLevel);
        
        if (state.threatLevel >= 100) {
            gameOver();
        }
    }
    
    // --- MANIFESTATION CLEANUP ---
    // If alarm is on, chance to clear manifestations
    if (state.isAlarmOn) {
        document.querySelectorAll('.manifestation').forEach(feed => {
            if (Math.random() < 0.2) { 
                restoreCamera(feed);
                playSound('scan');
                ui.updateSystemStatus();
            }
        });
    }
}

function triggerBlackout() {
    state.isBlackout = true;
    state.power = 0;
    state.isNightVisionOn = false;
    state.isAlarmOn = false;
    
    // UI Update
    dom.body.classList.remove('night-vision');
    dom.body.classList.remove('alarm-active');
    dom.buttons.forEach(b => b.classList.remove('active'));
    
    // Visuals
    dom.body.style.filter = "brightness(0.2)";
    playSound('static-loop'); 
    
    // Timeout to restore
    setTimeout(() => {
        state.isBlackout = false;
        state.power = 40; // Restore to 40%
        dom.body.style.filter = "";
        playSound('scan'); 
    }, 5000); 
}

export async function gameOver() {
    state.gameActive = false;
    clearInterval(state.loopId);
    
    // 1. HARD ALARM
    dom.body.classList.add('alarm-active');
    playSound('alarm', true);
    dom.body.classList.add('shake-screen');

    // Stop shaking after 10 seconds
    shakeTimeout = setTimeout(() => {
        dom.body.classList.remove('shake-screen');
    }, 10000);

    // 2. RAPID JUMPSCARES & CAMERA DEATH
    const feeds = Array.from(dom.cameraFeeds);
    feeds.sort(() => Math.random() - 0.5);

    // Flash a really bad face instantly
    dom.jumpscareImage.src = MONSTER_GIFS[Math.floor(Math.random() * MONSTER_GIFS.length)];
    dom.jumpscareOverlay.classList.add('active');
    playSound('jumpscare');
    await new Promise(r => setTimeout(r, 200));
    dom.jumpscareOverlay.classList.remove('active');

    // Cascade failure
    for (const feed of feeds) {
        const img = feed.querySelector('.camera-image');
        // Chance to show a monster instead of static
        if (Math.random() > 0.5) {
             img.src = MONSTER_GIFS[Math.floor(Math.random() * MONSTER_GIFS.length)];
        } else {
             img.src = './tv-static.png';
        }
        feed.classList.add('signal-lost');
        feed.style.borderColor = 'red';
        playSound('scan'); 
        await new Promise(r => setTimeout(r, 100)); 
    }

    // 3. FAKE REBOOT / TERMINAL
    await new Promise(r => setTimeout(r, 500));
    dom.terminalOverlay.classList.remove('hidden');
    dom.terminalOverlay.innerHTML = "<div style='color:red; font-size: 2em; text-align: center; margin-top: 20%'>SYSTEM BREACHED</div>";
    
    await new Promise(r => setTimeout(r, 1000));
    
    // 4. FINAL SCARE
    dom.terminalOverlay.classList.add('hidden');
    dom.jumpscareImage.src = MONSTER_GIFS[Math.floor(Math.random() * MONSTER_GIFS.length)];
    dom.jumpscareOverlay.classList.add('active');
    playSound('jumpscare'); // Loudest scream
    
    // Keep the scare up for a bit
    await new Promise(r => setTimeout(r, 1500));
    
    // 5. BLACKOUT TO GAME OVER
    dom.jumpscareOverlay.classList.remove('active');
    
    await new Promise(r => setTimeout(r, 1000));

    dom.gameOverScreen.classList.remove('hidden');
    dom.gameOverScreen.innerHTML = `
        <div class="overlay-content">
            <h1 class="glitch-text red" data-text="THEY FOUND YOU">THEY FOUND YOU</h1>
            <p>SIGNAL TRACED TO SOURCE.</p>
            <p id="final-score" style="color: white; font-family: monospace; font-size: 20px; margin: 20px 0;">
                SURVIVAL TIME: ${Math.floor(state.elapsedTime / 60).toString().padStart(2, '0')}:${(state.elapsedTime % 60).toString().padStart(2, '0')}
            </p>
            <div style="display:flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
                <button id="restart-btn-end" class="overlay-btn">ACCEPT FATE</button>
                <button id="replay-btn" class="overlay-btn" style="border-color: #00ffff; color: #00ffff;">WATCH BLACKBOX</button>
            </div>
            <button id="donate-btn" class="overlay-btn" style="margin-top: 20px; border-color: #ffd700; color: #ffd700; font-size: 14px; padding: 10px 20px;">
                <i class="ri-cup-line"></i> DONATE CREDITS
            </button>
        </div>
    `;

    document.getElementById('restart-btn-end').addEventListener('click', () => location.reload());
    document.getElementById('replay-btn').addEventListener('click', startReplay);
    document.getElementById('donate-btn').addEventListener('click', () => {
        window.websim.postComment({
            content: "Supporting the Sentinel AI Core development.",
            credits: 10
        });
    });
    
    stopSound('alarm');
}

function spawnThreat() {
    if (state.isScanning) return; 

    // Find healthy cameras
    const healthyFeeds = Array.from(dom.cameraFeeds).filter(feed => 
        !feed.classList.contains('signal-lost') && 
        !feed.classList.contains('dark-anomaly') &&
        !feed.classList.contains('manifestation')
    );
    
    if (healthyFeeds.length === 0) return;

    const target = healthyFeeds[Math.floor(Math.random() * healthyFeeds.length)];
    const img = target.querySelector('.camera-image');
    
    // Determine Threat Type
    const rand = Math.random();
    
    if (rand < 0.5) {
        // 50% chance: Standard Signal Lost (Static)
        img.src = './tv-static.png';
        target.classList.add('signal-lost');
        playSound('scan'); 
    } else if (rand < 0.8) {
        // 30% chance: Dark Anomaly (Needs Night Vision)
        target.classList.add('dark-anomaly');
        playSound('scan'); // subtle cue
    } else {
        // 20% chance: Manifestation (Needs Alarm)
        // Brief static burst before showing the monster
        img.src = './tv-static.png';
        target.classList.add('signal-lost-brief'); // Temporary class
        
        setTimeout(() => {
            if (target.classList.contains('signal-lost-brief')) {
                target.classList.remove('signal-lost-brief');
                target.classList.add('manifestation');
                
                // Random monster from the full list
                img.src = MONSTER_GIFS[Math.floor(Math.random() * MONSTER_GIFS.length)];
                
                img.style.filter = ""; // Ensure normal filter
                playSound('scan'); 

                // Auto-clear after 6 seconds
                setTimeout(() => {
                    if (target.classList.contains('manifestation')) {
                        target.classList.remove('manifestation');
                        target.classList.add('signal-lost');
                        const i = target.querySelector('.camera-image');
                        if (i) i.src = './tv-static.png';
                        
                        state.threatLevel = Math.min(100, state.threatLevel + 10);
                        ui.updateThreatUI();
                        playSound('static-loop');
                    }
                }, 6000);
            }
        }, 300); // 300ms of static before monster reveal
    }
    
    ui.updateSystemStatus();
}

export function restoreCamera(feed) {
    const img = feed.querySelector('.camera-image');
    if (state.originalImages.has(feed.id)) {
        img.src = state.originalImages.get(feed.id);
        img.style.filter = ""; 
        
        feed.classList.remove('signal-lost');
        feed.classList.remove('dark-anomaly');
        feed.classList.remove('manifestation');
        feed.classList.remove('signal-lost-brief');
        
        feed.style.borderColor = '';
        feed.style.boxShadow = '';
    }
}

export function storeOriginalImages() {
    dom.cameraFeeds.forEach(feed => {
        const img = feed.querySelector('.camera-image');
        state.originalImages.set(feed.id, img.src);
        
        feed.addEventListener('click', () => {
            if (feed.classList.contains('signal-lost')) {
                restoreCamera(feed);
                playSound('scan');
                ui.updateSystemStatus();
                state.credits += 1;
                ui.updateCreditsUI();
                // Reward for manual fix
                state.threatLevel = Math.max(0, state.threatLevel - 3);
                ui.updateThreatUI();
            }
            
            if (feed.classList.contains('dark-anomaly')) {
                if (state.isNightVisionOn) {
                    restoreCamera(feed);
                    playSound('scan');
                    ui.updateSystemStatus();
                    // Reward for manual fix
                    state.threatLevel = Math.max(0, state.threatLevel - 3);
                    ui.updateThreatUI();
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

function recordFrame() {
    const frame = Array.from(dom.cameraFeeds).map(feed => {
        const img = feed.querySelector('.camera-image');
        return {
            id: feed.id,
            src: img.src,
            classes: [...feed.classList],
            style: feed.style.cssText
        };
    });
    
    state.recordingTape.push(frame);
    // Keep last 120 frames (60 seconds at 500ms)
    if (state.recordingTape.length > 120) {
        state.recordingTape.shift();
    }
}

async function startReplay() {
    if (state.recordingTape.length === 0) return;
    
    dom.gameOverScreen.classList.add('hidden');
    
    const replayIndicator = document.createElement('div');
    replayIndicator.id = 'replay-indicator';
    replayIndicator.style.cssText = 'position: fixed; top: 20px; right: 20px; color: #00ffff; font-family: monospace; font-size: 24px; z-index: 10000; background: rgba(0,0,0,0.7); padding: 10px; border: 1px solid #00ffff; pointer-events: none; text-shadow: 0 0 5px #00ffff;';
    replayIndicator.innerHTML = '<span class="blink">●</span> PLAYING BLACKBOX DATA';
    document.body.appendChild(replayIndicator);
    
    const style = document.createElement('style');
    style.innerHTML = '@keyframes blink { 0% { opacity: 1; } 50% { opacity: 0; } 100% { opacity: 1; } } .blink { animation: blink 1s infinite; color: red; }';
    document.head.appendChild(style);

    for (const frame of state.recordingTape) {
        if (!dom.gameOverScreen.classList.contains('hidden')) break; 
        
        applyFrame(frame);
        await new Promise(r => setTimeout(r, 250)); 
    }
    
    await new Promise(r => setTimeout(r, 1000));

    if(replayIndicator) replayIndicator.remove();
    style.remove();
    dom.gameOverScreen.classList.remove('hidden');
}

function applyFrame(frame) {
    frame.forEach(camState => {
        const feed = document.getElementById(camState.id);
        if (feed) {
            const img = feed.querySelector('.camera-image');
            if (img.getAttribute('src') !== camState.src) {
                 img.src = camState.src;
            }
            feed.className = ''; 
            feed.classList.add(...camState.classes);
            feed.style.cssText = camState.style;
        }
    });
}