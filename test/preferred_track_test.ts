import { expect, test } from "vitest";
import { findPreferredTrack } from "../frontend/src/preferred-track.ts";

const track = (index: number, name: string, program: number, isPercussion = false) => ({ index, name, playbackInfo: { program }, staves: [{ isPercussion }] });

test("finds drums by percussion staff, not by the piano program they share", () => {
    const tracks = [track(0, "Piano", 0), track(1, "Kit", 25, true)];
    expect(findPreferredTrack(tracks, "drums")?.index).toBe(1);
    expect(findPreferredTrack([tracks[0]], "drums")).toBeNull();
});

test("does not mistake a bass guitar for a guitar", () => {
    const tracks = [track(0, "Bass Guitar", 33), track(1, "Lead", 30)];
    expect(findPreferredTrack(tracks, "guitar")?.index).toBe(1);
    expect(findPreferredTrack(tracks, "bass")?.index).toBe(0);
});

test("never picks a percussion track for a pitched instrument", () => {
    expect(findPreferredTrack([track(0, "Bass Drum", 33, true)], "bass")).toBeNull();
});

test("falls back to the track name, and to nothing without a preference", () => {
    const tracks = [track(0, "Vocals", 53), track(1, "Bass", 81)];
    expect(findPreferredTrack(tracks, "bass")?.index).toBe(1);
    expect(findPreferredTrack(tracks, "none")).toBeNull();
});
