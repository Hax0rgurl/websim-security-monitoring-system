// --- Audio Manager ---
const audioContext = new (window.AudioContext || window.webkitAudioContext)();
const audioSources = {};
const audioBuffers = {};
const soundFiles = {
    'night-vision': './night-vision.mp3',
    'scan': './scan.mp3',
    'alarm': './alarm.mp3',
    'jumpscare': './jumpscare.mp3',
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
    jumpscareTriggered: false,
};

// --- DOM Elements ---
const dom = {
    body: document.body,
    timeDisplay: document.getElementById('time-display'),
    buttons: document.querySelectorAll('.control-btn'),
    cameraGrid: document.getElementById('camera-grid'),
    cameraFeeds: document.querySelectorAll('.camera-feed'),
    recordingStatus: document.getElementById('recording-status'),
    jumpscareOverlay: document.getElementById('jumpscare-overlay'),
    jumpscareImage: document.getElementById('jumpscare-image'),
    jumpscareText: document.getElementById('jumpscare-text'),
    alarmOverlay: document.getElementById('alarm-overlay'),
    zoomOverlay: document.getElementById('zoom-overlay'),
    zoomImage: document.getElementById('zoom-image'),
    zoomId: document.getElementById('zoom-id'),
    zoomName: document.getElementById('zoom-name'),
    zoomClose: document.getElementById('zoom-close'),
};

// --- Event Handlers ---
function handleButtonClick(e) {
    const button = e.currentTarget;
    const action = button.dataset.action;

    if (state.jumpscareTriggered || (action === 'scan' && state.isScanning)) return;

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
    button.classList.add('active', 'disabled');

    for (const feed of dom.cameraFeeds) {
        if (state.jumpscareTriggered) break;
        feed.classList.add('scanning');
        playSound('scan');
        await new Promise(resolve => setTimeout(resolve, 300));
        feed.classList.remove('scanning');
    }

    state.isScanning = false;
    button.classList.remove('active', 'disabled');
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

function handleCameraClick(feed) {
    if (state.jumpscareTriggered || state.isScanning) return;

    const img = feed.querySelector('.camera-image');
    const camId = feed.querySelector('.camera-id').textContent;
    const camName = feed.querySelector('.camera-name').textContent;

    dom.zoomImage.src = img.src;
    dom.zoomId.textContent = camId;
    dom.zoomName.textContent = camName;
    
    dom.zoomOverlay.classList.add('active');
}

function closeZoom() {
    dom.zoomOverlay.classList.remove('active');
}


// --- Core Logic ---
function updateTime() {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    dom.timeDisplay.textContent = `SYSTEM TIME: ${hours}:${minutes}:${seconds}`;
}

function triggerJumpscare() {
    if (state.jumpscareTriggered) return;
    state.jumpscareTriggered = true;

    // Stop all other sounds
    stopSound('alarm');
    stopSound('night-vision');
    stopSound('scan');
    
    playSound('jumpscare');
    setTimeout(() => playSound('static-loop', true), 1000);

    dom.jumpscareImage.src = 'jumpscare-samara.png';
    dom.jumpscareOverlay.classList.add('active');
    dom.body.classList.add('glitch');

    // Turn other cameras to static
    dom.cameraFeeds.forEach(feed => {
        const img = feed.querySelector('.camera-image');
        img.src = 'tv-static.png';
    });

    // Disable all controls
    dom.buttons.forEach(btn => btn.classList.add('disabled'));
    dom.body.classList.remove('alarm-active');

    // Show restart text and enable click to restart after a delay
    setTimeout(() => {
        dom.jumpscareText.style.display = 'block';
        dom.jumpscareOverlay.style.cursor = 'pointer';
        dom.jumpscareOverlay.addEventListener('click', () => location.reload(), { once: true });
    }, 3000);
}

// --- Initialization ---
function init() {
    // Load sounds
    Object.entries(soundFiles).forEach(([name, url]) => loadSound(name, url));

    // Unlock audio on first user interaction
    document.body.addEventListener('click', unlockAudio, { once: true });
    document.body.addEventListener('keydown', unlockAudio, { once: true });
    
    // Set up button listeners
    dom.buttons.forEach(button => button.addEventListener('click', handleButtonClick));

    // Set up camera feed click listeners
    dom.cameraFeeds.forEach(feed => feed.addEventListener('click', () => handleCameraClick(feed)));

    // Set up zoom close listener
    dom.zoomClose.addEventListener('click', closeZoom);
    dom.zoomOverlay.addEventListener('click', (e) => {
        // Close if clicking on the background overlay itself
        if (e.target === dom.zoomOverlay) {
            closeZoom();
        }
    });

    // Start time display
    setInterval(updateTime, 1000);
    updateTime();
    
    // Set the jumpscare timer
    setTimeout(triggerJumpscare, 20000);
}

document.addEventListener('DOMContentLoaded', init);