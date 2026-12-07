/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  ALL THE WORDS ON THE WEBSITE LIVE HERE.
 *  Edit this file to change text, add your measurements, or add prototype photos.
 *  (Save, and the dev server / Vercel rebuild picks it up.)
 * ─────────────────────────────────────────────────────────────────────────────
 */

export const site = {
  student: 'James A.',
  projectLabel: 'Science Fair Project',
  title: 'James’s Gravity',
  subtitle: 'How microgravity changes the way plants grow',
  /**
   * Optional: the public web address once deployed (e.g. 'https://my-project.vercel.app').
   * Used for the "scan to explore" QR code. Leave empty to use whatever address the page is opened on.
   */
  publicUrl: '',
};

/** One plain sentence under the title: what the project is, for someone who has 10 seconds. */
export const heroSummary =
  'I built an Arduino machine that slowly spins cress seeds so they can’t tell which way is down, like plants in space. Then I watched what their roots did.';

export const abstract =
  'Can humans grow food in space? Can we grow plants on the Moon or on a space station? This is an important question to answer as humans look to expand our existence to the Moon, Mars, and beyond. In this science project I built a clinostat, a device that can simulate microgravity right here on Earth, and used it to explore the effects of microgravity on plant growth.';

export const question = 'How does microgravity affect the growth of plants compared with normal gravity?';

/**
 * NOTE: the hypothesis slide in the original PDF described the "conservative control hypothesis",
 * which is about how the brain slows down human movement in microgravity, not about plants.
 * This plant version matches the question and the experiment. Change it if you like.
 */
export const hypothesis = {
  ifThen:
    'If cress seeds sprout on a clinostat that keeps slowly turning them, then their roots will grow in mixed, random directions instead of straight down like the seeds in normal gravity.',
  because:
    'Root tips sense gravity with tiny starch grains called statoliths, which sink toward “down” like sand in a snow globe. On a clinostat, “down” keeps changing, so the statoliths never settle and the plant can’t tell which way to grow.',
  predictions: [
    { dish: 1, label: 'Constant gravity', text: 'Roots grow straight down toward the arrow.' },
    { dish: 2, label: 'Rotated 90°', text: 'Roots make an L-shaped bend to follow the new “down”.' },
    { dish: 3, label: 'Clinostat', text: 'Roots wander in random directions.' },
  ],
};

export const background = {
  definition:
    'Microgravity is an environment where the apparent weight of an object is nearly zero because it is in a state of continuous free fall.',
  facts: [
    {
      title: 'Not true zero gravity',
      body: 'Gravity still exists in space. At the altitude of the International Space Station (about 250 miles, or 400 km, up) Earth’s pull is still about 90% as strong as it is on the ground.',
      icon: 'gravity',
    },
    {
      title: 'Free-fall mechanics',
      body: 'An orbiting spacecraft, its crew and everything inside it fall toward Earth at exactly the same rate. Because they also travel sideways at about 17,500 mph (28,000 km/h), they keep “missing” Earth, which makes a never-ending free fall.',
      icon: 'orbit',
    },
    {
      title: 'Faking it on Earth',
      body: 'Scientists study microgravity on Earth with drop towers, parabolic airplane flights (20 to 25 seconds of weightlessness at a time) and free-fall rides. For plants, they also use clinostats, which slowly turn the plant so gravity’s pull averages out.',
      icon: 'earth',
    },
    {
      title: 'How plants feel gravity',
      body: 'This is called gravitropism. Cells in the root cap hold heavy starch grains (statoliths). Where they settle tells the root which way is down, so roots grow down and shoots grow up.',
      icon: 'root',
    },
  ],
};

export interface MaterialItem {
  name: string;
  note?: string;
}
export interface MaterialGroup {
  group: string;
  icon: 'chip' | 'sprout' | 'tools';
  items: MaterialItem[];
  /** Parts that came in the kit but the clinostat doesn't use. Shown folded away. */
  spare?: MaterialItem[];
}

