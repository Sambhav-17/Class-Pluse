export function StudioBackdrop() {
  return (
    <div className="studio-backdrop" aria-hidden="true">
      <svg
        className="studio-art studio-art--desktop"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        role="presentation"
      >
        <defs>
          <linearGradient id="studio-planet" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#c3b5ff" />
            <stop offset="52%" stopColor="#d2c7ff" />
            <stop offset="100%" stopColor="#8edaca" />
          </linearGradient>
          <linearGradient id="studio-paper" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fff5d8" />
            <stop offset="100%" stopColor="#ffe2cf" />
          </linearGradient>
          <radialGradient id="studio-wash">
            <stop offset="0%" stopColor="#a697f5" stopOpacity=".33" />
            <stop offset="100%" stopColor="#b5a9f4" stopOpacity="0" />
          </radialGradient>
          <filter id="studio-soft-shadow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="13" />
          </filter>
        </defs>

        <ellipse className="studio-wash" cx="1135" cy="265" rx="340" ry="260" fill="url(#studio-wash)" />
        <ellipse className="studio-wash studio-wash--mint" cx="250" cy="770" rx="280" ry="190" fill="url(#studio-wash)" />

        <g className="studio-float studio-float--planet">
          <circle className="studio-shadow" cx="1176" cy="288" r="151" filter="url(#studio-soft-shadow)" />
          <circle cx="1176" cy="272" r="145" fill="url(#studio-planet)" />
          <ellipse className="planet-shine" cx="1128" cy="219" rx="82" ry="39" />
          <ellipse className="planet-ring" cx="1178" cy="279" rx="208" ry="54" transform="rotate(-18 1178 279)" />
          <ellipse className="planet-ring planet-ring--back" cx="1178" cy="279" rx="208" ry="54" transform="rotate(-18 1178 279)" />
          <circle className="planet-moon" cx="1312" cy="171" r="18" />
          <circle className="planet-moon-dot" cx="1312" cy="171" r="5" />
        </g>

        <g className="studio-float studio-float--paper" transform="translate(540 120) scale(.78)">
          <path className="paper-shadow" d="m254 356 120-30 47 102-124 42z" />
          <path className="paper-card" d="m246 343 120-30 47 102-124 42z" />
          <path className="paper-line" d="m276 365 74-18m-67 34 85-20m-78 37 53-13" />
          <path className="paper-spark" d="m386 320 4-13m7 18 13-4m-28-3-7-10" />
        </g>

        <g className="studio-float studio-float--flower">
          <path className="flower-stem" d="M985 633c-8 39-2 76 18 106" />
          <path className="flower-leaf" d="M995 698c-34-8-43-31-40-49 27 3 43 20 40 49z" />
          <path className="flower-leaf flower-leaf--two" d="M1001 717c26-20 47-13 59-1-18 20-40 23-59 1z" />
          <ellipse className="flower-petal" cx="988" cy="610" rx="14" ry="25" transform="rotate(-12 988 610)" />
          <ellipse className="flower-petal" cx="1018" cy="613" rx="14" ry="25" transform="rotate(58 1018 613)" />
          <ellipse className="flower-petal" cx="1010" cy="643" rx="14" ry="25" transform="rotate(128 1010 643)" />
          <ellipse className="flower-petal" cx="980" cy="637" rx="14" ry="25" transform="rotate(198 980 637)" />
          <circle className="flower-center" cx="999" cy="627" r="12" />
        </g>

        <g className="studio-float studio-float--plane" transform="translate(270 -25) scale(.72)">
          <path className="paper-plane" d="m508 204 91-39-29 91-17-34-45-18zm45 18 35-40" />
          <circle className="plane-orbit-dot" cx="623" cy="186" r="4" />
          <path className="plane-orbit" d="M614 162c27-18 56-3 62 19" />
        </g>

        <g className="studio-sparkle studio-sparkle--one" transform="translate(815 205)">
          <path d="M0-16c2 10 6 14 16 16C6 2 2 6 0 16-2 6-6 2-16 0-6-2-2-6 0-16z" />
        </g>
        <g className="studio-sparkle studio-sparkle--two" transform="translate(1360 486)">
          <path d="M0-12c2 7 5 10 12 12-7 2-10 5-12 12-2-7-5-10-12-12 7-2 10-5 12-12z" />
        </g>
        <g className="studio-sparkle studio-sparkle--three" transform="translate(691 688)">
          <path d="M0-10c2 6 4 8 10 10-6 2-8 4-10 10-2-6-4-8-10-10 6-2 8-4 10-10z" />
        </g>
        <circle className="studio-confetti studio-confetti--one" cx="900" cy="313" r="6" />
        <circle className="studio-confetti studio-confetti--two" cx="1326" cy="605" r="5" />
        <path className="studio-confetti studio-confetti--three" d="m721 287 9 9m0-9-9 9" />
        <path className="studio-confetti studio-confetti--four" d="m335 687 9 9m0-9-9 9" />
      </svg>
      <svg
        className="studio-art studio-art--mobile"
        viewBox="0 0 390 844"
        preserveAspectRatio="none"
        role="presentation"
      >
        <defs>
          <linearGradient id="mobile-planet" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#cbbfff" />
            <stop offset="100%" stopColor="#a6e2d2" />
          </linearGradient>
          <linearGradient id="mobile-note" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fff5dc" />
            <stop offset="100%" stopColor="#ffe6d9" />
          </linearGradient>
        </defs>
        <circle className="mobile-orb" cx="342" cy="148" r="95" fill="url(#mobile-planet)" />
        <ellipse className="mobile-orb-ring" cx="340" cy="154" rx="125" ry="31" transform="rotate(-20 340 154)" />
        <circle className="mobile-orb-shine" cx="311" cy="118" r="24" />

        <g className="mobile-note-float">
          <path className="mobile-note-shadow" d="m27 415 87-18 25 65-88 20z" />
          <path className="mobile-note" d="m22 406 87-18 25 65-88 20z" />
          <path className="mobile-note-line" d="m46 422 53-11m-49 23 62-13m-58 24 39-8" />
        </g>

        <g className="mobile-flower" transform="translate(348 566)">
          <path className="mobile-flower-stem" d="M0 22c-2 42 3 68 23 102" />
          <path className="mobile-flower-leaf" d="M6 69c-24-10-32-26-29-43 22 5 33 20 29 43z" />
          <ellipse className="mobile-petal" cx="0" cy="-13" rx="11" ry="20" />
          <ellipse className="mobile-petal mobile-petal--alt" cx="20" cy="0" rx="11" ry="20" transform="rotate(65 20 0)" />
          <ellipse className="mobile-petal" cx="12" cy="20" rx="11" ry="20" transform="rotate(135 12 20)" />
          <ellipse className="mobile-petal mobile-petal--alt" cx="-12" cy="17" rx="11" ry="20" transform="rotate(205 -12 17)" />
          <circle className="mobile-flower-center" r="9" />
        </g>

        <path className="mobile-plane" d="m256 369 50-23-16 51-10-18-24-10zm24 10 19-22" />
        <path className="mobile-doodle" d="M46 305c15-18 35-17 46-3" />
        <circle className="mobile-doodle-dot" cx="93" cy="302" r="4" />
        <path className="mobile-spark" d="M178 108v20m-10-10h20m142 280v16m-8-8h16m-286 282v14m-7-7h14" />
        <circle className="mobile-confetti" cx="302" cy="280" r="4" />
        <circle className="mobile-confetti mobile-confetti--mint" cx="62" cy="720" r="5" />
      </svg>
    </div>
  );
}
