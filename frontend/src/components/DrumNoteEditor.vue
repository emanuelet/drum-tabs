<script setup lang="ts">
import { computed } from "vue";
import { DRUM_INSTRUMENTS } from "../drum-editor.ts";

const props = defineProps<{ address: { barIndex: number; beatIndex: number }; pitches: number[]; dirty: boolean; saving: boolean }>();
const emit = defineEmits<{ updatePitches: [pitches: number[]]; save: []; discard: []; close: [] }>();
const selected = computed(() => new Set(props.pitches));

function toggle(pitch: number) {
    const next = new Set(selected.value);
    if (next.has(pitch)) next.delete(pitch);
    else next.add(pitch);
    emit("updatePitches", [...next]);
}
</script>

<template>
    <aside class="drum-note-editor" aria-label="Drum beat editor">
        <div class="editor-header">
            <div><strong>Edit beat</strong><small>Bar {{ address.barIndex + 1 }}, beat {{ address.beatIndex + 1 }}</small></div>
            <button class="editor-close" type="button" aria-label="Close drum editor" @click="emit('close')">x</button>
        </div>
        <div class="instrument-grid">
            <button v-for="instrument in DRUM_INSTRUMENTS" :key="instrument.pitch" type="button" class="instrument" :class="{ selected: selected.has(instrument.pitch) }"
                :aria-pressed="selected.has(instrument.pitch)" @click="toggle(instrument.pitch)">
                {{ instrument.label }}
            </button>
        </div>
        <div class="editor-actions">
            <button class="btn btn-outline-light" type="button" :disabled="saving || !dirty" @click="emit('discard')">Discard</button>
            <button class="btn btn-primary" type="button" :disabled="saving || !dirty" @click="emit('save')">{{ saving ? "Saving..." : "Save changes" }}</button>
        </div>
    </aside>
</template>

<style scoped lang="scss">
.drum-note-editor {
    position: fixed;
    right: 18px;
    bottom: 76px;
    z-index: 1001;
    width: min(330px, calc(100vw - 36px));
    padding: 16px;
    color: #d9e0e8;
    background: #262d35;
    border: 1px solid #465467;
    border-radius: 10px;
    box-shadow: 0 14px 36px rgba(0, 0, 0, .35);
}
.editor-header {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 14px;
}
.editor-header small {
    display: block;
    margin-top: 2px;
    color: #aab4bf;
}
.editor-close {
    padding: 0 7px;
    color: inherit;
    font-size: 20px;
    background: transparent;
    border: 0;
}
.instrument-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 7px;
}
.instrument {
    padding: 8px;
    color: #d9e0e8;
    text-align: left;
    background: #344253;
    border: 1px solid #506075;
    border-radius: 5px;
}
.instrument.selected {
    color: #152013;
    background: #65d52f;
    border-color: #65d52f;
    font-weight: 700;
}
.editor-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 16px;
}
</style>