export const materials: MaterialGroup[] = [
  {
    group: 'Electronics',
    icon: 'chip',
    items: [
      { name: 'Arduino Uno–compatible board', note: 'the brain' },
      { name: 'Continuous-rotation (360°) servo motor', note: 'turns the dish' },
      { name: 'Potentiometer, 10 kΩ', note: 'speed knob' },
      { name: 'Breadboard', note: 'no soldering' },
      { name: 'Jumper wires, male–male, assorted', note: 'board to breadboard' },
      { name: 'Jumper wires, male–female, assorted', note: 'to pin headers' },
      { name: 'USB cable', note: 'uploads the code' },
      { name: 'Battery and connector', note: 'runs it off the laptop' },
    ],
    spare: [
      { name: 'Resistor, 10 kΩ, ¼ watt' },
      { name: 'Resistor, 470 Ω, ¼ watt' },
      { name: 'LED' },
      { name: 'Pushbutton switch' },
      { name: 'Slide switch (SPDT)' },
      { name: 'Ultrasonic distance sensor' },
    ],
  },
  {
    group: 'Growing the seeds',
    icon: 'sprout',
    items: [
      { name: 'Cress seeds', note: '9 per dish' },
      { name: '4 petri dishes' },
      { name: 'Agar-agar powder', note: '1.5 g' },
      { name: 'Tap water', note: '100 mL' },
      { name: 'Light source', note: 'window or grow light' },
    ],
  },
  {
    group: 'Tools & supplies',
    icon: 'tools',
    items: [
      { name: 'Tweezers' },
      { name: 'Tape' },
      { name: 'Double-sided foam tape' },
      { name: 'Marker', note: 'for arrows and labels' },
      { name: 'Support stand', note: 'wood or cardboard' },
      { name: 'Ruler', note: 'to measure roots' },
    ],
  },
];

export interface ProcedureStep {
  title: string;
  text: string;
}
export interface ProcedurePhase {
  phase: string;
  title: string;
  icon: 'circuit' | 'dish' | 'experiment';
  steps: ProcedureStep[];
}

export const procedure: ProcedurePhase[] = [
  {
    phase: 'Step 1',
    title: 'Build the Arduino clinostat circuit',
    icon: 'circuit',
    steps: [
      {
        title: 'Connect power',
        text: 'Plug the Arduino’s 5V pin into the positive (+) power rail of the breadboard, and the GND pin into the negative (−) rail.',
      },
      {
        title: 'Wire the potentiometer',
        text: 'Place a potentiometer on the breadboard. Wire one outer pin to 5V, the other outer pin to GND, and the middle pin to the A0 analog input pin.',
      },
      {
        title: 'Wire the servo motor',
        text: 'Connect a continuous-rotation (360°) servo: orange (signal) → Arduino pin 8, red (power) → breadboard 5V, brown/black (ground) → breadboard GND.',
      },
      {
        title: 'Upload the code',
        text: 'Connect the Arduino to the computer and upload the clinostat code. It turns the potentiometer’s position into motor speed.',
      },
      {
        title: 'Mount the motor',
        text: 'Press the plastic servo horn onto the motor shaft and mount the motor horizontally on a support stand (wood or cardboard) high enough to clear a petri dish.',
      },
    ],
  },
  {
    phase: 'Step 2',
    title: 'Prepare the seed petri dishes',
    icon: 'dish',
    steps: [
      {
        title: 'Mix and boil agar',
        text: 'Mix 1.5 g of agar-agar powder into 100 mL of tap water. Boil for 1–2 minutes until completely clear, then let it cool for 5 minutes.',
      },
      { title: 'Pour the dishes', text: 'Fill 4 petri dishes about halfway with the agar and let them cool until solid.' },
      {
        title: 'Label the backs',
        text: 'Draw an arrow pointing “down” on the back of each dish. Label them: 1. Constant gravity, 2. Rotated 90 degrees, 3. Clinostat, 4. Extra.',
      },
      {
        title: 'Plant the seeds',
        text: 'Use tweezers to push 9 cress seeds partly into the agar, with the micropyle (the tiny split point on the seed) facing down in the direction of the arrow.',
      },
      { title: 'Secure the lids', text: 'Tape the lids on with just a few pieces of tape so the seeds can still breathe.' },
    ],
  },
  {
    phase: 'Step 3',
    title: 'Run the microgravity experiment',
    icon: 'experiment',
    steps: [
      {
        title: 'Set up the controls',
        text: 'Stick dishes #1 and #2 upright on a wall or block with double-sided foam tape, arrows pointing straight down.',
      },
      {
        title: 'Set up the clinostat',
        text: 'Center dish #3 on the servo horn with double-sided tape. Turn on the motor and use the potentiometer to set a slow 10–15 RPM.',
      },
      {
        title: 'Use even light',
        text: 'Make sure all dishes face the same light source (a window or grow light) so phototropism doesn’t skew the results.',
      },
      { title: 'Watch them germinate', text: 'Once roots start to appear, check the growth every hour and take photos.' },
      {
        title: 'Rotate the variable',
        text: 'When the roots in the normal dishes reach about 1 cm, turn dish #2 by 90° so its arrow points sideways. Draw a new arrow for the new “down”.',
      },
      {
        title: 'Measure and compare',
        text: 'When roots are a few centimeters long, stop. Measure and compare root length and growth direction across the constant-gravity, 90°-turned and clinostat dishes.',
      },
    ],
  },
];

