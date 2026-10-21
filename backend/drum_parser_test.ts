import { test } from "vitest";
import { assert, assertEquals, assertThrows } from "../test/assert.ts";
import * as fs from "./fs.ts";
import { toDrumAlphaTex, toGp7 } from "./drum_alphatex.ts";
import { parseDrumTab } from "./drum_parser.ts";
import { toMusicXml } from "./drum_musicxml.ts";

const sample =
    `[Verse 1]\nCC|x---------------|----------------|\nHH|--x-x-x-x-x-x-x-|--x-x-x-x-x-x-o-|\nSR|----------------|----o-----------|\nSN|----o-------g---|----o-------o---|\nT2|--------------d-|----------------|\nF |----------------|------------o---|\nB |o-------o-------|o-------o-------|`;

test("parses Ultimate Guitar drum labels and sections", () => {
    const tab = parseDrumTab(sample);
    assertEquals(tab.measures.length, 2);
    assertEquals(tab.measures[0].section, "Verse 1");
    assert(tab.measures.flatMap((measure) => measure.hits).some((hit) => hit.instrument === "closed-hi-hat"));
    assert(tab.measures.flatMap((measure) => measure.hits).some((hit) => hit.instrument === "snare-rim"));
    assert(tab.measures.flatMap((measure) => measure.hits).some((hit) => hit.tuplet === "double"));
});

test("expands repeat markers", () => {
    const tab = parseDrumTab("Repeat-2-Times\nC|x---|\nB|o---|");
    assertEquals(tab.measures.length, 2);
    assert(tab.warnings.some((warning) => warning.includes("Expanded repeat x2")));
});

test("rejects non-drum text", () => {
    assertThrows(() => parseDrumTab("These are lyrics, not a drum tab"));
});

test("emits percussion MusicXML", () => {
    const xml = toMusicXml(parseDrumTab(sample));
    assert(xml.includes("<score-partwise"));
    assert(xml.includes("<unpitched>"));
    assert(xml.includes("closed-hi-hat"));
    assert(xml.includes("<divisions>16</divisions>"));
    assert(!xml.includes("<backup>"));
});

test("converts ASCII columns to valid percussion alphaTex and GP7", () => {
    const tab = parseDrumTab("Title: Pulse\nArtist: Test\nTempo: 140\nHH|x-------x-------|\nSN|----o-----------|\nB |o-------o-------|");
    const alphaTex = toDrumAlphaTex(tab);
    const gp = toGp7(tab);
    assert(alphaTex.includes('\\track "Drums" \\instrument percussion \\clef neutral \\articulation defaults'));
    assert(alphaTex.includes("(HiHatClosed KickHit).16"));
    assert(alphaTex.includes("SnareHit.16"));
    assertEquals((alphaTex.match(/\.16/g) ?? []).length, 16);
    assertEquals(new TextDecoder().decode(gp.subarray(0, 2)), "PK");
    assert(gp.length > 1000);
});

test("normalizes slots, groups chords, completes voices, and emits tempo", () => {
    const tab = parseDrumTab("Title: Pulse\nTempo: 140\nHH|x-------x-------|\nSN|x---------------|\nB |--------o-------|");
    const xml = toMusicXml(tab);
    assert(xml.includes("<per-minute>140</per-minute>"));
    assert(xml.includes('<sound tempo="140"/>'));
    assert(xml.includes("<duration>32</duration>"));
    assert(xml.includes("<note><chord/><unpitched>"));
    assert(!xml.includes("<backup>"));
    assert(xml.indexOf("<unpitched>") < xml.indexOf("<duration>"));
    assert(xml.indexOf("<duration>") < xml.indexOf("<instrument id="));
});

test("handles the Ultimate Guitar edge-case fixture", async () => {
    const input = await fs.readTextFile(new URL("./fixtures/ultimate-guitar-edge-cases.txt", import.meta.url));
    const tab = parseDrumTab(input);
    const hits = tab.measures.flatMap((measure) => measure.hits);
    assert(hits.some((hit) => hit.instrument === "high-tom"));
    assert(hits.some((hit) => hit.instrument === "low-tom"));
    assert(hits.some((hit) => hit.instrument === "crash"));
    assertEquals(hits.filter((hit) => hit.symbol.toLowerCase() === "f").length, 3);
    assertEquals(hits.filter((hit) => hit.symbol.toLowerCase() === "c").length, 1);
    assert(tab.warnings.length === 0 || tab.warnings.every((warning) => !warning.includes("Unsupported drum label")));
});
