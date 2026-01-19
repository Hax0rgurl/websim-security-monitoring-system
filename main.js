// --- Audio Manager ---
const audioContext = new (window.AudioContext || window.webkitAudioContext)();
const audioSources = {};
const audioBuffers = {};
const soundFiles = {
    'night-vision': './night-vision.mp3',
    'scan': './scan.mp3',
    'alarm': './alarm.mp3',
    'static-loop': './static-loop.mp3'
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
    isNightVisionOn: false,
    isAlarmOn: false,
    isRecording: true,
    isScanning: false,
    originalImages: new Map(), // Stores camera ID -> Image URL
};

// --- DOM Elements ---
const dom = {
    body: document.body,
    timeDisplay: document.getElementById('time-display'),
    buttons: document.querySelectorAll('.control-btn'),
    cameraGrid: document.getElementById('camera-grid'),
    cameraFeeds: document.querySelectorAll('.camera-feed'),
    recordingStatus: document.getElementById('recording-status'),
    systemStatusText: document.querySelector('.system-status span'),
    statusIndicator: document.querySelector('.status-indicator'),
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
    state.isScanning = true;
    button.classList.add('disabled');
    button.disabled = true;

    // Scan fixes all cameras
    let fixedCount = 0;
    for (const feed of dom.cameraFeeds) {
        feed.classList.add('scanning');
        playSound('scan');
        
        // Chance to fix this camera if it's broken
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
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    dom.timeDisplay.textContent = `SYSTEM TIME: ${hours}:${minutes}:${seconds}`;
}

// --- Gameplay Mechanics ---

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
            }
        });
    });
}

function breakRandomCamera() {
    if (state.isScanning || Math.random() > 0.7) return; // 30% chance to break if not scanning

    const activeFeeds = Array.from(dom.cameraFeeds).filter(feed => !feed.classList.contains('signal-lost'));
    
    if (activeFeeds.length === 0) return;

    const randomFeed = activeFeeds[Math.floor(Math.random() * activeFeeds.length)];
    const img = randomFeed.querySelector('.camera-image');
    
    img.src = './tv-static.png';
    randomFeed.classList.add('signal-lost');
    
    // Play short static burst
    playSound('scan'); // Using scan beep as a "glitch" sound for now
    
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
        dom.systemStatusText.textContent = "System Online | All Cameras Active";
        dom.systemStatusText.style.color = "#e0e0e0";
        dom.statusIndicator.style.backgroundColor = "#00ff00";
    } else if (broken < 3) {
        dom.systemStatusText.textContent = `WARNING: ${broken} Camera(s) Signal Lost`;
        dom.systemStatusText.style.color = "#ffff00";
        dom.statusIndicator.style.backgroundColor = "#ffff00";
    } else {
        dom.systemStatusText.textContent = "CRITICAL: Multiple Signal Failures";
        dom.systemStatusText.style.color = "#ff0000";
        dom.statusIndicator.style.backgroundColor = "#ff0000";
    }
}

function startAmbience() {
    // Play static loop at low volume once interaction happens
    // Note: This relies on playSound logic which handles context resumption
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
    }
}

// Override unlockAudio to include ambience start
const originalUnlock = unlockAudio;
function newUnlockAudio() {
    if (audioContext.state === 'suspended') {
        audioContext.resume().then(() => {
            // Wait a moment for buffers to load if they haven't
            setTimeout(startAmbience, 1000);
        });
    }
    document.body.removeEventListener('click', newUnlockAudio);
    document.body.removeEventListener('keydown', newUnlockAudio);
}

// --- Initialization ---
function init() {
    // Load sounds
    Object.entries(soundFiles).forEach(([name, url]) => loadSound(name, url));

    // Unlock audio on first user interaction
    document.body.addEventListener('click', newUnlockAudio, { once: true });
    document.body.addEventListener('keydown', newUnlockAudio, { once: true });
    
    // Set up button listeners
    dom.buttons.forEach(button => button.addEventListener('click', handleButtonClick));

    // Setup Game State
    storeOriginalImages();
    setInterval(breakRandomCamera, 5000); // Try to break a camera every 5 seconds

    // Start time display
    setInterval(updateTime, 1000);
    updateTime();
    
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}