import type { Setting } from "./zod.ts";

type Track = {
    index: number;
    name?: string;
    playbackInfo: { program: number };
    staves: { isPercussion: boolean }[];
};

/** General MIDI program ranges */
const programRanges = {
    bass: [32, 39],
    guitar: [24, 31],
} as const;

export function isPercussionTrack(track: Pick<Track, "staves">) {
    return track.staves.some((staff) => staff.isPercussion);
}

/**
 * Find the first track of the preferred instrument, or null when there is none.
 * Track names are only a fallback, because "Bass Guitar" would match both instruments.
 */
export function findPreferredTrack<T extends Track>(tracks: T[], preferred: Setting["preferredInstrument"]): T | null {
    if (preferred === "none") {
        return null;
    }

    const nameMatches = (track: T) => (track.name ?? "").toLowerCase().includes(preferred === "drums" ? "drum" : preferred);

    if (preferred === "drums") {
        return tracks.find(isPercussionTrack) ?? tracks.find(nameMatches) ?? null;
    }

    const [min, max] = programRanges[preferred];
    const pitched = tracks.filter((track) => !isPercussionTrack(track));
    return pitched.find(({ playbackInfo }) => playbackInfo.program >= min && playbackInfo.program <= max) ?? pitched.find(nameMatches) ?? null;
}
