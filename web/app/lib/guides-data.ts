export interface GuideSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface GuideArticle {
  slug: string;
  title: string;
  hindiSubtitle?: string;
  description: string;
  category: "Resonance & Pitch" | "Hindi Diction" | "Clarity & Confidence" | "Auditions & Stage" | "Vocal Stamina" | "Breath Control";
  readMinutes: number;
  updatedAt: string;
  toolLink: { to: string; label: string };
  sections: GuideSection[];
  faqs: { q: string; a: string }[];
}

export const GUIDES: GuideArticle[] = [
  {
    slug: "deep-voice-naturally",
    title: "How to Build a Deeper, Resonant Voice Naturally (Without Straining Your Throat)",
    hindiSubtitle: "आवाज़ को स्वाभाविक रूप से भारी, गहरी और दमदार कैसे बनाएं",
    description:
      "Learn the real vocal acoustics behind chest resonance (Kharaj), why forcing your chin down damages your voice, and a safe daily framework to lower speaking tension.",
    category: "Resonance & Pitch",
    readMinutes: 5,
    updatedAt: "2026-12-20",
    toolLink: { to: "/tools/voice-pitch", label: "Measure your current Pitch (Hz) & Kharaj floor →" },
    sections: [
      {
        heading: "Why forcing a 'fake deep voice' backfires",
        paragraphs: [
          "Most people trying to sound deeper push their chin down, squeeze the throat muscles, and drop into vocal fry. Within 10 minutes, the voice feels tired, flat, and muffled — and listeners subconsciously sense the tension.",
          "True vocal depth is acoustic resonance, not muscle force. When your jaw drops, your throat stays open (like the start of a quiet yawn), and breath rises steadily from your diaphragm, your natural lower harmonics amplify cleanly in the chest and vocal tract.",
        ],
      },
      {
        heading: "The 3 pillars of natural Kharaj & chest resonance",
        paragraphs: [
          "Both Hindustani classical voice training (Kharaj ka Riyaz) and modern Speech-Language Pathology agree on three habits that unlock your lowest effortless register:",
        ],
        bullets: [
          "Slow nasal-to-belly breathing first: lowering nervous-system tension releases the constrictor muscles around your larynx before you make a single sound.",
          "Gentle closed-lip humming (Bhramari / Um-Hum): builds forward mask and chest vibration without slamming the vocal folds together.",
          "Morning low-register grounding: vocal folds are slightly thicker and more relaxed after sleep; 3–5 minutes of gentle, unforced low humming builds steady resonance safely.",
        ],
      },
      {
        heading: "Track Hz objectively instead of guessing",
        paragraphs: [
          "Because bone conduction makes your voice sound deeper inside your own head than it sounds to others, objective measurement matters. Check your baseline median pitch (Hz) and deepest clean note today, then compare after 14 and 30 days of 10-minute daily practice.",
        ],
      },
    ],
    faqs: [
      {
        q: "How long does it take to notice a deeper, steadier speaking voice?",
        a: "Most daily practitioners hear steadier resonance and less morning crackle within 14 days, and noticeably richer chest carry after 30–90 days of consistent 10–15 minute practice.",
      },
      {
        q: "Can women also train deeper chest resonance?",
        a: "Yes. Resonance training does not make a voice artificially masculine — it removes thin, nasal or throat-tight tension so an alto or soprano voice sounds warm, grounded, and authoritative.",
      },
    ],
  },
  {
    slug: "hindi-nuqta-pronunciation-guide",
    title: "Hindi Nuqta (क़ ख़ ग़ ज़ फ़) & श-ष-स Clarity Guide for Actors & Voice Artists",
    hindiSubtitle: "नुक़्ता, श-ष-स और स्पष्ट हिंदी उच्चारण की संपूर्ण गाइड",
    description:
      "Master the exact tongue and lip positions for Urdu-Hindi Nuqta consonants (z/f/kh/gh/q) and the three sibilants (श, ष, स) for auditions, dubbing, and podcasts.",
    category: "Hindi Diction",
    readMinutes: 6,
    updatedAt: "2026-12-20",
    toolLink: { to: "/voice-check", label: "Test your Hindi pronunciation with our Voice Checker →" },
    sections: [
      {
        heading: "Why Nuqta precision separates pros from amateurs",
        paragraphs: [
          "In Hindi theatre, cinema, news anchoring, and dubbing, swapping ज़ (za) with ज (ja) or फ़ (fa) with फ (pha) immediately breaks character immersion — changing 'ज़माना' (era) into 'जमाना' (to freeze) or 'फ़न' (art) into 'फन' (snake hood).",
        ],
        bullets: [
          "फ़ (f) vs फ (ph): फ़ uses upper teeth lightly touching the lower lip (labiodental), whereas फ pops both lips together with a burst of air (bilabial aspirated).",
          "ज़ (z) vs ज (j): ज़ vibrates smoothly with the tongue tip near the upper gum ridge without stopping airflow; ज briefly stops airflow against the palate.",
          "ख़ (kh) vs ख (khh): ख़ creates gentle friction at the back soft palate (velar fricative), while ख is an aspirated stop.",
        ],
      },
      {
        heading: "Separating श (sha), ष (retroflex sha), and स (sa)",
        paragraphs: [
          "Collapsing श into स ('शहर' sounding like 'सहर') is one of the most common clarity blockers across North and Central India. For स, keep the tongue tip flat behind the lower teeth; for श, raise the blade of the tongue toward the hard palate with slightly rounded lips.",
        ],
      },
      {
        heading: "Practice slow before speeding up",
        paragraphs: [
          "Your tongue builds motor accuracy through slow, crisp repetitions — never rushed mumbling. Spend 2 minutes isolating contrasting pairs (जंग / ज़ंग, फल / फ़ल, शाप / साप) before reading full dialogue at normal tempo.",
        ],
      },
    ],
    faqs: [
      {
        q: "Does Speech & Voice Studio support Romanized Hindi (Hinglish) as well as Devanagari?",
        a: "Yes. Every Hindi practice passage can be toggled between Devanagari (देवनागरी) and Romanized script with one tap.",
      },
    ],
  },
  {
    slug: "stop-mumbling-in-interviews",
    title: "How to Stop Mumbling in Interviews, Meetings & Presentations",
    hindiSubtitle: "इंटरव्यू और मीटिंग में साफ, आत्मविश्वास भरी आवाज़ कैसे बोलें",
    description:
      "Fix fast, swallowed words in interviews and calls using three practical habits: ideal WPM pacing, crisp final consonants, and deliberate pauses.",
    category: "Clarity & Confidence",
    readMinutes: 4,
    updatedAt: "2026-12-20",
    toolLink: { to: "/tools/breath-pace", label: "Measure your Speaking Pace (WPM) right now →" },
    sections: [
      {
        heading: "Mumbling is usually a speed + jaw-opening problem",
        paragraphs: [
          "Under interview pressure, adrenaline pushes most speakers above 185 words per minute while tightening the jaw. When the jaw barely opens, vowels blur together and final consonants (-t, -d, -k, -s) vanish.",
          "Slowing down into the clear broadcast zone of 125–150 WPM immediately signals authority and buys your brain half a second to choose stronger words.",
        ],
      },
      {
        heading: "Three quick fixes before your next call",
        paragraphs: [
          "You do not need hours of training to sound sharper on your very next Zoom call or panel interview:",
        ],
        bullets: [
          "Release the jaw for 60 seconds: two gentle yawn-sighs unclench the masseter muscles so vowels ring clearly.",
          "Finish the last consonant of every phrase: listeners decode clarity primarily from word endings.",
          "Replace 'um/uh' with a 1-second silent nasal inhale: silence reads as calm confidence; fillers read as uncertainty.",
        ],
      },
    ],
    faqs: [
      {
        q: "What is the ideal speaking speed (WPM) for job interviews and podcasts?",
        a: "120 to 155 words per minute gives listeners enough time to absorb complex points while keeping energy engaging.",
      },
    ],
  },
  {
    slug: "5-minute-pre-audition-warmup",
    title: "The 5-Minute Pre-Audition & Pre-Stage Voice Warm-Up Checklist",
    hindiSubtitle: "ऑडिशन या स्टेज से पहले 5 मिनट का असरदार वॉइस वॉर्म-अप",
    description:
      "Never walk into an audition room or live mic cold. Follow this 4-step 5-minute sequence to calm nerves, lubricate vocal folds, and wake up articulation.",
    category: "Auditions & Stage",
    readMinutes: 4,
    updatedAt: "2026-12-20",
    toolLink: { to: "/practice?type=quick&min=5", label: "Start the guided 5-minute warm-up timer →" },
    sections: [
      {
        heading: "Why warming up beats clearing your throat",
        paragraphs: [
          "Forcefully clearing your throat slams the vocal folds together and increases mucus irritation. A structured 5-minute physiological warm-up warms blood flow, balances subglottic air pressure, and calms audition jitters.",
        ],
      },
      {
        heading: "The 4-step 5-minute order",
        paragraphs: [
          "Always progress from quiet release to gentle resonance to crisp articulation:",
        ],
        bullets: [
          "Minute 1: Alternate-nostril breathing (Nadi Shodhana) — drops heart rate and unlocks diaphragmatic breath.",
          "Minute 2: Gentle jaw & tongue release — removes tightness around the larynx.",
          "Minute 3–4: Semi-Occluded Vocal Tract (lip trills, Bhramari hum, or straw phonation) — resets vocal fold vibration effortlessly.",
          "Minute 5: Crisp consonant-vowel bursts & one slow pass of your opening line.",
        ],
      },
    ],
    faqs: [
      {
        q: "Can I warm up quietly in a green room or shared office?",
        a: "Yes! Turn on Quiet / Shared-Room Mode inside Speech & Voice Studio to swap loud drills for silent breath, soft humming, and low-volume articulation.",
      },
    ],
  },
  {
    slug: "speak-for-60-minutes-without-losing-voice",
    title: "How Teachers, Podcasters & Speakers Talk for 60 Minutes Without Hoarseness",
    hindiSubtitle: "बिना गला बैठे 1 घंटे तक लगातार कैसे बोलें",
    description:
      "Evidence-based vocal hygiene and SOVT cooldown principles to build 30–60 minute vocal endurance without vocal fatigue or throat soreness.",
    category: "Vocal Stamina",
    readMinutes: 5,
    updatedAt: "2026-12-20",
    toolLink: { to: "/tools/volume-meter", label: "Check your Stage Projection & Volume (dB) →" },
    sections: [
      {
        heading: "Never whisper to 'rest' a tired voice",
        paragraphs: [
          "One of the most damaging vocal myths is whispering when your throat feels sore. Whispering actually squeezes the laryngeal muscles harder than soft, easy conversational speech. When tired, choose either full vocal silence or 2 minutes of gentle straw phonation.",
        ],
      },
      {
        heading: "Endurance comes from efficiency, not pushing louder",
        paragraphs: [
          "Vocal fatigue happens when speakers push air against stiff vocal folds to compete with classroom or room noise. Three habits double your daily speaking stamina:",
        ],
        bullets: [
          "Hydrate 2 hours before speaking (room-temperature water); surface steam gives fast relief when dry.",
          "Use resonant forward placement instead of throat volume so sound carries across a room with half the effort.",
          "Always do a 2-minute vocal cooldown (gentle descending lip trills or straw bubbles) after a long talk — just like athletes stretch after a run.",
        ],
      },
    ],
    faqs: [
      {
        q: "When should I see a doctor for hoarseness?",
        a: "This app is for voice training, not medical diagnosis. If hoarseness, pain, or vocal loss persists for more than 2 weeks, consult an ENT laryngologist or certified Speech-Language Pathologist (SLP).",
      },
    ],
  },
  {
    slug: "breath-control-long-sentences",
    title: "Breath Support for Long Dialogues & Monologues: Fixing End-of-Sentence Drop-Off",
    hindiSubtitle: "लंबे संवादों और भाषणों के लिए सही साँस नियंत्रण (आकार और प्राणायाम)",
    description:
      "Stop running out of air mid-sentence or fading on the final word. Learn how diaphragmatic rib expansion and Aakar sustain build effortless phrase length.",
    category: "Breath Control",
    readMinutes: 5,
    updatedAt: "2026-12-20",
    toolLink: { to: "/tools/breath-pace", label: "Test your Aakar Breath Hold (seconds) →" },
    sections: [
      {
        heading: "Why shallow chest breathing makes you run out of air",
        paragraphs: [
          "When your shoulders lift on an inhale, you only fill the top portion of your lungs and create neck tension that squeezes the airway. Expanding the lower ribs and belly 360 degrees lets the diaphragm descend smoothly and releases air evenly across long sentences.",
        ],
      },
      {
        heading: "How Aakar (आकार) builds steady airflow",
        paragraphs: [
          "Sustaining a relaxed, steady 'Aaaa' vowel at one consistent pitch and volume exposes air leaks immediately. Start with 12–15 seconds cleanly without pushing, then build week by week toward 22–30 seconds alongside slow 4-0-8 Nadi Shodhana exhalations.",
        ],
      },
    ],
    faqs: [
      {
        q: "What is a healthy Maximum Phonation Time (Aakar hold) target?",
        a: "Beginners typically sit around 10–15 seconds. With structured breath pacing, most actors and speakers comfortably reach 20–28 seconds within 60–90 days.",
      },
    ],
  },
];

export const GUIDE_BY_SLUG: Record<string, GuideArticle> = Object.fromEntries(GUIDES.map((g) => [g.slug, g]));
