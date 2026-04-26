export type FlowStep = {
  id: string;
  headline: string;
  detail: string;
  hint?: string;
  duration?: number; // countdown seconds; triggers auto-advance when it reaches 0
};

export type EmergencyFlow = {
  type: string;
  label: string;
  steps: FlowStep[];
};

export const FLOWS: Record<string, EmergencyFlow> = {
  cardiac: {
    type: 'cardiac',
    label: 'Cardiac Arrest',
    steps: [
      {
        id: 'cardiac-1',
        headline: 'Check responsiveness.',
        detail:
          'Tap the person firmly on the shoulder and shout "Are you OK?" Look for any movement, sound, or breathing.',
        hint: 'No response? Move to the next step immediately.',
      },
      {
        id: 'cardiac-2',
        headline: 'Call for help.',
        detail:
          'Tell someone nearby to call 911 and find an AED. If alone, put your phone on speaker and dial now.',
        hint: 'Stay on the line with the dispatcher.',
      },
      {
        id: 'cardiac-3',
        headline: 'Begin chest compressions.',
        detail:
          'Place the heel of your hand on the center of the chest. Push hard and fast — 2 inches deep, 100–120 times per minute.',
        duration: 120,
        hint: 'Allow the chest to fully recoil between each compression.',
      },
      {
        id: 'cardiac-4',
        headline: 'Continue at 30:2.',
        detail:
          'After every 30 compressions, give 2 rescue breaths if you are trained. Otherwise continue compressions only.',
        hint: 'Do not stop until help arrives or an AED is ready.',
      },
      {
        id: 'cardiac-5',
        headline: 'Use an AED if available.',
        detail:
          'Turn it on and follow the voice prompts exactly. Resume compressions immediately after any shock is delivered.',
      },
    ],
  },

  choking: {
    type: 'choking',
    label: 'Choking',
    steps: [
      {
        id: 'choking-1',
        headline: 'Confirm the airway is blocked.',
        detail:
          'Ask "Are you choking?" If they cannot speak, cough forcefully, or breathe, act immediately.',
        hint: 'A person who can speak or cough strongly may not need the Heimlich.',
      },
      {
        id: 'choking-2',
        headline: 'Give 5 back blows.',
        detail:
          'Lean them forward and support their chest with one hand. Strike firmly between the shoulder blades 5 times with the heel of your other hand.',
      },
      {
        id: 'choking-3',
        headline: 'Give 5 abdominal thrusts.',
        detail:
          'Stand behind them. Make a fist just above the navel and grab it with your other hand. Pull sharply inward and upward 5 times.',
        hint: 'Alternate 5 back blows and 5 thrusts until the object clears.',
      },
      {
        id: 'choking-4',
        headline: 'If unresponsive, start CPR.',
        detail:
          'Lay them down and begin chest compressions. Before each rescue breath, look in the mouth and remove any visible object.',
      },
    ],
  },

  bleeding: {
    type: 'bleeding',
    label: 'Severe Bleeding',
    steps: [
      {
        id: 'bleeding-1',
        headline: 'Apply direct pressure.',
        detail:
          'Press a clean cloth or bandage firmly against the wound with both hands. Do not remove it — add more material on top if it soaks through.',
        hint: 'Use gloves if available to protect yourself.',
      },
      {
        id: 'bleeding-2',
        headline: 'Elevate and hold pressure.',
        detail:
          'Raise the injured limb above heart level if possible. Maintain firm, steady pressure without releasing.',
        duration: 600,
        hint: 'Do not lift the cloth to check — this disrupts clotting.',
      },
      {
        id: 'bleeding-3',
        headline: 'Apply a tourniquet if needed.',
        detail:
          'For limb bleeding that will not stop: apply a tourniquet 2–3 inches above the wound. Tighten until bleeding stops and note the exact time.',
        hint: "Write the application time on the person's skin if possible.",
      },
    ],
  },

  stroke: {
    type: 'stroke',
    label: 'Stroke',
    steps: [
      {
        id: 'stroke-1',
        headline: 'Face — ask them to smile.',
        detail:
          'Look for drooping on one side or an uneven smile. Facial asymmetry is a key stroke warning sign.',
        hint: 'F in F.A.S.T. — Face drooping.',
      },
      {
        id: 'stroke-2',
        headline: 'Arms — ask them to raise both.',
        detail:
          'Does one arm drift downward or feel weak? Inability to raise both arms equally is a warning sign.',
        hint: 'A in F.A.S.T. — Arm weakness.',
      },
      {
        id: 'stroke-3',
        headline: 'Speech — ask them to repeat a phrase.',
        detail:
          'Is their speech slurred or hard to understand? Ask them to say "The sky is blue." Listen carefully.',
        hint: 'S in F.A.S.T. — Speech difficulty.',
      },
      {
        id: 'stroke-4',
        headline: 'Time — call 911 now.',
        detail:
          'If any F.A.S.T. sign is present, call 911 immediately. Note the exact time symptoms began — this is critical for treatment decisions.',
        hint: 'Every minute without treatment = approximately 2 million brain cells lost.',
      },
    ],
  },

  seizure: {
    type: 'seizure',
    label: 'Seizure',
    steps: [
      {
        id: 'seizure-1',
        headline: 'Protect from injury.',
        detail:
          'Clear hard or sharp objects away. Gently guide them to the ground if standing. Cushion their head with something soft.',
        hint: 'Do NOT restrain them or put anything in their mouth.',
      },
      {
        id: 'seizure-2',
        headline: 'Time the seizure.',
        detail:
          'Start timing now. A seizure lasting more than 5 minutes requires an immediate 911 call if not already made.',
        duration: 300,
        hint: 'Call 911 if seizure lasts over 5 minutes or they do not regain consciousness.',
      },
      {
        id: 'seizure-3',
        headline: 'Recovery position.',
        detail:
          'When movements stop, gently turn them onto their side. Stay with them, speak calmly, and monitor until fully conscious.',
        hint: 'Confusion and fatigue after a seizure is normal. Keep them safe and calm.',
      },
    ],
  },
};

export function getFlow(type: string): EmergencyFlow | null {
  return FLOWS[type] ?? null;
}
