# First Responder

**Emergency Guidance System** — a UI-only Expo React Native MVP.

A frontend prototype for a mobile emergency response app: clean, calm, and readable under stress. No backend, no AI, no sensors — all interactions are placeholders.

---

## Tech Stack

- **Expo** (managed workflow, SDK 52)
- **React Native** 0.76
- **TypeScript** (strict)
- **Expo Router** (file-based routing, typed routes)
- **NativeWind v4** (Tailwind CSS for React Native)
- **@expo/vector-icons** (Ionicons)
- **react-native-reanimated** (for the live-session pulse)

---

## Project structure

```
first-responder/
├── app/
│   ├── _layout.tsx              # Root stack + theming
│   ├── index.tsx                # Home screen
│   └── emergency/
│       ├── index.tsx            # Emergency type selection
│       └── session.tsx          # Live guidance session
├── components/
│   ├── EmergencyCard.tsx        # Reusable emergency tile
│   ├── Header.tsx               # Screen header with back nav
│   └── PrimaryButton.tsx        # Button (primary/secondary/critical/ghost)
├── global.css                   # Tailwind directives
├── tailwind.config.js           # Design tokens
├── babel.config.js              # NativeWind preset
├── metro.config.js              # NativeWind metro integration
├── app.json                     # Expo config (dark UI, scheme)
├── tsconfig.json                # Strict TS + path aliases
└── package.json
```

---

## Setup from scratch

```bash
# 1. Create the app
npx create-expo-app@latest first-responder
cd first-responder

# 2. Replace the generated files with the ones in this repo
#    (or copy this folder into place)

# 3. Install dependencies
npm install
npm install nativewind tailwindcss@^3.4.17
npm install @expo/vector-icons
npx expo install react-native-reanimated react-native-safe-area-context \
  react-native-screens react-native-gesture-handler expo-router \
  expo-linking expo-constants expo-status-bar expo-system-ui

# 4. Initialize Tailwind (already done — file is included)
npx tailwindcss init

# 5. Run it
npx expo start
```

> **Note on NativeWind v4:** the `babel.config.js`, `metro.config.js`, `global.css`, and `nativewind-env.d.ts` files in this repo are already configured. If you copy the source into a fresh project, keep all four.

---

## Design system

| Token | Value | Use |
|---|---|---|
| `bg.DEFAULT` | `#0b0b0f` | Screen background |
| `bg.elevated` | `#16161d` | Cards, inputs |
| `bg.card` | `#1c1c25` | Primary surface cards |
| `bg.overlay` | `#22222d` | Insets, hint blocks |
| `critical.DEFAULT` | `#ff3b30` | Emergency accent |
| `ink.DEFAULT` | `#ffffff` | Primary text |
| `ink.muted` | `#a1a1aa` | Secondary text |
| `ink.subtle` | `#6b6b75` | Eyebrow / labels |
| `ink.faint` | `#3f3f46` | Footnotes |
| `line` | `#2a2a35` | Borders |

**Typography**: System font, semantic scale (eyebrow 11–12px uppercase tracked, body 13–17px, headline 28–44px tight). All instruction copy in the live session is ≥16.5px with 24px line-height for legibility under stress.

**Motion**: Reanimated pulse on the live indicator only — restraint over decoration.

**Spacing**: Generous (24px screen gutter, 16–20px card padding, 12–16px stack gaps).

---

## Screens

**`/` — Home.** Concentric rings frame a critical-red core, communicating "this is the panic button." Two CTAs: primary critical "Start Emergency" and secondary "Learn Basic CPR".

**`/emergency` — Selection.** A persistent "Call 911 first" banner sits above five emergency cards (Cardiac Arrest, Choking, Severe Bleeding, Stroke, Seizure). Each card carries an icon, title, description, mnemonic tag, and step/time meta.

**`/emergency/session` — Live guidance.** Active state with pulsing indicator, step counter, live elapsed timer, segmented progress, large instruction block, and a sticky bottom bar with "Next step" and "Call 911". Repeat / Pause are secondary actions.

---

## What's wired vs stubbed

- ✅ Navigation between all three screens
- ✅ Step progression, timer, pause/resume, progress bar
- ✅ Params pass-through (selected emergency title + tag)
- ✅ All accessibility roles, labels, and hints
- ⛔ Call 911 → `console.log` only
- ⛔ Settings, Learn CPR → `console.log` only
- ⛔ No backend, no AI, no permissions

---

## Extending later

Drop-in points for the AI/voice phase:
- `app/emergency/session.tsx` → replace `STEPS` array with a script driven from a model
- `PrimaryButton` "Call 911" → wire to `Linking.openURL('tel:911')`
- Add `expo-speech` or a TTS provider to read out `currentStep.headline + detail`
- Add `expo-av` + speech recognition to listen for "next" / "repeat"
# First-Responder
