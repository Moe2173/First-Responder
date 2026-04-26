import { create } from 'zustand';
import { getFlow, type EmergencyFlow } from '@/lib/flows';

interface EmergencyState {
  activeType: string | null;
  flow: EmergencyFlow | null;
  stepIndex: number;
  isActive: boolean;
  elapsed: number;
  paused: boolean;

  startSession: (type: string) => void;
  nextStep: () => void;
  repeatStep: () => void;
  resetSession: () => void;
  setPaused: (paused: boolean) => void;
  tickElapsed: () => void;
}

export const useEmergencyStore = create<EmergencyState>((set, get) => ({
  activeType: null,
  flow: null,
  stepIndex: 0,
  isActive: false,
  elapsed: 0,
  paused: false,

  startSession: (type) => {
    const flow = getFlow(type);
    set({ activeType: type, flow, stepIndex: 0, isActive: true, elapsed: 0, paused: false });
  },

  nextStep: () => {
    const { flow, stepIndex } = get();
    if (!flow || stepIndex >= flow.steps.length - 1) return;
    set({ stepIndex: stepIndex + 1 });
  },

  // No store state change needed — caller handles TTS replay
  repeatStep: () => {},

  resetSession: () =>
    set({ activeType: null, flow: null, stepIndex: 0, isActive: false, elapsed: 0, paused: false }),

  setPaused: (paused) => set({ paused }),

  tickElapsed: () => set((s) => ({ elapsed: s.elapsed + 1 })),
}));
