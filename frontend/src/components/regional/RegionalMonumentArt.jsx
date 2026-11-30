function MonumentPaths({ art }) {
  switch (art) {
    case "temple":
      // Dravidian Gopuram (e.g. Kapaleeshwarar Temple, Chennai)
      return (
        <g>
          <path d="M90 390h240M105 390v-32h210v32M124 358l14-64h144l14 64M144 294l14-56h104l14 56M162 238l14-50h68l14 50M178 188l12-40h40l12 40" />
          <path d="M192 148c0-18 8-30 18-30s18 12 18 30M184 118h52" stroke="#df7327" />
          <path d="M210 92v26M196 102v16M224 102v16" stroke="#df7327" />
          <path d="M192 390v-58c0-10 8-18 18-18s18 8 18 18v58" fill="#df7327" fillOpacity=".22" stroke="#df7327" />
          <path d="M130 326h160M148 266h124M168 212h84M150 358v-32M270 358v-32M170 294v-28M250 294v-28" />
        </g>
      );
    case "mumbai":
      // Taj Mahal Palace Hotel, Mumbai
      return (
        <g>
          <path d="M44 390h332M66 390V220h288v170" />
          <path d="M84 220v-44h44v44M292 220v-44h44v44" />
          <path d="M84 176l22-34 22 34M292 176l22-34 22 34" fill="#df7327" fillOpacity=".2" stroke="#df7327" />
          <path d="M154 220v-32h112v32" />
          <path d="M166 188c0-42 20-70 44-80 24 10 44 38 44 80" fill="#df7327" fillOpacity=".22" stroke="#df7327" />
          <path d="M210 86v22M106 126v16M314 126v16" stroke="#df7327" />
          <path d="M66 256h288M66 306h288M146 220v170M274 220v170" />
          <path d="M188 390v-52c0-12 10-22 22-22s22 10 22 22v52" fill="currentColor" fillOpacity=".14" />
          <path d="M90 272c0-8 6-14 14-14s14 6 14 14v18H90zm44 0c0-8 6-14 14-14s14 6 14 14v18h-28zm124 0c0-8 6-14 14-14s14 6 14 14v18h-28zm44 0c0-8 6-14 14-14s14 6 14 14v18h-28z" />
          <path d="M90 322c0-8 6-14 14-14s14 6 14 14v18H90zm44 0c0-8 6-14 14-14s14 6 14 14v18h-28zm124 0c0-8 6-14 14-14s14 6 14 14v18h-28zm44 0c0-8 6-14 14-14s14 6 14 14v18h-28z" />
        </g>
      );
    case "gateway":
      // India Gate, New Delhi
      return (
        <g>
          <path d="M75 390h270M112 390V170h196v220M162 390V235c0-30 21-52 48-52s48 22 48 52v155" fill="currentColor" fillOpacity=".12" />
          <path d="M98 170h224M112 146h196M132 146v-26h156v26" />
          <path d="M156 120c0-14 24-22 54-22s54 8 54 22" fill="#df7327" fillOpacity=".2" stroke="#df7327" />
          <path d="M112 214h46M262 214h46M134 260v42M286 260v42M180 146v24M240 146v24" />
          <path d="M210 322c-7 10-9 18 0 26 9-8 7-16 0-26Z" fill="#df7327" fillOpacity=".55" stroke="#df7327" />
          <path d="M192 362h36" stroke="#df7327" />
        </g>
      );
    case "mausoleum":
      // Taj Mahal, Agra
      return (
        <g>
          <path d="M45 390h330M72 390V230M72 230h16v160M332 230h16v160M80 230l8-28 8 28M340 230l8-28 8 28" />
          <path d="M126 390V235h168v155M126 235h168M174 390V290c0-22 16-38 36-38s36 16 36 38v100" fill="currentColor" fillOpacity=".14" />
          <path d="M164 235c-4-48 20-84 46-96 26 12 50 48 46 96" fill="#df7327" fillOpacity=".16" stroke="#df7327" />
          <path d="M210 112v27" stroke="#df7327" />
          <path d="M142 235c0-18 8-28 16-28s16 10 16 28M246 235c0-18 8-28 16-28s16 10 16 28" />
          <path d="M138 275h20v38h-20zM262 275h20v38h-20zM138 332h20v38h-20zM262 332h20v38h-20z" />
        </g>
      );
    case "hawa":
      // Hawa Mahal, Jaipur
      return (
        <g>
          <path d="M68 390h284M86 390V230h248v160M108 230V172h204v58M136 172V124h148v48M174 124V88h72v36" />
          <path d="M112 390v-44c0-10 8-18 18-18s18 8 18 18v44M192 390v-44c0-10 8-18 18-18s18 8 18 18v44M272 390v-44c0-10 8-18 18-18s18 8 18 18v44" fill="#df7327" fillOpacity=".2" stroke="#df7327" />
          <path d="M106 276h24M154 276h24M198 276h24M242 276h24M290 276h24M128 202h22M174 202h22M224 202h22M270 202h22M156 148h20M200 148h20M244 148h20" />
          <path d="M196 88c0-12 7-20 14-20s14 8 14 20" stroke="#df7327" />
        </g>
      );
    case "minaret":
      // Charminar, Hyderabad
      return (
        <g>
          <path d="M72 390h276M104 390V175h30v215M286 390V175h30v215M134 390V210h152v180" />
          <path d="M168 390V280c0-24 19-42 42-42s42 18 42 42v110" fill="currentColor" fillOpacity=".14" />
          <path d="M100 175c0-20 9-34 19-34s19 14 19 34M282 175c0-20 9-34 19-34s19 14 19 34" fill="#df7327" fillOpacity=".2" stroke="#df7327" />
          <path d="M119 118v23M301 118v23" stroke="#df7327" />
          <path d="M134 210h152M148 210v-30h124v30M162 246h18M240 246h18M104 235h30M286 235h30M104 295h30M286 295h30" />
        </g>
      );
    case "memorial":
      // Victoria Memorial, Kolkata
      return (
        <g>
          <path d="M52 390h316M74 390V265h272v125M104 265v-34h212v34M154 231V186h112v45" />
          <path d="M166 186c0-38 20-66 44-76 24 10 44 38 44 76" fill="#df7327" fillOpacity=".18" stroke="#df7327" />
          <path d="M210 88v22" stroke="#df7327" />
          <path d="M180 390v-72c0-17 13-30 30-30s30 13 30 30v72" fill="currentColor" fillOpacity=".14" />
          <path d="M98 265c0-16 8-26 16-26s16 10 16 26M290 265c0-16 8-26 16-26s16 10 16 26M96 310v45M128 310v45M292 310v45M324 310v45" />
        </g>
      );
    case "stupa":
      // Sanchi / Amaravati Stupa
      return (
        <g>
          <path d="M55 390h310M82 390v-42h256v42M112 348c0-78 44-136 98-136s98 58 98 136" fill="currentColor" fillOpacity=".12" />
          <path d="M182 212v-30h56v30M210 182v-42M190 156h40M196 142h28" stroke="#df7327" />
          <path d="M148 390V295M148 295h124M272 390V295M136 312h148M136 328h148" />
        </g>
      );
    case "domed":
      // Harmandir Sahib / Hazratbal
      return (
        <g>
          <path d="M48 390h324M84 364h252M106 364V238h208v126" />
          <path d="M160 238c0-46 22-78 50-88 28 10 50 42 50 88" fill="#df7327" fillOpacity=".22" stroke="#df7327" />
          <path d="M210 122v28" stroke="#df7327" />
          <path d="M124 238c0-18 8-28 16-28s16 10 16 28M264 238c0-18 8-28 16-28s16 10 16 28" />
          <path d="M142 364v-64c0-12 10-22 22-22h92c12 0 22 10 22 22v64M188 364v-54c0-12 10-22 22-22s22 10 22 22v54" />
        </g>
      );
    case "sun":
      // Konark Sun Temple Wheel & Shikhara
      return (
        <g>
          <path d="M58 390h304M92 390l22-145h192l22 145M128 245l24-95h116l24 95M172 150l18-48h40l18 48" />
          <circle cx="210" cy="316" r="56" fill="#df7327" fillOpacity=".16" stroke="#df7327" />
          <circle cx="210" cy="316" r="14" stroke="#df7327" />
          <path d="M210 260v112M154 316h112M170 276l80 80M250 276l-80 80" stroke="#df7327" />
        </g>
      );
    case "stepwell":
      // Adalaj Stepwell
      return (
        <g>
          <path d="M62 390h296M80 185h260M98 185v205M322 185v205M128 228h164M150 272h120M172 316h76M190 360h40" />
          <path d="M128 228v162M292 228v162M150 272v118M270 272v118" />
          <path d="M180 228v-43h60v43" fill="currentColor" fillOpacity=".12" />
        </g>
      );
    case "palace":
      // Mysore / Royal Indian Palace
      return (
        <g>
          <path d="M48 390h324M74 390V242h272v148M146 242V188h128v54M176 188c0-32 16-54 34-62 18 8 34 30 34 62" fill="currentColor" fillOpacity=".12" />
          <path d="M210 100v26M86 242c0-20 8-32 17-32s17 12 17 32M300 242c0-20 8-32 17-32s17 12 17 32" />
          <path d="M114 390v-58c0-10 8-18 18-18s18 8 18 18v58M192 390v-68c0-11 8-20 18-20s18 9 18 20v68M270 390v-58c0-10 8-18 18-18s18 8 18 18v58" />
        </g>
      );
    case "fort":
      // Indian Fort Bastions
      return (
        <g>
          <path d="M54 390h312M78 390V212h264v178M78 212v-22h22v22h22v-22h22v22h22v-22h22v22h22v-22h22v22h22v-22h22v22h22v-22h22v22h22v-22h22v22" />
          <path d="M168 390V286c0-24 19-42 42-42s42 18 42 42v104" fill="currentColor" fillOpacity=".14" />
          <path d="M112 270v40M308 270v40" />
        </g>
      );
    case "dome":
      // Golghar, Patna
      return (
        <g>
          <path d="M62 390h296M94 390c0-128 52-228 116-228s116 100 116 228" fill="currentColor" fillOpacity=".12" />
          <path d="M126 390l-18-140M150 390l-14-165M294 390l18-140M270 390l14-165M194 162v-24h32v24" />
        </g>
      );
    case "monastery":
      // Himalayan Monastery
      return (
        <g>
          <path d="M52 390h316M88 390l18-150h208l18 150M116 240h188M136 240l14-56h120l14 56M178 184l14-42h36l14 42" fill="currentColor" fillOpacity=".12" />
          <path d="M180 390v-62h60v62M138 296h28M254 296h28" />
        </g>
      );
    case "church":
      // Heritage Basilica
      return (
        <g>
          <path d="M66 390h288M104 390V210h212v180M104 210l106-84 106 84M210 92v34M196 106h28" />
          <path d="M178 390v-76c0-18 14-32 32-32s32 14 32 32v76" fill="currentColor" fillOpacity=".14" />
          <circle cx="210" cy="212" r="22" />
        </g>
      );
    case "colonial":
      // Heritage Colonnade
      return (
        <g>
          <path d="M48 390h324M74 390V220h272v170M74 220l136-62 136 62M186 158v-42h48v42M194 116l16-32 16 32" />
          <path d="M104 242v148M146 242v148M188 242v148M232 242v148M274 242v148M316 242v148" />
        </g>
      );
    case "modern":
      // Chandigarh Capitol / Open Hand Monument
      return (
        <g>
          <path d="M58 390h304M188 390V240h44v150M136 226c22-24 58-24 94-12 24 8 44-4 58-24-4 32-24 56-56 64-32 8-68 2-96-28Z" fill="currentColor" fillOpacity=".14" />
          <path d="M96 390v-58h56v58M268 390v-58h56v58" />
        </g>
      );
    case "mountain":
      // Leh Palace & Himalayan Peaks
      return (
        <g>
          <path d="M40 390l95-145 75 95 75-115 95 165" />
          <path d="M132 390V220h156v170M148 220v-44h124v44M176 266h18M226 266h18M176 312h18M226 312h18" fill="currentColor" fillOpacity=".12" />
        </g>
      );
    case "coast":
      // Lakshadweep Lagoon & Mosque
      return (
        <g>
          <path d="M44 374c42-12 84-12 126 0s84 12 126 0 58-10 80 0M44 392c42-12 84-12 126 0s84 12 126 0 58-10 80 0" />
          <path d="M138 358V252h144v106M172 252c0-28 17-48 38-54 21 6 38 26 38 54M210 174v24" fill="currentColor" fillOpacity=".12" />
        </g>
      );
    default:
      // Memorial Arch
      return (
        <g>
          <path d="M72 390h276M118 390V195h184v195M166 390V272c0-24 20-44 44-44s44 20 44 44v118" fill="currentColor" fillOpacity=".12" />
          <path d="M118 195l92-52 92 52" />
        </g>
      );
  }
}

export default function RegionalMonumentArt({ art, variant = "watermark" }) {
  const isHero = variant === "hero";
  const orange = isHero ? "#f48c36" : "#df7327";

  return (
    <svg
      className={isHero ? "hero-monument-art" : "regional-background__artwork"}
      viewBox="0 0 420 420"
      fill="none"
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio={isHero ? "xMidYMax meet" : "xMaxYMax meet"}
    >
      <circle cx="315" cy="110" r="64" fill={orange} fillOpacity={isHero ? ".24" : ".2"} />
      <g
        stroke="currentColor"
        strokeWidth={isHero ? "2.4" : "2.2"}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <MonumentPaths art={art} />
      </g>
    </svg>
  );
}
