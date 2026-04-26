import { useCallback, useRef, useState } from 'react';
import { Alert, Linking } from 'react-native';

export type CallState = 'idle' | 'dialing' | 'active' | 'failed';

const EMERGENCY_NUMBER = '8628884129';

/**
 * Manages the emergency call lifecycle.
 *
 * - initiateCall(): dials, generates dispatcher script, handles failure.
 * - script: what the user should say when the dispatcher picks up.
 * - callState: tracks progress.
 *
 * NOTE: Routing TTS audio into the phone call is not possible in Expo
 * without native OS-level audio routing modules. The dispatcher script
 * is shown on screen and spoken aloud BEFORE the call connects, so the
 * user can relay it verbally to the dispatcher.
 */
export function useEmergencyCall() {
  const [callState, setCallState] = useState<CallState>('idle');
  const [script,    setScript]    = useState('');
  const calledRef = useRef(false);

  const initiateCall = useCallback(async (situation: string, location: string) => {
    if (calledRef.current) return; // only call once per session
    calledRef.current = true;

    const dispatcherLine = `"${situation}. Location: ${location}. A bystander is performing CPR. Please hurry."`;
    setScript(dispatcherLine);
    setCallState('dialing');

    try {
      const canCall = await Linking.canOpenURL(`tel:${EMERGENCY_NUMBER}`);
      if (!canCall) throw new Error('Device cannot place calls');
      await Linking.openURL(`tel:${EMERGENCY_NUMBER}`);
      setCallState('active');
    } catch {
      setCallState('failed');
      Alert.alert(
        'Call Could Not Connect',
        `Please call emergency services manually and say:\n\n${dispatcherLine}`,
        [{ text: 'OK' }],
      );
    }
  }, []);

  const reset = useCallback(() => {
    calledRef.current = false;
    setCallState('idle');
    setScript('');
  }, []);

  return { callState, script, initiateCall, reset };
}
