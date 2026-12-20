import { useEffect, useRef, useState } from "react";
import { audioGuideForExercise, visualForExercise, type VisualKind } from "~/lib/media-map";
import type { PacerStep } from "~/lib/types";
import { IconPause, IconPlay } from "./icons";

interface Props {
  exerciseId: string | null;
  phase?: string;
  pacerStep?: PacerStep | null;
  compact?: boolean;
}

/**
 * Crisp 60fps animated SVG visual guide + synthesized MP3 audio reference player.
 * Syncs with live breath-pacer phase (inhale/hold/exhale/voice) when playing.
 */
export function ExerciseVisual({ exerciseId, phase, pacerStep, compact = false }: Props) {
  const kind = visualForExercise(exerciseId, phase);
  const audioGuide = audioGuideForExercise(exerciseId);
  const [playingAudio, setPlayingAudio] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setPlayingAudio(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [exerciseId]);

  if (!kind && !audioGuide) return null;

  const isInhale = pacerStep ? pacerStep.kind === "in" : undefined;
  const isHold = pacerStep ? pacerStep.kind === "hold" : false;
  const isExhale = pacerStep ? pacerStep.kind === "out" || pacerStep.kind === "voice" : undefined;
  const nostrilSide = pacerStep?.label.toLowerCase().includes("left")
    ? "left"
    : pacerStep?.label.toLowerCase().includes("right")
      ? "right"
      : "both";

  const toggleAudio = () => {
    const el = audioRef.current;
    if (!el) return;
    if (playingAudio) {
      el.pause();
      setPlayingAudio(false);
    } else {
      el.currentTime = 0;
      el.play().then(() => setPlayingAudio(true)).catch(() => {});
    }
  };

  return (
    <div className="card space-y-3 border-ink-700/80 bg-ink-900/70 p-3">
      {kind && (
        <div className={`mx-auto w-full ${compact ? "max-w-[220px]" : "max-w-[270px]"}`}>
          <VisualSvg kind={kind} isInhale={isInhale} isHold={isHold} isExhale={isExhale} nostrilSide={nostrilSide} />
        </div>
      )}

      {audioGuide && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-ink-800/90 px-3 py-2">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-saffron-300">Audio guide</div>
            <div className="truncate text-xs text-ink-200">{audioGuide.label}</div>
          </div>
          <button
            type="button"
            onClick={toggleAudio}
            className="btn-primary shrink-0 px-3 py-1.5 text-xs"
            aria-label={playingAudio ? "Pause audio guide" : "Play audio guide"}
          >
            {playingAudio ? <><IconPause width={13} height={13} /> Stop</> : <><IconPlay width={13} height={13} /> Hear</>}
          </button>
          <audio
            ref={audioRef}
            src={audioGuide.src}
            onEnded={() => setPlayingAudio(false)}
            preload="none"
          />
        </div>
      )}
    </div>
  );
}

