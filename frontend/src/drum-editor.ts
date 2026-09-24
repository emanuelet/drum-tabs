export const DRUM_INSTRUMENTS = [
    { pitch: 36, label: "Kick" },
    { pitch: 38, label: "Snare" },
    { pitch: 41, label: "Floor tom" },
    { pitch: 42, label: "Closed hi-hat" },
    { pitch: 44, label: "Foot hi-hat" },
    { pitch: 45, label: "Low tom" },
    { pitch: 46, label: "Open hi-hat" },
    { pitch: 48, label: "High tom" },
    { pitch: 49, label: "Crash" },
    { pitch: 51, label: "Ride" },
];

export const SUPPORTED_DRUM_PITCHES = new Set(DRUM_INSTRUMENTS.map(({ pitch }) => pitch));

export function beatAddress(beat: any) {
    const modelBeat = beat?.beat ?? beat;
    const bar = modelBeat?.voice?.bar;
    const staff = bar?.staff;
    const track = staff?.track;
    if (!bar || !staff || !track || !Number.isInteger(modelBeat.index)) return null;
    return { trackIndex: track.index, staffIndex: staff.index, barIndex: bar.index, voiceIndex: modelBeat.voice.index, beatIndex: modelBeat.index };
}

export function addressKey(address: { trackIndex: number; staffIndex: number; barIndex: number; voiceIndex: number; beatIndex: number }) {
    return `${address.trackIndex}:${address.staffIndex}:${address.barIndex}:${address.voiceIndex}:${address.beatIndex}`;
}

export function resolveBeat(score: any, address: { trackIndex: number; staffIndex: number; barIndex: number; voiceIndex: number; beatIndex: number }) {
    return score?.tracks?.[address.trackIndex]?.staves?.[address.staffIndex]?.bars?.[address.barIndex]?.voices?.[address.voiceIndex]?.beats?.[address.beatIndex] ?? null;
}

export function getSupportedDrumPitches(beat: any) {
    return beat.notes.filter((note: any) => SUPPORTED_DRUM_PITCHES.has(note.percussionArticulation)).map((note: any) => note.percussionArticulation);
}

export function replaceDrumNotes(beat: any, pitches: number[], alphaTab: any) {
    const expected = new Set(pitches);
    for (const note of [...beat.notes]) {
        if (SUPPORTED_DRUM_PITCHES.has(note.percussionArticulation)) beat.removeNote(note);
    }
    for (const pitch of expected) {
        const note = new alphaTab.model.Note();
        note.percussionArticulation = pitch;
        note.velocity = 95;
        beat.addNote(note);
    }
}
