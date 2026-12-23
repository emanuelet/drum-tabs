let context: AudioContext | null = null;

/**
 * Keep the audio device open with a near-silent Web Audio tone.
 * Firefox drops the device while media is paused, delaying the next start by about 0.5-1s.
 */
export function keepAudioDeviceAwake() {
    if (!navigator.userAgent.includes("Firefox")) {
        return;
    }

    try {
        if (!context) {
            context = new AudioContext();
            const oscillator = context.createOscillator();
            const gain = context.createGain();
            gain.gain.value = 0.00001;
            oscillator.connect(gain).connect(context.destination);
            oscillator.start();
        }
        void context.resume().catch(() => {});
    } catch (e) {
        console.error("Failed to keep the audio device awake", e);
    }
}

export function releaseAudioDevice() {
    void context?.close().catch(() => {});
    context = null;
}
