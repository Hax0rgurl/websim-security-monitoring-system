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

export async function loadSounds() {
    const promises = Object.entries(soundFiles).map(async ([name, url]) => {
        try {
            const response = await fetch(url);
            const arrayBuffer = await response.arrayBuffer();
            audioBuffers[name] = await audioContext.decodeAudioData(arrayBuffer);
        } catch (error) {
            console.error(`Failed to load sound: ${name}`, error);
        }
    });
    await Promise.all(promises);
}

export function playSound(name, loop = false) {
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

export function stopSound(name) {
    if (audioSources[name]) {
        audioSources[name].stop();
        delete audioSources[name];
    }
}

export function startAmbience() {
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

export function updateAmbianceVolume(threatLevel) {
    // Increase static volume based on threat level
    if (audioSources['ambience'] && audioSources['ambience'].gainNode) {
        // Base volume 0.05, max volume 0.5
        const newVol = 0.05 + (threatLevel / 100) * 0.45;
        audioSources['ambience'].gainNode.gain.linearRampToValueAtTime(newVol, audioContext.currentTime + 0.5);
    }
}

export function initAudio() {
    if (audioContext.state === 'suspended') {
        audioContext.resume().then(() => {
             startAmbience();
        });
    } else {
        startAmbience();
    }
}

export { audioContext };