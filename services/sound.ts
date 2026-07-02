
// Sound Engine based on HTML reference

let audioCtx: AudioContext | null = null;
let currentAlarmSource: AudioBufferSourceNode | OscillatorNode | null = null;
let currentAlarmGain: GainNode | null = null;
let isPlayingAlarm = false;

// Ambient State
let ambientSource: AudioBufferSourceNode | null = null;
let ambientGain: GainNode | null = null;

const getCtx = () => {
    if (!audioCtx) {
        // @ts-ignore
        const Ctx = window.AudioContext || window.webkitAudioContext;
        audioCtx = new Ctx();
    }
    return audioCtx;
};

// --- AMBIENT NOISE GENERATOR (Procedural) ---
export const playAmbient = (type: 'rain' | 'white' | 'pink' | 'off', volume: number = 0.5) => {
    const ctx = getCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();

    // Stop existing
    if (ambientSource) {
        try { ambientSource.stop(); } catch {}
        ambientSource = null;
    }

    if (type === 'off') return;

    const bufferSize = 2 * ctx.sampleRate;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = buffer.getChannelData(0);

    if (type === 'white') {
        for (let i = 0; i < bufferSize; i++) {
            output[i] = Math.random() * 2 - 1;
        }
    } else if (type === 'pink') {
        let b0, b1, b2, b3, b4, b5, b6;
        b0 = b1 = b2 = b3 = b4 = b5 = b6 = 0.0;
        for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + white * 0.0555179;
            b1 = 0.99332 * b1 + white * 0.0750759;
            b2 = 0.96900 * b2 + white * 0.1538520;
            b3 = 0.86650 * b3 + white * 0.3104856;
            b4 = 0.55000 * b4 + white * 0.5329522;
            b5 = -0.7616 * b5 - white * 0.0168980;
            output[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
            output[i] *= 0.11; // (roughly) compensate for gain
            b6 = white * 0.115926;
        }
    } else if (type === 'rain') {
        // Brownian noise approximation
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            output[i] = (lastOut + (0.02 * white)) / 1.02;
            lastOut = output[i];
            output[i] *= 3.5; // Compensate for gain
        }
    }

    ambientSource = ctx.createBufferSource();
    ambientSource.buffer = buffer;
    ambientSource.loop = true;
    
    ambientGain = ctx.createGain();
    ambientGain.gain.value = volume * 0.5; // Master scaling
    
    // Lowpass filter for Rain/Brown to make it soothing
    if (type === 'rain') {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 800;
        ambientSource.connect(filter);
        filter.connect(ambientGain);
    } else {
        ambientSource.connect(ambientGain);
    }

    ambientGain.connect(ctx.destination);
    ambientSource.start();
};

export const setAmbientVolume = (volume: number) => {
    if (ambientGain) {
        ambientGain.gain.setTargetAtTime(volume * 0.5, getCtx()!.currentTime, 0.1);
    }
};

// --- RINGTONE SYNTH ---
const playTone = (ctx: AudioContext, freq: number, type: OscillatorType, start: number, dur: number, vol: number) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    osc.connect(gain);
    gain.connect(ctx.destination);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.1);
    gain.gain.linearRampToValueAtTime(0, start + dur);
    osc.start(start);
    osc.stop(start + dur);
    return osc;
};

export const previewRingtone = async (name: string, isCustom: boolean, customData?: string) => {
    const ctx = getCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') await ctx.resume();

    stopAlarm(); // Stop any playing

    const now = ctx.currentTime;
    const vol = 0.5;

    if (isCustom && customData) {
        try {
            const response = await fetch(customData);
            const arrayBuffer = await response.arrayBuffer();
            const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
            const source = ctx.createBufferSource();
            source.buffer = audioBuffer;
            const gain = ctx.createGain();
            gain.gain.value = vol;
            source.connect(gain);
            gain.connect(ctx.destination);
            source.start();
            currentAlarmSource = source;
            currentAlarmGain = gain;
        } catch (e) {
            console.error("Failed to play custom ringtone", e);
        }
        return;
    }

    // Preset Synths
    switch (name) {
        case 'classic_bell':
             // Mimic old phone ring
             for(let i=0; i<3; i++) {
                 playTone(ctx, 800, 'square', now + i*0.05, 0.05, vol);
                 playTone(ctx, 850, 'square', now + i*0.05 + 0.025, 0.05, vol);
             }
             break;
        case 'buzzer':
             playTone(ctx, 150, 'sawtooth', now, 0.5, vol);
             break;
        case 'gentle_chime':
             playTone(ctx, 440, 'sine', now, 1, vol*0.5);
             playTone(ctx, 554, 'sine', now+0.2, 1, vol*0.5);
             playTone(ctx, 659, 'sine', now+0.4, 1, vol*0.5);
             break;
        case 'urgent_alert':
             playTone(ctx, 1000, 'square', now, 0.1, vol);
             playTone(ctx, 1000, 'square', now+0.15, 0.1, vol);
             playTone(ctx, 1000, 'square', now+0.3, 0.1, vol);
             break;
        case 'morning_rise':
             playTone(ctx, 300, 'triangle', now, 2, vol*0.3);
             playTone(ctx, 600, 'triangle', now+0.5, 1.5, vol*0.3);
             break;
        case 'motivational':
             // Major Chord
             playTone(ctx, 261.63, 'sawtooth', now, 0.5, vol*0.2); // C4
             playTone(ctx, 329.63, 'sawtooth', now, 0.5, vol*0.2); // E4
             playTone(ctx, 392.00, 'sawtooth', now, 0.5, vol*0.2); // G4
             break;
        case 'zen_bell':
             const osc = ctx.createOscillator();
             const g = ctx.createGain();
             osc.frequency.value = 200;
             osc.type = 'sine';
             osc.connect(g);
             g.connect(ctx.destination);
             g.gain.setValueAtTime(0, now);
             g.gain.linearRampToValueAtTime(vol, now + 0.1);
             g.gain.exponentialRampToValueAtTime(0.001, now + 3);
             osc.start(now);
             osc.stop(now + 3);
             break;
    }
};

