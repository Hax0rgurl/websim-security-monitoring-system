export const state = {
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
    isBlackout: false,
    recordingTape: []
};

export const MONSTER_GIFS = [
    '/MICHAEL MYERS FREDDY.gif',
    '/THE NUN.gif',
    '/PINHEAD.gif',
    '/WEIRD GUY DANCING (2).gif',
    '/TERRIFYER ART THE CLOWN (1).gif',
    '/RONALD MC DONALD.gif',
    '/BLACK EYED CHILDREN IN A  GROUP.gif',
    '/JIGSAW.gif',
    '/MICHAEL MYERS AT FRONT DOOR W FLOWERS (2).gif',
    '/MICHAEL MYERS FREDDY (1).gif',
    '/GIRL FROM GRUDGE (2).gif',
    '/MICHEAL MYERS FREDDY 2 (2).gif',
    './monster-ai-1.png',
    './monster-ai-2.png',
    './monster-ai-3.png',
    './monster-ai-4.png'
];

export const TERMINAL_LINES = [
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