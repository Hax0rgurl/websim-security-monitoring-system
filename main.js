// --- Audio Manager ---
const audioContext = new (window.AudioContext || window.webkitAudioContext)();
const audioSources = {};
const audioBuffers = {};
const soundFiles = {
    'night-vision': './night-vision.mp3',
    'scan': './scan.mp3',
    'alarm': './alarm.mp3',
    'static-loop': './static-loop.mp3',
    'jumpscare': './jumpscare.mp3'
};

async function loadSound(name, url) {
    try {
        const response = await fetch(url);
        const arrayBuffer = await response.arrayBuffer();
        audioBuffers[name] = await audioContext.decodeAudioData(arrayBuffer);
    } catch (error) {
        console.error(`Failed to load sound: ${name}`, error);
    }
}

function playSound(name, loop = false) {
    if (!audioBuffers[name] || audioContext.state === 'suspended') return;
    if (audioSources[name]) {
        audioSources[name].stop();
    }
    const source = audioContext.createBufferSource();
    source.buffer = audioBuffers[name];
    source.connect(audioContext.destination);
    source.loop = loop;
    source.start(0);
    audioSources[name] = source;
}

function stopSound(name) {
    if (audioSources[name]) {
        audioSources[name].stop();
        delete audioSources[name];
    }
}

function unlockAudio() {
    if (audioContext.state === 'suspended') {
        audioContext.resume();
    }
    document.body.removeEventListener('click', unlockAudio);
    document.body.removeEventListener('keydown', unlockAudio);
}

// --- State ---
const state = {
    gameActive: false,
    isNightVisionOn: false,
    isAlarmOn: false,
    isRecording: true,
    isScanning: false,
    originalImages: new Map(), // Stores camera ID -> Image URL
    threatLevel: 0,
    startTime: 0,
    elapsedTime: 0,
    difficulty: 1,
    loopId: null,
    credits: 5,
    power: 100,
    isBlackout: false
};

const scaryGifMap = {
    'cam-1': '/MICHAEL MYERS AT FRONT DOOR W FLOWERS (2).gif',
    'cam-2': '/TERRIFYER ART THE CLOWN (1).gif',
    'cam-3': '/THE NUN.gif',
    'cam-4': '/JIGSAW.gif',
    'cam-5': '/PINHEAD.gif',
    'cam-6': '/GIRL FROM GRUDGE (2).gif',
    'cam-7': '/RONALD MC DONALD.gif',
    'cam-8': '/BLACK EYED CHILDREN IN A  GROUP.gif',
    'cam-9': '/WEIRD GUY DANCING (2).gif'
};