export const startAlarmLoop = async (name: string, isCustom: boolean, customData?: string, volumePercent: number = 80) => {
    if (isPlayingAlarm) return;
    
    const ctx = getCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') await ctx.resume();

    isPlayingAlarm = true;
    const vol = volumePercent / 100;

    const loop = async () => {
        if (!isPlayingAlarm) return;

        if (isCustom && customData) {
            try {
                const response = await fetch(customData);
                const arrayBuffer = await response.arrayBuffer();
                const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
                const source = ctx.createBufferSource();
                source.buffer = audioBuffer;
                source.loop = true; // Native Loop
                const gain = ctx.createGain();
                gain.gain.value = vol;
                source.connect(gain);
                gain.connect(ctx.destination);
                source.start();
                currentAlarmSource = source;
                currentAlarmGain = gain;
            } catch (e) {
                console.error("Custom play fail", e);
                // Fallback to classic
                previewRingtone('classic_bell', false);
            }
        } else {
             // For synths, we re-trigger periodically
             previewRingtone(name, false);
             // Basic interval loop for synths
             setTimeout(() => {
                 if (isPlayingAlarm) loop();
             }, 2000); 
        }
    };

    loop();
};

export const stopAlarm = () => {
    isPlayingAlarm = false;
    if (currentAlarmSource) {
        try {
            currentAlarmSource.stop();
        } catch {}
        currentAlarmSource = null;
    }
    if (currentAlarmGain) {
        currentAlarmGain.disconnect();
        currentAlarmGain = null;
    }
};

// Existing Sound Funcs
export const playSound = (type: 'click' | 'success' | 'alarm' | 'hover' | 'ping' | 'orbit' | 'system') => {
    try {
        const ctx = getCtx();
        if (!ctx) return;
        if (ctx.state === 'suspended') ctx.resume();

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        const now = ctx.currentTime;

        if (type === 'click') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(800, now);
            osc.frequency.exponentialRampToValueAtTime(1200, now + 0.05);
            gain.gain.setValueAtTime(0.05, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
            osc.start();
            osc.stop(now + 0.05);
        } else if (type === 'hover') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(400, now);
            gain.gain.setValueAtTime(0.01, now);
            gain.gain.linearRampToValueAtTime(0, now + 0.03);
            osc.start();
            osc.stop(now + 0.03);
        } else if (type === 'success') {
            [523.25, 659.25, 783.99].forEach((freq, i) => {
                const o = ctx.createOscillator();
                const g = ctx.createGain();
                o.connect(g);
                g.connect(ctx.destination);
                o.type = 'triangle';
                o.frequency.value = freq;
                g.gain.setValueAtTime(0, now + i*0.05);
                g.gain.linearRampToValueAtTime(0.05, now + i*0.05 + 0.05);
                g.gain.exponentialRampToValueAtTime(0.001, now + i*0.05 + 0.3);
                o.start(now + i*0.05);
                o.stop(now + i*0.05 + 0.3);
            });
        } else if (type === 'alarm') {
            osc.type = 'square';
            osc.frequency.setValueAtTime(440, now);
            gain.gain.setValueAtTime(0.1, now);
            gain.gain.linearRampToValueAtTime(0, now + 0.5);
            osc.start();
            osc.stop(now + 0.5);
        } else if (type === 'ping') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(1200, now);
            osc.frequency.exponentialRampToValueAtTime(2000, now + 0.1);
            gain.gain.setValueAtTime(0.1, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 1);
            osc.start();
            osc.stop(now + 1);
        } else if (type === 'orbit') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(220, now);
            osc.frequency.linearRampToValueAtTime(880, now + 0.5);
            gain.gain.setValueAtTime(0.05, now);
            gain.gain.linearRampToValueAtTime(0, now + 0.5);
            osc.start();
            osc.stop(now + 0.5);
        } else if (type === 'system') {
            const beep = (offset: number) => {
                const o = ctx.createOscillator();
                const g = ctx.createGain();
                o.connect(g);
                g.connect(ctx.destination);
                o.type = 'square';
                o.frequency.value = 800;
                g.gain.setValueAtTime(0.05, now + offset);
                g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.1);
                o.start(now + offset);
                o.stop(now + offset + 0.1);
            };
            beep(0);
            beep(0.15);
        }
    } catch (e) {
        console.error("Audio playback failed", e);
    }
};

export const fireConfetti = () => {
    // @ts-ignore
    if (window.confetti) {
        // @ts-ignore
        window.confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#4f46e5', '#818cf8', '#fbbf24', '#f43f5e']
        });
    }
};