/* ───────────────────────────── RESULTS ───────────────────────────── */

export const observations = ['The plant has grown really big.'];

/**
 * YOUR MEASUREMENTS. Leave empty until you have real numbers; the charts appear automatically.
 *
 * rootLengthsMm  – one number per seedling, in millimetres
 * rootAnglesDeg  – optional, one per seedling: direction the root tip points,
 *                  0 = straight toward the arrow ("down"), 90 = sideways to the right,
 *                  -90 = sideways to the left, 180 = straight up.
 *
 * Example:
 *   { dish: 1, label: 'Constant gravity', rootLengthsMm: [28, 31, 25, 30], rootAnglesDeg: [3, -5, 8, 0] },
 */
export interface DishMeasurement {
  dish: 1 | 2 | 3 | 4;
  label: string;
  rootLengthsMm: number[];
  rootAnglesDeg?: number[];
  notes?: string;
}

export const measurements: DishMeasurement[] = [];

/**
 * PHOTOS OF THE REAL PROTOTYPE / DISHES.
 * Put image files in the `public/prototype/` folder, then list them here, e.g.
 *   { src: 'prototype/clinostat-front.jpg', caption: 'My finished clinostat', alt: 'Arduino clinostat with a petri dish' },
 */
export interface Photo {
  src: string;
  caption: string;
  alt: string;
}

export const prototypePhotos: Photo[] = [];

export interface Source {
  title: string;
  by: string;
  url: string;
}

/**
 * Where the facts on this site come from, shown in the footer. These back up the numbers used
 * on the page (90% gravity at the ISS, 17,500 mph, the 5-second drop tower, Veggie, the servo
 * pulses). Add the books and pages you actually read for your poster.
 */
export const sources: Source[] = [
  {
    title: 'What Is Microgravity? (Grades 5–8)',
    by: 'NASA',
    url: 'https://www.nasa.gov/learning-resources/for-kids-and-students/what-is-microgravity-grades-5-8/',
  },
  {
    title: 'Zero Gravity Research Facility (5.18-second drop tower)',
    by: 'NASA Glenn Research Center',
    url: 'https://www.nasa.gov/centers-and-facilities/glenn/zero-gravity-research-facility/',
  },
  {
    title: 'Veggie: Vegetable Production System fact sheet',
    by: 'NASA',
    url: 'https://www.nasa.gov/wp-content/uploads/2019/04/veggie_fact_sheet_508.pdf',
  },
  {
    title: 'Servo library reference',
    by: 'Arduino',
    url: 'https://www.arduino.cc/reference/en/libraries/servo/',
  },
];

/** OPTIONAL: one line thanking the people who helped, e.g. 'Thanks to Ms. Smith for the agar.' */
export const thanks = '';
export const resultPhotos: Photo[] = [];

/* ───────────────────────────── CONCLUSION ───────────────────────────── */

/**
 * The finding, in one or two sentences. {still}, {turned} and {clino} are filled in with the
 * model's numbers (percent of roots pointing the same way). Once you have real measurements,
 * rewrite this with your own numbers.
 */
export const finding = {
  headline: 'What my model suggests so far',
  text: 'In normal gravity, {still}% of the roots pointed the same way. On the clinostat, only {clino}% did: the roots wandered in every direction. The dish turned 90° bent its roots into an L to follow the new “down”.',
  caveat: 'The model uses the same rules as my hypothesis, so it can only show what to expect. My real dishes are the real test, and I’m measuring them the same way.',
};

/** Why it matters: four short points from my poster's conclusion. */
export const takeaways = [
  { title: 'Gravity steers growth', text: 'Without a steady “down”, roots lose their main guide.' },
  { title: 'Other cues take over', text: 'Light and touch matter more when gravity can’t be felt.' },
  { title: 'Adaptations matter', text: 'Odd root and shoot growth can change how plants take up nutrients.' },
  { title: 'Food for deep space', text: 'Understanding this helps feed crews on long missions.' },
];

