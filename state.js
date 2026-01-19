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
    isBlackout: false
};

export const scaryGifMap = {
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