export function SplashMandala() {
  const petals = Array.from({ length: 12 }, (_, i) => i * 30);

  return (
    <svg
      className="app-splash__mandala"
      viewBox="0 0 320 320"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <g transform="translate(320 0)" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="0" cy="0" r="248" strokeWidth="1.2" strokeDasharray="3 6" opacity=".45" />
        <circle cx="0" cy="0" r="218" strokeWidth="1.5" opacity=".75" />
        <circle cx="0" cy="0" r="184" strokeWidth="1.2" opacity=".6" />
        <circle cx="0" cy="0" r="142" strokeWidth="1.4" opacity=".75" />
        <circle cx="0" cy="0" r="96" strokeWidth="1.2" opacity=".65" />
        <circle cx="0" cy="0" r="52" strokeWidth="1.4" opacity=".8" />
        {petals.map((angle) => (
          <g key={angle} transform={`rotate(${angle})`}>
            <path d="M0 184 C16 202 18 224 0 242 C-18 224 -16 202 0 184 Z" strokeWidth="1.2" opacity=".65" />
            <path d="M0 142 C12 158 12 172 0 184 C-12 172 -12 158 0 142 Z" strokeWidth="1.1" opacity=".55" />
            <path d="M0 96 C10 112 10 128 0 142 C-10 128 -10 112 0 96 Z" strokeWidth="1.2" fill="currentColor" fillOpacity=".06" />
            <circle cx="0" cy="208" r="2.2" fill="currentColor" stroke="none" opacity=".7" />
          </g>
        ))}
      </g>
    </svg>
  );
}

export function SplashSkyline() {
  return (
    <svg
      className="app-splash__skyline"
      viewBox="0 0 1200 118"
      fill="none"
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMidYMax meet"
    >
      <defs>
        <linearGradient id="splash-saffron" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#df6d22" stopOpacity="0.95" />
          <stop offset="75%" stopColor="#df6d22" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#df6d22" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="splash-green" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#168b59" stopOpacity="0.95" />
          <stop offset="75%" stopColor="#168b59" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#168b59" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Baseline & Indian Monument Skyline in theme orange */}
      <g stroke="#df6d22" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M0 112 H760" opacity=".8" />

        {/* Trees Left */}
        <path d="M132 112 V82 M132 92 L124 85 M132 88 L140 82" />
        <path d="M132 54 C120 54 114 64 118 74 C114 82 122 88 132 88 C142 88 150 82 146 74 C150 64 144 54 132 54 Z" />
        <path d="M172 112 V90" />
        <path d="M172 68 C162 68 157 76 161 84 C158 90 164 94 172 94 C180 94 186 90 183 84 C187 76 182 68 172 68 Z" />

        {/* Small Pavilion */}
        <path d="M204 112 V94 L218 82 L232 94 V112 M200 94 H236" />

        {/* India Gate */}
        <path d="M254 112 V54 H338 V112 M248 54 H344 M254 44 H338 M266 44 V34 H326 V44 M278 34 L296 22 L314 34" />
        <path d="M278 112 V78 C278 67 286 59 296 59 C306 59 314 67 314 78 V112" />
        <path d="M262 68 H272 M320 68 H330" />

        {/* Tree + Clock Tower */}
        <path d="M366 112 V94" />
        <path d="M366 74 C356 74 352 82 356 89 C354 94 360 98 366 98 C372 98 378 94 376 89 C380 82 376 74 366 74 Z" />
        <path d="M398 112 V62 L405 44 L412 62 V112 M405 38 V44" />
        <circle cx="405" cy="68" r="3" />

        {/* Rashtrapati Bhavan / Heritage Dome */}
        <path d="M430 112 V82 H616 V112 M424 82 H622" />
        <path d="M492 82 V64 H554 V82" />
        <path d="M496 64 C496 42 508 26 523 22 C538 26 550 42 550 64" />
        <path d="M523 12 V22" />
        <path d="M500 82 L523 64 L546 82" />
        <path d="M512 112 V94 C512 88 517 84 523 84 C529 84 534 88 534 94 V112" />
        <path d="M442 112 V96 M454 112 V96 M466 112 V96 M478 112 V96 M568 112 V96 M580 112 V96 M592 112 V96 M604 112 V96" />

        {/* Right Pavilion & Tree */}
        <path d="M636 112 V94 L650 84 L664 94 V112" />
        <path d="M694 112 V82" />
        <path d="M694 54 C682 54 676 64 680 74 C676 82 684 88 694 88 C704 88 712 82 708 74 C712 64 706 54 694 54 Z" />
      </g>

      {/* Flowing Tricolor Ribbon */}
      <path
        d="M750 112 C840 112 910 34 1020 34 C1090 34 1140 62 1190 94 C1140 72 1085 50 1020 50 C915 50 845 112 750 112 Z"
        fill="url(#splash-saffron)"
      />
      <path
        d="M760 112 C855 112 925 62 1025 62 C1090 62 1140 84 1190 112 C1140 94 1085 78 1025 78 C930 78 855 112 760 112 Z"
        fill="url(#splash-green)"
      />
    </svg>
  );
}