function VisualSvg({
  kind,
  isInhale,
  isHold,
  isExhale,
  nostrilSide,
}: {
  kind: VisualKind;
  isInhale?: boolean;
  isHold?: boolean;
  isExhale?: boolean;
  nostrilSide: "left" | "right" | "both";
}) {
  if (kind === "nadi_shodhana") {
    const leftActive = nostrilSide === "left" || nostrilSide === "both";
    const rightActive = nostrilSide === "right";
    const flowColor = isExhale ? "#ffb547" : "#2dd4bf";
    return (
      <svg viewBox="0 0 260 150" className="w-full" role="img" aria-label="Nadi Shodhana alternate nostril breathing animation">
        {/* Serene head + neck + shoulders + belly */}
        <circle cx="130" cy="48" r="28" fill="#1c1929" stroke="#524c6d" strokeWidth="2" />
        {/* Closed calm eyes */}
        <path d="M116 44 q5 4 10 0 M134 44 q5 4 10 0" stroke="#b4afc8" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        {/* Nose & calm smile */}
        <path d="M130 46 v10 m-5 1 q5 3 10 0" stroke="#8b85a3" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        <path d="M122 64 q8 4 16 0" stroke="#8b85a3" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        {/* Torso & expanding belly */}
        <path d="M96 140 c0-38 14-56 34-56 s34 18 34 56" fill="#1c1929" stroke="#524c6d" strokeWidth="2" />
        <ellipse cx="130" cy="118" rx={isInhale ? 24 : 17} ry={isInhale ? 16 : 11} fill={flowColor} opacity={isHold ? 0.35 : 0.22}>
          {isInhale === undefined && (
            <>
              <animate attributeName="rx" values="16;24;16" dur="5s" repeatCount="indefinite" />
              <animate attributeName="ry" values="11;16;11" dur="5s" repeatCount="indefinite" />
            </>
          )}
        </ellipse>
        {/* Air channel from nostril to belly */}
        <path
          d={rightActive ? "M138 56 C158 56 146 84 130 116" : "M122 56 C102 56 114 84 130 116"}
          fill="none"
          stroke={flowColor}
          strokeWidth="2.5"
          strokeDasharray="6 5"
          strokeLinecap="round"
        >
          <animate attributeName="stroke-dashoffset" values={isExhale ? "0;22" : "22;0"} dur="1.3s" repeatCount="indefinite" />
        </path>
        {/* Left nostril arrow */}
        <g opacity={leftActive ? 1 : 0.25}>
          <path d="M84 54 h28" stroke="#2dd4bf" strokeWidth="2.4" strokeLinecap="round" />
          <path d={isExhale && leftActive ? "M90 48 l-7 6 7 6" : "M105 48 l7 6 -7 6"} fill="none" stroke="#2dd4bf" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <text x="58" y="57" fill="#2dd4bf" fontSize="9" fontWeight="700" textAnchor="middle">LEFT</text>
        </g>
        {/* Right nostril arrow */}
        <g opacity={rightActive || isExhale ? 1 : 0.3}>
          <path d="M148 54 h28" stroke="#ffb547" strokeWidth="2.4" strokeLinecap="round" />
          <path d={isInhale && rightActive ? "M155 48 l-7 6 7 6" : "M169 48 l7 6 -7 6"} fill="none" stroke="#ffb547" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <text x="202" y="57" fill="#ffb547" fontSize="9" fontWeight="700" textAnchor="middle">RIGHT</text>
        </g>
        <text x="130" y="144" fill="#8b85a3" fontSize="9" textAnchor="middle">
          {isHold ? "Gentle hold · shoulders soft" : isExhale ? "Slow exhale · belly softens" : "Inhale via nose → belly expands"}
        </text>
      </svg>
    );
  }

  if (kind === "diaphragmatic_breath") {
    const color = isExhale ? "#ffb547" : "#2dd4bf";
    return (
      <svg viewBox="0 0 260 150" className="w-full" role="img" aria-label="Nose to belly diaphragmatic breathing animation">
        {/* Side profile head + airway + torso */}
        <circle cx="110" cy="40" r="22" fill="#1c1929" stroke="#524c6d" strokeWidth="2" />
        <path d="M132 38 l7 5 -7 3" fill="#1c1929" stroke="#524c6d" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M117 36 q4 2 6 0" stroke="#b4afc8" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        {/* Torso */}
        <path d="M84 140 c0-42 6-66 26-74 h14 c18 8 24 34 24 74" fill="#1c1929" stroke="#524c6d" strokeWidth="2" />
        {/* Expanding diaphragm & belly */}
        <ellipse cx="122" cy="112" rx={isInhale ? 26 : 16} ry={isInhale ? 18 : 12} fill={color} opacity="0.28">
          {isInhale === undefined && (
            <>
              <animate attributeName="rx" values="16;26;16" dur="5s" repeatCount="indefinite" />
              <animate attributeName="ry" values="12;18;12" dur="5s" repeatCount="indefinite" />
            </>
          )}
        </ellipse>
        {/* Nose -> trachea -> belly dotted flow */}
        <path d="M142 44 C122 44 114 68 118 110" fill="none" stroke={color} strokeWidth="2.5" strokeDasharray="6 4" strokeLinecap="round">
          <animate attributeName="stroke-dashoffset" values={isExhale ? "0;20" : "20;0"} dur="1.2s" repeatCount="indefinite" />
        </path>
        {/* Inward / Outward Airflow Arrows at nose */}
        <path d="M156 44 h36" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
        <path
          d={isExhale ? "M185 38 l7 6 -7 6" : "M163 38 l-7 6 7 6"}
          fill="none"
          stroke={color}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text x="196" y="34" fill={color} fontSize="9" fontWeight="700" textAnchor="middle">
          {isExhale ? "AIR OUT" : "AIR IN (NOSE)"}
        </text>
        {/* Belly outward arrow */}
        <path d="M150 112 h24" stroke={color} strokeWidth="2" strokeLinecap="round" />
        <path d={isExhale ? "M156 107 l-6 5 6 5" : "M168 107 l6 5 -6 5"} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <text x="206" y="115" fill="#b4afc8" fontSize="9" textAnchor="middle">Belly &amp; ribs</text>
      </svg>
    );
  }

  if (kind === "bhramari_hum") {
    return (
      <svg viewBox="0 0 260 150" className="w-full" role="img" aria-label="Humming resonance vibration waves animation">
        <circle cx="130" cy="56" r="30" fill="#1c1929" stroke="#524c6d" strokeWidth="2" />
        <path d="M116 51 q5 4 10 0 M134 51 q5 4 10 0" stroke="#b4afc8" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <path d="M122 69 h16" stroke="#ffb547" strokeWidth="2" strokeLinecap="round" />
        {/* Concentric nasal mask & chest resonance rings */}
        {[14, 26, 38].map((r, i) => (
          <circle key={r} cx="130" cy="60" r={r} fill="none" stroke="#ffb547" strokeWidth="1.6" opacity="0.7">
            <animate attributeName="r" values={`${r};${r + 16}`} dur="2.2s" begin={`${i * 0.6}s`} repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.7;0" dur="2.2s" begin={`${i * 0.6}s`} repeatCount="indefinite" />
          </circle>
        ))}
        {/* Chest resonance glow */}
        <ellipse cx="130" cy="116" rx="30" ry="16" fill="#f472b6" opacity="0.22">
          <animate attributeName="opacity" values="0.12;0.34;0.12" dur="2.2s" repeatCount="indefinite" />
        </ellipse>
        <text x="130" y="119" fill="#ffd08a" fontSize="9" fontWeight="700" textAnchor="middle">CHEST &amp; MASK BUZZ (म्म्म्…)</text>
        <text x="130" y="142" fill="#8b85a3" fontSize="9" textAnchor="middle">Lips softly closed · jaw unclenched</text>
      </svg>
    );
  }

  if (kind === "straw_sovt") {
    return (
      <svg viewBox="0 0 260 150" className="w-full" role="img" aria-label="Straw in water SOVT bubbles animation">
        {/* Face left */}
        <circle cx="72" cy="56" r="24" fill="#1c1929" stroke="#524c6d" strokeWidth="2" />
        <circle cx="80" cy="51" r="2" fill="#b4afc8" />
        {/* Straw from lips to water cup */}
        <line x1="94" y1="62" x2="176" y2="112" stroke="#ffd08a" strokeWidth="4.5" strokeLinecap="round" />
        {/* Water glass */}
        <path d="M148 76 L156 132 H204 L212 76" fill="none" stroke="#524c6d" strokeWidth="2" />
        <path d="M152 96 L156 131 H204 L208 96 Z" fill="#2dd4bf" opacity="0.22" />
        {/* Animated rising bubbles */}
        {[168, 180, 190].map((cx, i) => (
          <circle key={cx} cx={cx} cy="116" r="3.5" fill="#2dd4bf">
            <animate attributeName="cy" values="118;92" dur="1.4s" begin={`${i * 0.4}s`} repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.9;0" dur="1.4s" begin={`${i * 0.4}s`} repeatCount="indefinite" />
          </circle>
        ))}
        <text x="130" y="146" fill="#8b85a3" fontSize="9" textAnchor="middle">Steady gentle bubbles · zero nose air leak</text>
      </svg>
    );
  }

  if (kind === "pitch_siren") {
    return (
      <svg viewBox="0 0 260 140" className="w-full" role="img" aria-label="Pitch glide siren contour animation">
        {/* Pitch grid lines */}
        <line x1="20" y1="30" x2="240" y2="30" stroke="#2a2639" strokeDasharray="3 3" />
        <line x1="20" y1="70" x2="240" y2="70" stroke="#2a2639" strokeDasharray="3 3" />
        <line x1="20" y1="110" x2="240" y2="110" stroke="#2a2639" strokeDasharray="3 3" />
        <text x="16" y="33" fill="#8b85a3" fontSize="8">HIGH</text>
        <text x="16" y="113" fill="#8b85a3" fontSize="8">LOW</text>
        {/* Smooth siren hill curve */}
        <path id="sirenPath" d="M36 106 C80 106 96 32 130 32 C164 32 180 106 226 106" fill="none" stroke="url(#sirenGrad)" strokeWidth="3.5" strokeLinecap="round" />
        <defs>
          <linearGradient id="sirenGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#2dd4bf" />
            <stop offset="50%" stopColor="#ffb547" />
            <stop offset="100%" stopColor="#f472b6" />
          </linearGradient>
        </defs>
        <circle r="6" fill="#ffd08a">
          <animateMotion dur="4.2s" repeatCount="indefinite" path="M36 106 C80 106 96 32 130 32 C164 32 180 106 226 106" />
        </circle>
        <text x="130" y="132" fill="#8b85a3" fontSize="9" textAnchor="middle">Smooth glide · zero breaks or throat push</text>
      </svg>
    );
  }

  if (kind === "yawn_sigh_jaw") {
    return (
      <svg viewBox="0 0 260 145" className="w-full" role="img" aria-label="Yawn sigh jaw release animation">
        <circle cx="130" cy="58" r="32" fill="#1c1929" stroke="#524c6d" strokeWidth="2" />
        <path d="M116 49 q5 3 10 0 M134 49 q5 3 10 0" stroke="#b4afc8" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        {/* Relaxing open jaw oval */}
        <ellipse cx="130" cy="74" rx="10" ry="6" fill="#0b0a12" stroke="#ffb547" strokeWidth="2">
          <animate attributeName="ry" values="4;12;4" dur="4s" repeatCount="indefinite" />
        </ellipse>
        {/* Downward release arrows */}
        <path d="M84 54 v28 m-5 -6 l5 6 5 -6 M176 54 v28 m-5 -6 l5 6 5 -6" fill="none" stroke="#2dd4bf" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <text x="130" y="128" fill="#8b85a3" fontSize="9" textAnchor="middle">Drop jaw &amp; larynx gently · release sigh</text>
      </svg>
    );
  }

  if (kind === "articulation_mouth") {
    return (
      <svg viewBox="0 0 260 140" className="w-full" role="img" aria-label="Articulation tongue and lip placement diagram">
        {/* Stylized oral cavity cross-section */}
        <path d="M55 48 Q130 20 198 52" fill="none" stroke="#b4afc8" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M62 96 Q130 108 194 90" fill="none" stroke="#524c6d" strokeWidth="2" strokeLinecap="round" />
        {/* Upper teeth */}
        <rect x="182" y="48" width="9" height="14" rx="2" fill="#ece9f5" />
        {/* Animated agile tongue */}
        <path fill="none" stroke="#f472b6" strokeWidth="5" strokeLinecap="round">
          <animate
            attributeName="d"
            values="M78 88 Q128 84 176 58;M78 88 Q124 60 148 44;M78 88 Q128 84 176 58"
            dur="3s"
            repeatCount="indefinite"
          />
        </path>
        <text x="148" y="34" fill="#ffb547" fontSize="8" fontWeight="700" textAnchor="middle">Retroflex (ट/ड)</text>
        <text x="208" y="57" fill="#2dd4bf" fontSize="8" fontWeight="700">Dental (त/फ़)</text>
        <text x="130" y="128" fill="#8b85a3" fontSize="9" textAnchor="middle">Crisp tongue-tip &amp; lip placement · jaw relaxed</text>
      </svg>
    );
  }

  // projection_beam
  return (
    <svg viewBox="0 0 260 140" className="w-full" role="img" aria-label="Stage voice projection beam animation">
      <circle cx="52" cy="64" r="18" fill="#1c1929" stroke="#524c6d" strokeWidth="2" />
      <path d="M36 112 c0-20 8-28 16-28 s16 8 16 28" fill="#1c1929" stroke="#524c6d" strokeWidth="2" />
      {[1, 2, 3].map((k) => (
        <path
          key={k}
          d={`M${74 + k * 42} ${42 - k * 6} Q${92 + k * 42} 64 ${74 + k * 42} ${86 + k * 6}`}
          fill="none"
          stroke={k === 1 ? "#2dd4bf" : k === 2 ? "#ffb547" : "#f472b6"}
          strokeWidth="2.5"
          strokeLinecap="round"
        >
          <animate attributeName="opacity" values="0.2;1;0.2" dur="2.4s" begin={`${(k - 1) * 0.5}s`} repeatCount="indefinite" />
        </path>
      ))}
      <text x="116" y="114" fill="#2dd4bf" fontSize="8" textAnchor="middle">2 ft</text>
      <text x="160" y="114" fill="#ffb547" fontSize="8" textAnchor="middle">15 ft</text>
      <text x="204" y="114" fill="#f472b6" fontSize="8" textAnchor="middle">50+ ft</text>
      <text x="130" y="132" fill="#8b85a3" fontSize="9" textAnchor="middle">Open-vowel acoustic carry · zero chin lift</text>
    </svg>
  );
}
