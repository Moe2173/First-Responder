import { create } from 'zustand';
import type { LocationInfo } from '@/lib/location';

export type SessionPhase =
  | 'IDLE'
  | 'STARTING'
  | 'ASSESSING'
  | 'GATHERING'
  | 'PHOTO_NEEDED'
  | 'CALLING'
  | 'ON_CALL'
  | 'CPR_ACTIVE'
  | 'PARAMEDICS_ARRIVED'
  | 'PATIENT_RESPONSIVE';

export type SessionMessage = {
  role: 'user' | 'assistant';
  content: string;
};

interface SessionState {
  phase: SessionPhase;
  messages: SessionMessage[];
  situation: string | null;
  instructions: string[];
  location: LocationInfo | null;
  currentSpeak: string;
  isRecording: boolean;
  isProcessing: boolean;
  photoUri: string | null;
  isOffline: boolean;

  setPhase: (phase: SessionPhase) => void;
  addMessage: (msg: SessionMessage) => void;
  setSituation: (s: string) => void;
  setInstructions: (v: string[]) => void;
  setLocation: (v: LocationInfo) => void;
  setCurrentSpeak: (v: string) => void;
  setIsRecording: (v: boolean) => void;
  setIsProcessing: (v: boolean) => void;
  setPhotoUri: (v: string | null) => void;
  setIsOffline: (v: boolean) => void;
  reset: () => void;
}

const DEFAULTS: Pick<
  SessionState,
  | 'phase'
  | 'messages'
  | 'situation'
  | 'instructions'
  | 'location'
  | 'currentSpeak'
  | 'isRecording'
  | 'isProcessing'
  | 'photoUri'
  | 'isOffline'
> = {
  phase: 'IDLE',
  messages: [],
  situation: null,
  instructions: [],
  location: null,
  currentSpeak: '',
  isRecording: false,
  isProcessing: false,
  photoUri: null,
  isOffline: false,
};

export const useSessionStore = create<SessionState>((set) => ({
  ...DEFAULTS,
  setPhase: (phase) => set({ phase }),
  addMessage: (msg) => set((s) => ({ messages: [...s.messages, msg] })),
  setSituation: (situation) => set({ situation }),
  setInstructions: (instructions) => set({ instructions }),
  setLocation: (location) => set({ location }),
  setCurrentSpeak: (currentSpeak) => set({ currentSpeak }),
  setIsRecording: (isRecording) => set({ isRecording }),
  setIsProcessing: (isProcessing) => set({ isProcessing }),
  setPhotoUri: (photoUri) => set({ photoUri }),
  setIsOffline: (isOffline) => set({ isOffline }),
  reset: () => set(DEFAULTS),
}));
