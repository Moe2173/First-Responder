export interface OfflineStep {
  speak: string;
  display: string;
}

export interface OfflineProtocol {
  id: string;
  name: string;
  icon: string;
  color: string;
  steps: OfflineStep[];
  loopFromIndex?: number; // CPR loops back to this step when steps run out
}

export const OFFLINE_PROTOCOLS: OfflineProtocol[] = [
  {
    id: 'cpr',
    name: 'Cardiac Arrest / CPR',
    icon: 'heart',
    color: '#ff3b30',
    loopFromIndex: 3,
    steps: [
      {
        speak: 'Call 911 right now if you have not already. Tell them the address and that the person is not breathing.',
        display: 'Call 911 — give your address',
      },
      {
        speak: 'Lay the person flat on their back on a firm surface. Tilt their head back and look for chest rise for 10 seconds. If they are not breathing, start CPR.',
        display: 'Lay flat — check for breathing (10 sec)',
      },
      {
        speak: 'Kneel beside them. Place the heel of your hand on the center of their chest, between the nipples. Put your other hand on top and interlace your fingers.',
        display: 'Place hands on center of chest',
      },
      {
        speak: 'Push hard and fast. Press down at least 2 inches. Let the chest fully rise after each compression. Do not stop.',
        display: 'Push hard and fast — 2 inches deep',
      },
      {
        speak: '30 compressions. Push hard, push fast. Keep the rhythm. 1, 2, 3, keep going, do not stop.',
        display: '30 compressions — do not stop',
      },
      {
        speak: 'Now give 2 rescue breaths. Tilt the head back, lift the chin. Seal your mouth over theirs. Breathe in for 1 second until you see the chest rise. Do it twice.',
        display: 'Give 2 rescue breaths — tilt head back, lift chin',
      },
      {
        speak: 'Back to compressions immediately. Push hard and fast. 30 compressions. Do not stop.',
        display: 'Resume 30 compressions — push hard and fast',
      },
      {
        speak: '2 more rescue breaths. Tilt head back, lift chin, seal lips, breathe in. Twice.',
        display: '2 more rescue breaths',
      },
      {
        speak: 'Keep going. You are doing the right thing. Continue 30 compressions then 2 breaths. Do not stop until paramedics take over.',
        display: 'Continue CPR — do not stop',
      },
    ],
  },
  {
    id: 'choking',
    name: 'Choking',
    icon: 'alert-circle',
    color: '#ff9f0a',
    steps: [
      {
        speak: 'Ask them if they can speak or cough. If they can cough, encourage them to keep coughing. Do not interfere.',
        display: 'Can they cough or speak? Encourage coughing.',
      },
      {
        speak: 'If they cannot speak, cough, or breathe, act immediately. Stand behind them and wrap your arms around their waist.',
        display: 'Stand behind them — wrap arms around waist',
      },
      {
        speak: 'Make a fist with one hand. Place it thumb-side against their belly, just above the navel and well below the chest.',
        display: 'Fist above navel, below the chest',
      },
      {
        speak: 'Grab your fist with your other hand. Give 5 hard, sharp, upward thrusts. Repeat until the object comes out or they lose consciousness.',
        display: 'Give 5 sharp upward thrusts — repeat',
      },
      {
        speak: 'If they become unconscious, lower them carefully to the ground. Call 911 immediately. Begin CPR — before each rescue breath, look in the mouth and remove any visible object.',
        display: 'If unconscious — lower to ground, call 911, start CPR',
      },
    ],
  },
  {
    id: 'bleeding',
    name: 'Severe Bleeding',
    icon: 'water',
    color: '#ff453a',
    steps: [
      {
        speak: 'Call 911 immediately.',
        display: 'Call 911',
      },
      {
        speak: 'Apply firm, direct pressure to the wound using a cloth, shirt, or bandage. Press hard and do not let go. Do not remove the material.',
        display: 'Press hard on wound — do not release',
      },
      {
        speak: 'If blood soaks through, add more material on top. Do not remove the first layer. Keep pressing hard.',
        display: 'Add more material on top — keep pressing',
      },
      {
        speak: 'If the wound is on an arm or leg and bleeding will not stop, apply a tourniquet 2 to 3 inches above the wound. Tighten it until the bleeding stops. Write down the exact time you applied it.',
        display: 'Tourniquet 2–3 inches above wound — note the time',
      },
      {
        speak: 'Keep the person still and lying down. Do not give food or water. Keep them warm with a blanket or coat. Stay with them until help arrives.',
        display: 'Keep still and warm — stay with them',
      },
    ],
  },
  {
    id: 'seizure',
    name: 'Seizure',
    icon: 'flash',
    color: '#bf5af2',
    steps: [
      {
        speak: 'Do not hold them down and do not put anything in their mouth. Clear the area of anything that could hurt them.',
        display: 'Clear the area — do not restrain them',
      },
      {
        speak: 'Time the seizure now. If it lasts more than 5 minutes, or if they stop breathing, call 911 immediately.',
        display: 'Time the seizure — call 911 if over 5 minutes',
      },
      {
        speak: 'After the seizure stops, roll them gently onto their side into the recovery position. Tilt their head back slightly to keep the airway open.',
        display: 'Recovery position — on their side after seizure',
      },
      {
        speak: 'Stay with them. They will likely be confused and exhausted. Talk to them calmly and reassure them. Call 911 if this is their first seizure, if they do not wake up within a few minutes, or if they are injured.',
        display: 'Stay with them — call 911 if first seizure or no recovery',
      },
    ],
  },
  {
    id: 'stroke',
    name: 'Stroke (FAST)',
    icon: 'medical',
    color: '#30d158',
    steps: [
      {
        speak: 'Check for stroke using FAST. Ask them to smile. Is one side of their face drooping?',
        display: 'Face — ask them to smile. One side drooping?',
      },
      {
        speak: 'Ask them to raise both arms. Does one arm drift down or feel weak?',
        display: 'Arms — do both arms stay up?',
      },
      {
        speak: 'Ask them to repeat a simple sentence. Is their speech slurred, strange, or hard to understand?',
        display: 'Speech — is it slurred or confused?',
      },
      {
        speak: 'If any of those signs are yes, call 911 immediately. Note the exact time the symptoms started — the doctors need this.',
        display: 'Call 911 now — note the time symptoms started',
      },
      {
        speak: 'Do not give food, water, or any medication. Keep them calm and still. Do not let them drive or walk alone. Stay with them until help arrives.',
        display: 'Keep calm and still — stay with them',
      },
    ],
  },
];
