"use client";

import { useEffect, useRef, useState } from "react";
import type { ResolvedStage } from "@/lib/stage-types";

interface AudioBus {
  context: AudioContext;
  bed: GainNode;
  cue: GainNode;
  master: GainNode;
}

const progression = [
  [48, 55, 60, 64, 71],
  [45, 52, 57, 60, 67],
  [41, 48, 53, 57, 64],
  [43, 50, 55, 59, 62],
];

function note(
  bus: AudioBus, output: AudioNode, pitch: number, start: number, length: number,
  level: number, voice: OscillatorType = "sine", attack = 0.04,
) {
  const oscillator = bus.context.createOscillator();
  const envelope = bus.context.createGain();
  oscillator.type = voice;
  oscillator.frequency.value = 440 * 2 ** ((pitch - 69) / 12);
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(level, start + attack);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(envelope).connect(output);
  oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
  oscillator.start(start);
  oscillator.stop(start + length + 0.01);
}

export function useStageAudio({ effectivePhase, activeRank, remainingSeconds }: ResolvedStage) {
  const audio = useRef<AudioBus | null>(null);
  const lastCue = useRef("");
  const [enabled, setEnabled] = useState(false);

  async function toggleAudio() {
    if (!audio.current) {
      const context = new AudioContext();
      const bed = context.createGain();
      const cue = context.createGain();
      const master = context.createGain();
      master.gain.value = 0;
      bed.connect(master);
      cue.connect(master);
      master.connect(context.destination);
      audio.current = { context, bed, cue, master };
    }
    const bus = audio.current;
    if (bus.context.state !== "running") await bus.context.resume();
    bus.master.gain.setTargetAtTime(enabled ? 0 : 0.65, bus.context.currentTime, 0.035);
    setEnabled(!enabled);
  }

  useEffect(() => () => { if (audio.current) void audio.current.context.close().catch(() => {}); }, []);

  useEffect(() => {
    const bus = audio.current;
    if (!bus || !enabled || effectivePhase === "results") return;

    bus.bed.gain.setTargetAtTime(1, bus.context.currentTime, 0.1);
    let chordIndex = 0;
    const playChord = () => {
      const start = bus.context.currentTime + 0.04;
      const chord = progression[chordIndex % progression.length];
      chordIndex += 1;
      const suspense = effectivePhase === "countdown";
      note(bus, bus.bed, chord[0], start, 4.2, 0.09, "sine", 0.32);
      chord.slice(1).forEach((pitch, index) => {
        note(bus, bus.bed, pitch, start + index * (suspense ? 0.18 : 0.34), 3.4, 0.06, "triangle", 0.13);
      });
      note(bus, bus.bed, chord[2] + 12, start + 2.45, 1.25, 0.04, "sine");
    };
    playChord();
    const timer = window.setInterval(playChord, 4200);
    return () => {
      window.clearInterval(timer);
      bus.bed.gain.setTargetAtTime(0, bus.context.currentTime, 0.08);
    };
  }, [effectivePhase, enabled]);

  useEffect(() => {
    const bus = audio.current;
    if (!bus || !enabled) return;
    const key = effectivePhase === "countdown" ? `countdown:${remainingSeconds}`
      : effectivePhase === "reveal" ? `reveal:${activeRank}` : effectivePhase;
    if (key === lastCue.current) return;
    lastCue.current = key;
    const start = bus.context.currentTime + 0.025;
    if (effectivePhase === "countdown") {
      note(bus, bus.cue, remainingSeconds <= 3 ? 76 : 64, start, 0.19, 0.16, "triangle", 0.015);
    } else if (effectivePhase === "reveal" || effectivePhase === "results") {
      const melody = effectivePhase === "results" ? [60, 67, 72, 76, 79, 84]
        : activeRank === 1 ? [55, 60, 64, 72, 79] : [57, 64, 69, 72];
      note(bus, bus.cue, 48, start, 1.7, 0.18, "sine", 0.05);
      melody.forEach((pitch, index) => note(bus, bus.cue, pitch, start + index * 0.105, 1.45, 0.10, "triangle"));
    }
  }, [effectivePhase, activeRank, remainingSeconds, enabled]);

  return { enabled, toggleAudio };
}
