# James’s Gravity

A showcase website for James A.’s science fair project: **how microgravity changes the way plants grow**, tested with a home-made Arduino clinostat.

Use it next to the trifold poster and the real clinostat. It has:

- an animated 3D hero with a working “Earth gravity” switch
- an orbit simulator (why the ISS is in free fall, not in zero gravity)
- a statolith simulator (how a root cell senses “down”, and why 10–15 RPM fools it)
- an interactive virtual twin of the prototype that runs the same numbers as the Arduino code, and can read the real one over USB
- an 80-hour, four-dish model of the experiment you can play, scrub and tweak
- spots for your real measurements and photos, a quiz, a QR code and a kiosk mode for the fair table

Built with TypeScript, Vite and Three.js. No backend.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open the address it prints (usually http://localhost:5173). Edits show up as soon as you save.

Other commands:

| Command | What it does |
| --- | --- |
| `npm run build` | Type-checks, then builds the site into `dist/` |
| `npm run preview` | Serves the built site |
| `npm test` | Runs the physics and plant-model tests |

## Put it online with Vercel

1. Push this repository to GitHub.
2. On [vercel.com](https://vercel.com), choose **Add New → Project** and import the repository.
3. Vercel reads `vercel.json`, so keep the defaults and press **Deploy**.

Every push to the main branch redeploys the site. After the first deploy, copy the address into `publicUrl` in `src/content.ts` so the QR code always points at it.

## Change the words

Every piece of text on the site is in **`src/content.ts`**: the abstract, question, hypothesis, materials, procedure, conclusion, future directions and quiz. Edit it and save.

## Add your measurements

When the experiment is done, fill in `measurements` in `src/content.ts`. One entry per dish:

```ts
export const measurements: DishMeasurement[] = [
  { dish: 1, label: 'Constant gravity', rootLengthsMm: [28, 31, 25, 30], rootAnglesDeg: [3, -5, 8, 0] },
  { dish: 3, label: 'Clinostat', rootLengthsMm: [22, 19, 26, 21], rootAnglesDeg: [70, -120, 15, 160] },
];
```

- `rootLengthsMm`: one number per seedling, in millimetres.
- `rootAnglesDeg` (optional): the direction each root tip points. 0 is straight toward the arrow on the dish, 90 is sideways to the right, −90 to the left, 180 straight up.

The Results section then shows a strip chart of lengths, a direction “rose” for each dish and a table. Until then it shows the model’s prediction, clearly labelled as a model.

## Add photos

1. Put the image files in `public/prototype/`.
2. List them in `src/content.ts`:

```ts
export const prototypePhotos: Photo[] = [
  { src: 'prototype/clinostat-front.jpg', caption: 'My finished clinostat', alt: 'Arduino clinostat holding a petri dish' },
];
```

Use `prototypePhotos` for the build and `resultPhotos` for the dishes. Keep photos under about 500 KB each so the page loads quickly on the fair Wi-Fi.

## Sources and thanks

The footer lists the pages behind the numbers on the site (NASA's microgravity explainer, the NASA Glenn drop tower, the Veggie fact sheet and the Arduino Servo reference). Add the books and websites you actually used for your poster to `sources` in `src/content.ts`, and write one line for `thanks` to credit the people who helped.

## The Arduino sketch

The code that runs the real clinostat is in `arduino/clinostat/clinostat.ino`. The website shows this same file in the Prototype section, so if you change it, the site updates too.

- Potentiometer middle pin → **A0**, outer pins → **5V** and **GND**.
- Servo signal → **pin 8**, servo power → **5V** and **GND**.
- It prints `pot=… us=… rpm=…` four times a second at 9600 baud.

If the speeds in the virtual twin don’t match your servo, change `RPM_AT_MAX` in the sketch and `SERVO.RPM_AT_MAX` in `src/physics/clinostat.ts` to the speed you measure at full knob. The **tap timer** in the Prototype section measures it for you: tap once each time the dish completes a turn.

### Connect the real clinostat

In Chrome or Edge on a laptop, plug the Arduino in over USB and press **Connect my real clinostat (USB)** in the Prototype section. The twin then follows the real knob. This needs the site to be opened over `https://` (Vercel) or `localhost`.

## At the fair

- **QR code**: the QR button (top right) shows a code visitors can scan to open the site on their phones.
- **Kiosk mode**: press **K** (or the screen button) to start an automatic tour that moves through the sections and runs the simulations. It pauses for 45 seconds whenever someone touches it. Press **Esc** to stop.

## How the simulations work

- `src/physics/gravity.ts`: inverse-square gravity and orbit maths (velocity-Verlet integration).
- `src/physics/clinostat.ts`: servo pulse and RPM maths that match the Arduino sketch, plus centrifugal force and the “averaged gravity” a turning dish feels.
- `src/physics/plantModel.ts`: a simple, seeded model of cress roots and shoots. Roots turn toward the “down” they sense, with random wobble. On a clinostat, “down” keeps turning, so the sensed signal averages out and roots wander.

The model is a teaching tool, not data. The site says so wherever it shows model results.
