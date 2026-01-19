import { SOUND_FILES } from './constants.js';

const audioContext = new (window.AudioContext || window.webkitAudioContext)();
const audioSources = {};
const audioBuffers = {};

export async function loadSound(name, url) {
    try {
        const response = await fetch(url);
        const arrayBuffer = await response.arrayBuffer();
        audioBuffers[name] = await audioContext.decodeAudioData(arrayBuffer);
    } catch (error) {
        console.error(`Failed to load sound: ${name}`, error);
    }
}

export async function initAudio() {
    const promises = Object.entries(SOUND_FILES).map(([name, url]) => loadSound(name, url));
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
    return source;
}

export function stopSound(name) {
    if (audioSources[name]) {
        audioSources[name].stop();
        delete audioSources[name];
    }
}

export function unlockAudio() {
    if (audioContext.state === 'suspended') {
        return audioContext.resume();
    }
    return Promise.resolve();
}

export function startAmbience() {
    if (audioSources['ambience']) return;

    if (audioBuffers['static-loop']) {
        const source = audioContext.createBufferSource();
        source.buffer = audioBuffers['static-loop'];
        source.loop = true;
        const gainNode = audioContext.createGain();
        gainNode.gain.value = 0.05; 
        source.connect(gainNode);
        gainNode.connect(audioContext.destination);
        source.start(0);
        audioSources['ambience'] = source;
        source.gainNode = gainNode;
    }
}

export function updateAmbienceVolume(threatLevel) {
    if (audioSources['ambience'] && audioSources['ambience'].gainNode) {
        const newVol = 0.05 + (threatLevel / 100) * 0.45;
        audioSources['ambience'].gainNode.gain.linearRampToValueAtTime(newVol, audioContext.currentTime + 0.5);
    }
}