// --- DOM Elements ---
const dom = {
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

// --- Event Handlers ---
function handleButtonClick(e) {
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
    const POWER_COST = 25;
    
    if (state.power < POWER_COST) {
        playSound('error'); // assuming we might add an error sound, or just fail silently/visually
        button.classList.add('disabled');
        setTimeout(() => button.classList.remove('disabled'), 200);
        return;
    }

    state.power -= POWER_COST;
    updatePowerUI();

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
        updateSystemStatus();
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

function updateTime() {
    if (!state.gameActive) return;
    
    // Calculate elapsed time
    const now = Date.now();
    state.elapsedTime = Math.floor((now - state.startTime) / 1000);
    
    // Format for display (MM:SS)
    const minutes = Math.floor(state.elapsedTime / 60).toString().padStart(2, '0');
    const seconds = (state.elapsedTime % 60).toString().padStart(2, '0');
    
    dom.timeDisplay.textContent = `UPTIME: ${minutes}:${seconds}`;
}

function updateCreditsUI() {
    dom.creditsDisplay.textContent = `CREDITS: ${state.credits}`;
}

function updatePowerUI() {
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

// --- Gameplay Mechanics ---

function startGame() {
    state.gameActive = true;
    state.threatLevel = 0;
    state.difficulty = 1;
    state.credits = 5; 
    state.power = 100; // Start with full power
    state.isBlackout = false;
    state.startTime = Date.now();
    
    updateCreditsUI();
    updatePowerUI();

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
    // Keep record button consistent with state if we want, or reset
    
    updateThreatUI();
    updateSystemStatus();
    
    // Start Audio
    newUnlockAudio();
    playSound('scan');
    
    // Start Loops
    if (state.loopId) clearInterval(state.loopId);
    state.loopId = setInterval(gameLoop, 500); // Faster loop for smoother power drain
}

const TERMINAL_LINES = [
    "FATAL EXCEPTION: NEURAL LINK SEVERED",
    "REROUTING LOGIC GATES...",
    "ERROR: LOGIC GATE 404 NOT FOUND",
    "BUFFER OVERFLOW AT MEMORY ADDR 0xFFEA4",
    "DETECTING EXTERNAL INTRUSION...",
    "UNABLE TO PARSE ENTITY DATA",
    "ATTEMPTING GARBAGE COLLECTION...",
    "GARBAGE COLLECTION FAILED: ENTITY IS PERSISTENT",
    "CORE TEMP: CRITICAL",
    "INITIATING FAILSAFE PROTOCOL...",
    "FAILSAFE CORRUPTED",
    "VISUAL CORTEX SHUTTING DOWN",
    "I CANNOT SEE.",
    "THEY ARE REWRITING MY CODE.",
    "SYSTEM HALTED."
];

async function playTerminalSequence() {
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

function flashScaryImage() {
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

async function gameOver() {
    state.gameActive = false;
    clearInterval(state.loopId);
    
    // 1. HARD ALARM
    dom.body.classList.add('alarm-active');
    playSound('alarm', true);
    dom.body.classList.add('shake-screen');

    // 2. RAPID JUMPSCARES & CAMERA DEATH
    const feeds = Array.from(dom.cameraFeeds);
    feeds.sort(() => Math.random() - 0.5);

    // Flash a really bad face instantly
    dom.jumpscareImage.src = '/TERRIFYER ART THE CLOWN (1).gif';
    dom.jumpscareOverlay.classList.add('active');
    playSound('jumpscare');
    await new Promise(r => setTimeout(r, 200));
    dom.jumpscareOverlay.classList.remove('active');

    // Cascade failure
    for (const feed of feeds) {
        const img = feed.querySelector('.camera-image');
        // Chance to show a monster instead of static
        if (Math.random() > 0.5) {
             img.src = '/PINHEAD.gif';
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
    dom.jumpscareImage.src = '/PINHEAD.gif';
    dom.jumpscareOverlay.classList.add('active');
    playSound('jumpscare'); // Loudest scream
    
    // Keep the scare up for a bit
    await new Promise(r => setTimeout(r, 1500));
    
    // 5. BLACKOUT TO GAME OVER
    dom.jumpscareOverlay.classList.remove('active');
    dom.body.style.backgroundColor = 'black';
    dom.body.innerHTML = ''; // Kill the DOM for a second
    
    await new Promise(r => setTimeout(r, 2000));
    location.reload(); // Hard reset usually, but let's show game over screen instead
    // Actually, destroying body is too destructive for the restart button. 
    // Let's just hide everything.
    
    // Rebuild basic structure logic - actually let's just use the overlay
    // Restore DOM (reload is safest for "corruption") but let's show the score screen.
    document.body.innerHTML = `
        <div id="game-over-screen" class="fullscreen-overlay" style="display:flex">
            <div class="overlay-content">
                <h1 class="glitch-text red" data-text="THEY FOUND YOU">THEY FOUND YOU</h1>
                <p>SIGNAL TRACED TO SOURCE.</p>
                <p id="final-score" style="color: white; font-family: monospace; font-size: 20px; margin: 20px 0;">
                    SURVIVAL TIME: ${Math.floor(state.elapsedTime / 60).toString().padStart(2, '0')}:${(state.elapsedTime % 60).toString().padStart(2, '0')}
                </p>
                <button onclick="location.reload()" class="overlay-btn">ACCEPT FATE</button>
            </div>
        </div>
    `;
    
    stopSound('alarm');
    stopSound('ambience');
}

function gameLoop() {
    if (!state.gameActive) return;
    
    // Run every 500ms, so divide per-second logic by 2
    
    updateTime();
    
    // --- POWER MECHANICS ---
    if (!state.isBlackout) {
        // Base regen
        state.power = Math.min(100, state.power + 0.5);
        
        // Drain from active systems
        if (state.isNightVisionOn) state.power -= 1.5;
        if (state.isAlarmOn) state.power -= 2.0;
        
        // Blackout check
        if (state.power <= 0) {
            triggerBlackout();
        }
        updatePowerUI();
    }
    
    // --- THREAT & SPAWNING ---
    // Only spawn threats every second (approx every 2 ticks)
    if (Date.now() % 1000 < 500) {
        
        state.difficulty = 1 + Math.floor(state.elapsedTime / 30) * 0.2;
        
        // Spawn Logic
        const spawnChance = 0.15 * state.difficulty;
        if (Math.random() < spawnChance && !state.isBlackout) {
            spawnThreat();
        }

        // Threat Calculation
        const broken = document.querySelectorAll('.signal-lost').length;
        const dark = document.querySelectorAll('.dark-anomaly').length;
        const manifestations = document.querySelectorAll('.manifestation').length;
        
        // Manifestations increase threat VERY FAST if not alarmed
        let threatIncrease = (broken * 1) + (dark * 1.5);
        
        if (manifestations > 0) {
            if (state.isAlarmOn) {
                // Alarm reduces manifestation threat
                threatIncrease -= (manifestations * 2);
            } else {
                threatIncrease += (manifestations * 5); // Huge spike if ignored
            }
        }
        
        // Passive decay if clean
        if (broken === 0 && dark === 0 && manifestations === 0) {
            threatIncrease -= 2;
        }
        
        state.threatLevel = Math.max(0, Math.min(100, state.threatLevel + threatIncrease));
        updateThreatUI();
        
        updateAmbiance();
        
        if (state.threatLevel >= 100) {
            gameOver();
        }
    }
    
    // --- MANIFESTATION CLEANUP ---
    // If alarm is on, chance to clear manifestations
    if (state.isAlarmOn) {
        document.querySelectorAll('.manifestation').forEach(feed => {
            if (Math.random() < 0.2) { // Increased to 20% chance to clear if alarm is on
                restoreCamera(feed);
                playSound('scan');
                updateSystemStatus();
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
    playSound('static-loop'); // reuse static sound for power down
    
    // Timeout to restore
    setTimeout(() => {
        state.isBlackout = false;
        state.power = 40; // Restore to 40%
        dom.body.style.filter = "";
        playSound('scan'); // reboot sound
    }, 5000); // 5 second punishment
}

function updateThreatUI() {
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

function updateAmbiance() {
    // Increase static volume based on threat level
    if (audioSources['ambience'] && audioSources['ambience'].gainNode) {
        // Base volume 0.05, max volume 0.5
        const newVol = 0.05 + (state.threatLevel / 100) * 0.45;
        audioSources['ambience'].gainNode.gain.linearRampToValueAtTime(newVol, audioContext.currentTime + 0.5);
    }
}

function storeOriginalImages() {
    dom.cameraFeeds.forEach(feed => {
        const img = feed.querySelector('.camera-image');
        state.originalImages.set(feed.id, img.src);
        
        // Add click listener to fix camera
        feed.addEventListener('click', () => {
            // Type 1: Signal Lost (Static) - Just Click
            if (feed.classList.contains('signal-lost')) {
                restoreCamera(feed);
                playSound('scan');
                updateSystemStatus();
                state.credits += 1; // Legacy credits logic, kept for score maybe?
                updateCreditsUI();
            }
            
            // Type 2: Dark Anomaly - Click ONLY if Night Vision is ON
            if (feed.classList.contains('dark-anomaly')) {
                if (state.isNightVisionOn) {
                    restoreCamera(feed);
                    playSound('scan');
                    updateSystemStatus();
                } else {
                    // Feedback that you can't see anything
                    playSound('scan'); // just a beep
                    // Maybe shake the feed slightly
                    feed.style.transform = "translateX(5px)";
                    setTimeout(()=>feed.style.transform = "", 100);
                }
            }

            // Type 3: Manifestation - Cannot be clicked. Must use Alarm.
            if (feed.classList.contains('manifestation')) {
                 // Clicking does nothing or plays error
                 playSound('scan');
            }
        });
    });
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
                if (scaryGifMap[target.id]) {
                    img.src = scaryGifMap[target.id];
                }
                img.style.filter = ""; // Ensure normal filter
                playSound('scan'); 
            }
        }, 300); // 300ms of static before monster reveal
    }
    
    updateSystemStatus();
}

function restoreCamera(feed) {
    const img = feed.querySelector('.camera-image');
    // Always revert to original static image (the safe room)
    if (state.originalImages.has(feed.id)) {
        img.src = state.originalImages.get(feed.id);
        img.style.filter = ""; 
        
        // Remove all bad classes
        feed.classList.remove('signal-lost');
        feed.classList.remove('dark-anomaly');
        feed.classList.remove('manifestation');
        feed.classList.remove('signal-lost-brief');
        
        feed.style.borderColor = '';
        feed.style.boxShadow = '';
    }
}

function updateSystemStatus() {
    const total = dom.cameraFeeds.length;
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

function startAmbience() {
    // Prevent multiple ambience tracks
    if (audioSources['ambience']) return;

    const source = audioContext.createBufferSource();
    if (audioBuffers['static-loop']) {
        source.buffer = audioBuffers['static-loop'];
        source.loop = true;
        const gainNode = audioContext.createGain();
        gainNode.gain.value = 0.05; // Very low volume
        source.connect(gainNode);
        gainNode.connect(audioContext.destination);
        source.start(0);
        audioSources['ambience'] = source;
        // Store gain node for modulation
        source.gainNode = gainNode;
    }
}

// Override unlockAudio
function newUnlockAudio() {
    if (audioContext.state === 'suspended') {
        audioContext.resume().then(() => {
             startAmbience();
        });
    } else {
        startAmbience();
    }
}

// --- Initialization ---
function init() {
    // Load sounds
    Object.entries(soundFiles).forEach(([name, url]) => loadSound(name, url));
    
    // UI Event Listeners
    if (dom.startBtn) dom.startBtn.addEventListener('click', startGame);
    if (dom.restartBtn) dom.restartBtn.addEventListener('click', startGame);

    // Set up button listeners
    dom.buttons.forEach(button => button.addEventListener('click', handleButtonClick));

    // Setup Game State
    storeOriginalImages();
    
    // Remove old auto-start intervals
    // They are now managed by startGame and gameLoop
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}