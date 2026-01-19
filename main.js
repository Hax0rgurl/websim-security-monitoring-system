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
    credits: 5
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
    const COST = 2;
    
    if (state.credits < COST) {
        // Not enough credits feedback
        const originalText = button.innerHTML;
        button.innerHTML = '<i class="ri-error-warning-line"></i> NO CREDITS';
        button.style.borderColor = 'red';
        button.style.color = 'red';
        setTimeout(() => {
            button.innerHTML = originalText;
            button.style.borderColor = '';
            button.style.color = '';
        }, 1000);
        return;
    }

    // Deduct credits
    state.credits -= COST;
    updateCreditsUI();

    state.isScanning = true;
    button.classList.add('disabled');
    button.disabled = true;

    // Scan fixes all cameras
    let fixedCount = 0;
    for (const feed of dom.cameraFeeds) {
        feed.classList.add('scanning');
        playSound('scan');
        
        // Fix this camera if it's broken
        if (feed.classList.contains('signal-lost')) {
            restoreCamera(feed);
            fixedCount++;
        }

        await new Promise(resolve => setTimeout(resolve, 200));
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
    state.isRecording = !state.isRecording;
    button.classList.toggle('active', state.isRecording);
    dom.recordingStatus.style.display = state.isRecording ? 'flex' : 'none';
}

function handleAlarm(button) {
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

// --- Gameplay Mechanics ---

function startGame() {
    state.gameActive = true;
    state.threatLevel = 0;
    state.difficulty = 1;
    state.credits = 5; // Start with 5 credits
    state.startTime = Date.now();
    
    updateCreditsUI();

    // Reset Cameras
    dom.cameraFeeds.forEach(feed => {
        feed.classList.remove('signal-lost');
        feed.style.borderColor = ''; // Reset border
        restoreCamera(feed);
    });
    
    // Reset UI
    dom.startScreen.classList.add('hidden');
    dom.gameOverScreen.classList.add('hidden');
    dom.terminalOverlay.classList.add('hidden');
    dom.body.classList.remove('glitch');
    dom.body.classList.remove('alarm-active');
    dom.body.classList.remove('shake-screen');
    updateThreatUI();
    updateSystemStatus();
    
    // Start Audio
    newUnlockAudio();
    playSound('scan');
    
    // Start Loops
    if (state.loopId) clearInterval(state.loopId);
    state.loopId = setInterval(gameLoop, 1000);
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
    
    // 1. Initial Alarm Phase
    dom.body.classList.add('alarm-active');
    playSound('alarm', true);
    
    // 2. Camera Failure Cascade
    dom.body.classList.add('shake-screen');
    
    const feeds = Array.from(dom.cameraFeeds);
    // Shuffle feeds for random shutdown order
    feeds.sort(() => Math.random() - 0.5);
    
    for (const feed of feeds) {
        const img = feed.querySelector('.camera-image');
        img.src = './tv-static.png';
        feed.classList.add('signal-lost');
        feed.style.borderColor = 'red';
        playSound('scan'); // static burst
        await new Promise(r => setTimeout(r, 150)); // Fast cascade
    }
    
    await new Promise(r => setTimeout(r, 500));
    
    // 3. Terminal/System Crash Sequence
    await playTerminalSequence();
    
    // 4. Final State
    stopSound('alarm');
    stopSound('ambience'); 
    stopSound('static-loop'); 
    
    dom.body.classList.remove('shake-screen');
    dom.terminalOverlay.classList.add('hidden');
    
    dom.body.classList.add('glitch');
    dom.gameOverScreen.classList.remove('hidden');
    
    // Update Score
    const minutes = Math.floor(state.elapsedTime / 60).toString().padStart(2, '0');
    const seconds = (state.elapsedTime % 60).toString().padStart(2, '0');
    dom.finalScore.textContent = `OPERATIONAL DURATION: ${minutes}:${seconds}`;
}

function gameLoop() {
    if (!state.gameActive) return;
    
    updateTime();
    
    // 1. Difficulty Scaling
    // Difficulty increases every 30 seconds
    state.difficulty = 1 + Math.floor(state.elapsedTime / 30) * 0.2;
    
    // 2. Break Cameras
    // Base chance is 20%, multiplied by difficulty
    const breakChance = 0.2 * state.difficulty;
    if (Math.random() < breakChance) {
        breakRandomCamera();
    }
    
    // 3. Calculate Threat
    const brokenCameras = document.querySelectorAll('.signal-lost').length;
    let threatIncrease = brokenCameras * 1.5; // Each broken camera adds 1.5% per second
    
    // Passive threat decay if everything is fine (reward for good play)
    if (brokenCameras === 0) {
        threatIncrease = -2;
    }
    
    state.threatLevel = Math.max(0, Math.min(100, state.threatLevel + threatIncrease));
    updateThreatUI();
    
    // 4. Audio Ambiance based on Threat
    updateAmbiance();
    
    // 5. Check Lose Condition
    if (state.threatLevel >= 100) {
        gameOver();
    }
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
            if (feed.classList.contains('signal-lost')) {
                restoreCamera(feed);
                playSound('scan');
                updateSystemStatus();
                
                // Earn credit for manual fix
                state.credits += 1;
                updateCreditsUI();
            }
        });
    });
}

function breakRandomCamera() {
    if (state.isScanning) return; 

    const activeFeeds = Array.from(dom.cameraFeeds).filter(feed => !feed.classList.contains('signal-lost'));
    
    if (activeFeeds.length === 0) return;

    const randomFeed = activeFeeds[Math.floor(Math.random() * activeFeeds.length)];
    const img = randomFeed.querySelector('.camera-image');
    
    img.src = './tv-static.png';
    randomFeed.classList.add('signal-lost');
    
    // Play short static burst
    playSound('scan'); 
    
    updateSystemStatus();
}

function restoreCamera(feed) {
    const img = feed.querySelector('.camera-image');
    if (state.originalImages.has(feed.id)) {
        img.src = state.originalImages.get(feed.id);
        feed.classList.remove('signal-lost');
    }
}

function updateSystemStatus() {
    const total = dom.cameraFeeds.length;
    const broken = document.querySelectorAll('.signal-lost').length;
    
    if (broken === 0) {
        dom.systemStatusText.textContent = "CORE LOGIC: OPTIMAL | OPTICAL SENSORS: 100%";
        dom.systemStatusText.style.color = "#e0e0e0";
        dom.statusIndicator.style.backgroundColor = "#00ff00";
    } else if (broken < 3) {
        dom.systemStatusText.textContent = `ALERT: OPTICAL FEED LOSS DETECTED (${broken})`;
        dom.systemStatusText.style.color = "#ffff00";
        dom.statusIndicator.style.backgroundColor = "#ffff00";
    } else {
        dom.systemStatusText.textContent = "CRITICAL ERROR: SENSOR NETWORK COLLAPSE IMMINENT";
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