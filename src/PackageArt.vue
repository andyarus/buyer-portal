<template>
  <svg aria-hidden="true" class="package-art" viewBox="0 0 282 184" fill="none">
    <defs>
      <linearGradient id="box-face" x1="0" x2="1" y1="0" y2="1">
        <stop stop-color="#84adff"/><stop offset="1" stop-color="#4e7ef5"/>
      </linearGradient>
      <linearGradient id="box-top" x2="1" y2="0.25">
        <stop stop-color="#ccdeff"/><stop offset=".95" stop-color="#97bcff"/>
      </linearGradient>
      <linearGradient id="box-shade" x1="0" y1="0" x2="1" y2="1">
        <stop stop-color="#2556df"/><stop offset="1" stop-color="#6598ff"/>
      </linearGradient>
      <linearGradient id="metal" x1=".5" y1="0" x2=".7" y2="1">
        <stop stop-color="#fff"/><stop offset="1" stop-color="#d8e8ff"/>
      </linearGradient>
      <linearGradient id="seal" x2=".8" y2=".9">
        <stop stop-color="#5f97ff"/><stop offset="1" stop-color="#1b4dda"/>
      </linearGradient>
      <filter id="drop" x="-40%" width="180%" y="-60%" height="230%">
        <feGaussianBlur stdDeviation="6"/>
      </filter>
    </defs>
    <g stroke="#8eb3f8" stroke-width=".8" opacity=".72">
      <path d="m27 111 147-74 90 44-144 76zM63 94l92 46m-56-65 91 46M137 56l91 46M58 127l144-76M87 141l143-76" opacity=".48"/>
      <path d="M14 82q38-18 68 2M186 73q49 10 79-37" stroke-dasharray="4 5" stroke-width="1.6" stroke-linecap="round"/>
      <circle cx="13" cy="82" r="3.2" fill="white" stroke-width="2"/>
      <circle cx="265" cy="36" r="3.2" fill="white" stroke-width="2"/>
      <path d="M77 26v13m-6.5-6.5h13M233 128v12m-6-6h12" stroke-width="2" stroke-linecap="round"/>
    </g>
    <path d="m72 116 77-37 83 35-87 44Z" fill="#6f9cea" opacity=".38" filter="url(#drop)"/>
    <path d="M77 54l71 32-1 69-68-33q-2-1-2-5Z" fill="url(#box-face)"/>
    <path d="M147 86l66-33v63q0 4-4 6l-62 33Z" fill="url(#box-shade)"/>
    <path d="m77 54 65-31q3-1 5 0l66 30-66 34Z" fill="url(#box-top)"/>
    <path d="m103 42 18-9 70 31-19 10Z" fill="url(#metal)"/>
    <path d="m172 74 19-10v22l-5 1-4 4-5 1-5 5z" fill="#cbe0ff"/>
    <path d="m78 55 69 32 65-33m-65 33v67" stroke="#d2e3ff" stroke-width="1.5" opacity=".8"/>
    <g transform="matrix(1 .47 0 1 88 86)">
      <rect width="33" height="27" rx="3" fill="url(#metal)" opacity=".97"/>
      <path d="M6 7h19M6 11h10" stroke="#648bef" stroke-width="2" stroke-linecap="round"/>
      <path d="M6 16v6m2-6v6m3-6v6m4-6v6m3-6v6m3-6v6m2-6v6m4-6v6" stroke="#5177da" stroke-width="1.45"/>
    </g>
    <circle cx="203" cy="121" r="26" fill="#173a9c" opacity=".27" filter="url(#drop)"/>
    <circle cx="207" cy="113" r="26" fill="url(#seal)" stroke="#edf5ff" stroke-width="4"/>
    <path d="m196 113 7 7 15-16" stroke="white" stroke-linecap="round" stroke-linejoin="round" stroke-width="4.8"/>
  </svg>
</template>
