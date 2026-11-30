function WarliFigure({ x, y, scale = 1, rotation = 0 }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotation}) scale(${scale})`}>
      <circle cx="0" cy="-24" r="6" fill="currentColor" stroke="none" />
      <path d="M0 -17 11 -3 0 2 -11 -3Z M0 2 9 16 0 13 -9 16Z" />
      <path d="M-9 -7 -19 -13 M9 -7 19 -13 M-2 15 -7 28 M2 15 7 28" />
    </g>
  );
}

export default function WarliCommunityArt() {
  return (
    <svg
      className="hero-folk-art"
      viewBox="0 0 420 300"
      fill="none"
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMidYMid meet"
    >
      <g
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="304" cy="145" r="106" strokeDasharray="1 9" />
        <circle cx="304" cy="145" r="93" opacity=".55" />
        <circle cx="304" cy="45" r="13" fill="#f48c36" fillOpacity=".35" stroke="#f48c36" />
        <path d="M304 23v-9m0 62v-9m22-22h9m-62 0h9m38-16 7-7m-44 44 7-7m30 0 7 7m-44-44 7 7" stroke="#f48c36" />

        <path d="M299 174v-50m0 14-21-19m21 30 23-22m-23 39-25-10m25 1 24-11" />
        <path d="M278 119c-8-7-8-17 1-21 8 7 8 15-1 21Zm43-3c8-7 8-17-1-21-8 7-8 15 1 21Zm-44 37c-10-2-15-10-10-18 10 2 15 10 10 18Zm52-18c10-2 15-10 10-18-10 2-15 10-10 18Z" fill="currentColor" fillOpacity=".28" />
        <path d="M275 177h49m-38 7h27" opacity=".7" />

        <path d="M247 207c15-11 34-16 57-16 24 0 44 6 59 17" />
        <path d="M258 219c15 8 31 12 46 12 17 0 34-4 49-13" strokeDasharray="1 7" />
        <path d="M293 207c-8-10-7-20 1-26 8 6 9 16 1 26Zm17 0c8-10 7-20-1-26-8 6-9 16-1 26Z" fill="currentColor" fillOpacity=".26" />

        <path d="M208 109c8-9 17-9 25 0-8 8-17 8-25 0Zm54-19c7-8 15-8 22 0-7 7-15 7-22 0Zm42-18c6-7 13-7 19 0-6 6-13 6-19 0Z" />
        <path d="M222 95v10m52-20v9m39-17v8" />
        <path d="M359 87c7-8 15-8 22 0-7 7-15 7-22 0Zm21 28c6-7 13-7 19 0-6 6-13 6-19 0Z" />

        <path d="M216 231c17 10 36 15 57 16m93-4c12-4 23-10 32-18" opacity=".7" />
        <path d="M220 246h-9m9 0-5-6m5 6-5 6m179-5h9m-9 0 5-6m-5 6 5 6" />
      </g>

      <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <WarliFigure x={242} y={172} scale={0.78} rotation={-16} />
        <WarliFigure x={357} y={172} scale={0.78} rotation={16} />
        <WarliFigure x={271} y={222} scale={0.68} rotation={-24} />
        <WarliFigure x={337} y={223} scale={0.68} rotation={24} />
      </g>

      <g fill="#f48c36">
        <circle cx="208" cy="138" r="2.4" />
        <circle cx="232" cy="78" r="2.4" />
        <circle cx="379" cy="61" r="2.4" />
        <circle cx="393" cy="151" r="2.4" />
        <circle cx="232" cy="193" r="2.4" />
        <circle cx="374" cy="220" r="2.4" />
      </g>
    </svg>
  );
}