/* ───────────────────────────── FUTURE ───────────────────────────── */

export const futureDirections = {
  summary: 'What I would test next, and where real microgravity research is heading.',
  /** Heading above the four cards. */
  fieldTitle: 'Where microgravity research is heading',
  cards: [
    {
      title: 'Commercial space stations',
      text: 'The ISS is planned to retire around 2030. Private companies are designing new stations where experiments like this can keep going.',
      icon: 'station',
    },
    {
      title: 'High-value biotechnology',
      text: 'In microgravity, protein crystals can grow bigger and more orderly, which helps scientists study diseases and design medicines.',
      icon: 'dna',
    },
    {
      title: 'Space-based industrial production',
      text: 'Some materials, like special optical fibers and crystals, may be made with fewer defects when gravity isn’t pulling on them.',
      icon: 'factory',
    },
    {
      title: 'Farming beyond Earth',
      text: 'Astronauts on the ISS have already grown and eaten lettuce grown in NASA’s Veggie plant chamber. Trips to the Moon and Mars will need food grown on board.',
      icon: 'sprout',
    },
  ],
  nextExperiments: [
    'Run the clinostat at several speeds (5, 10, 15, 30 RPM) and compare the roots.',
    'Try other seeds such as radish, lettuce or mustard.',
    'Shine light from one side to see whether light can replace gravity as a guide.',
    'Repeat each dish 3 times so the results are more reliable.',
  ],
};

/* ───────────────────────────── QUIZ ───────────────────────────── */

export interface QuizQuestion {
  q: string;
  options: string[];
  answer: number;
  why: string;
  /** a few words naming what the question is about, used in the score recap */
  topic: string;
  /** where on the page the answer is explained */
  see: { id: string; label: string };
}

export const quiz: QuizQuestion[] = [
  {
    q: 'At the space station’s height (about 400 km up), how strong is Earth’s gravity compared with on the ground?',
    options: ['0%, there is no gravity in space', 'About 10%', 'About 90%', 'Twice as strong'],
    answer: 2,
    why: 'Gravity only fades slowly with distance. The ISS is close enough that it still feels about 90% of Earth’s pull.',
    topic: 'Gravity at the space station',
    see: { id: 'research', label: 'Research' },
  },
  {
    q: 'So why do astronauts float?',
    options: [
      'Space has no air to hold them down',
      'Magnets in the station cancel gravity',
      'Their space suits make them weightless',
      'They fall around Earth with the station',
    ],
    answer: 3,
    why: 'Everything aboard falls at the same rate. Because they also move sideways so fast, they keep missing Earth: a never-ending free fall.',
    topic: 'Why astronauts float',
    see: { id: 'research', label: 'Research' },
  },
  {
    q: 'How does a root know which way is down?',
    options: [
      'It grows toward the darkest spot',
      'Starch grains sink inside its tip cells',
      'It follows the wettest part of the soil',
      'It has no way to tell at all',
    ],
    answer: 1,
    why: 'Those starch grains are called statoliths. They sink toward gravity, like sand in a snow globe, and where they settle tells the root which way is down.',
    topic: 'How roots sense “down”',
    see: { id: 'clinostat', label: 'Clinostat' },
  },
  {
    q: 'What does a clinostat do?',
    options: [
      'Keeps turning so “down” never stays put',
      'Takes gravity away from the plant completely',
      'Speeds up growth with an electric current',
      'Measures how long the roots have grown',
    ],
    answer: 0,
    why: 'Gravity is still there, but its direction keeps changing from the plant’s point of view, so the plant can’t sense a steady “down”.',
    topic: 'What a clinostat does',
    see: { id: 'clinostat', label: 'Clinostat' },
  },
  {
    q: 'Why spin the clinostat slowly (10–15 RPM) instead of really fast?',
    options: [
      'The motor would overheat and burn out',
      'Plants get dizzy and stop growing',
      'Fast spinning makes its own fake gravity',
      'Slow or fast spinning gives the same result',
    ],
    answer: 2,
    why: 'Spinning fast pushes things outward from the centre. At 12 RPM that push is under 1% of Earth’s gravity; at 120 RPM it is over 70%.',
    topic: 'Why the clinostat spins slowly',
    see: { id: 'clinostat', label: 'Clinostat' },
  },
];
