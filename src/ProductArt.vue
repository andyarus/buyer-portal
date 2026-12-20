<script setup lang="ts">
import { useId } from 'vue'

defineProps<{ id: number }>()
// Every instance can be repeated in the same document, including within a dialog.
const uid = useId()
const key = (part: string) => uid + '-' + part
const refId = (part: string) => '#' + key(part)
const paint = (part: string) => 'url(' + refId(part) + ')'

const highlights: [number, string][] = [
  [0, '#d96326'], [.08, '#f8944c'], [.19, '#ffba74'], [.23, '#ffcb92'],
  [.32, '#f58c43'], [.62, '#d95a22'], [.9, '#932c0e'], [1, '#b54a1e']
]
// Side of a cylinder with an elliptical cut or a ring projecting around its neck.
function tube(length: number, r = 15, ring = false) {
  const arc = `A${r * .48} ${r} 0 0`
  return `M0 ${-r}H${length}${arc} ${ring ? 0 : 1} ${length} ${r}H0${arc} 1 0 ${-r}Z`
}
</script>

<template>
  <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient :id="key('pvc')" x2="0" y2="1">
        <stop v-for="[offset, color] in highlights" :key="offset" :offset="offset" :stop-color="color" />
      </linearGradient>
      <radialGradient v-if="id === 3 || id === 4" :id="key('bend')" gradientUnits="userSpaceOnUse" cx="33" cy="-30" r="45">
        <stop v-for="[offset, color] in highlights" :key="offset" :offset="(1 + 2 * offset) / 3" :stop-color="color" />
      </radialGradient>
      <linearGradient :id="key('inside')" x1="0" y1="0" x2=".2" y2="1">
        <stop stop-color="#391409" />
        <stop offset=".62" stop-color="#732305" />
        <stop offset="1" stop-color="#da6729" />
      </linearGradient>
      <linearGradient :id="key('lip')" x2=".9" y2=".9">
        <stop stop-color="#ffc080" />
        <stop offset=".5" stop-color="#ed7532" />
        <stop offset="1" stop-color="#be4719" />
      </linearGradient>
      <radialGradient :id="key('shadow')">
        <stop stop-color="#281a1a" stop-opacity=".29" />
        <stop offset="1" stop-color="#281a1a" stop-opacity="0" />
      </radialGradient>

      <template v-if="id === 5 || id === 10">
        <linearGradient :id="key('joint')" gradientUnits="userSpaceOnUse" x1="38" y1="0" x2="45" y2="-7">
          <stop stop-color="white" />
          <stop offset="1" stop-color="white" stop-opacity="0" />
        </linearGradient>
        <mask :id="key('fade')"><rect y="-16" width="70" height="32" :fill="paint('joint')" /></mask>
      </template>
      <g v-if="id === 3 || id === 4" :id="key('bore')">
        <ellipse rx="7.2" ry="15" :fill="paint('lip')" />
        <ellipse rx="6.3" ry="13.5" :fill="paint('inside')" />
      </g>
      <g v-if="id !== 7" :id="key('rim')">
        <path d="M0 -18H7C11 -18 9 -16 13 -15.6C3 -15 3 15 13 15.6C9 16 11 18 7 18H0Z" :fill="paint('pvc')" />
        <path d="M8.8 -17.6C-2 -14 -2 14 8.8 17.6L12 15.8C2 12 2 -12 12 -15.8Z" fill="#631907" opacity=".47" />
        <path d="M7 -17.7C-3 -12 -3 12 7 17.7" stroke="#ffbd80" fill="none" stroke-width=".9" />
      </g>
      <g v-if="id !== 7" :id="key('socket')">
        <path d="M0 -16.4H18Q20 -16.4 21 -15H23C14 -14 14 14 23 15H21Q20 16.4 18 16.4H0Z" :fill="paint('pvc')" />
        <path d="M19 -16C9 -14 9 14 19 16L22 15C13 10 13 -10 22 -15Z" fill="#822509" opacity=".5" />
        <use :href="refId('rim')" />
        <ellipse rx="8.64" ry="18" :fill="paint('lip')" />
        <ellipse rx="7.7" ry="16.4" :fill="paint('inside')" />
        <ellipse cx=".5" rx="7.1" ry="14.8" fill="none" stroke="#301b15" stroke-width="1.55" />
        <path d="M-1 -14C-8 -11 -7 9 -2 13" stroke="#f38d4b" stroke-width=".9" fill="none" opacity=".64" />
      </g>
    </defs>

    <g :fill="paint('shadow')">
      <ellipse v-if="id === 1 || id === 8" cx="27" cy="88" rx="24" ry="6" />
      <ellipse v-else-if="id === 2" cx="32" cy="82" rx="24" ry="6" />
      <ellipse v-else-if="id === 5 || id === 10" cx="35" cy="91" rx="27" ry="6" />
      <ellipse v-else cx="49" cy="86" rx="41" ry="7.5" />
    </g>
    <!-- Long, short and large-diameter pipes -->
    <g v-if="id === 1 || id === 2 || id === 8" :transform="
      id === 1 ? 'translate(16 75) rotate(-37) scale(1.035 .86)' :
      id === 2 ? 'translate(18 65) rotate(-25) scale(1.03 1.08)' : 'translate(18 71) rotate(-34) scale(.955 1.24)'">
      <path :d="tube(id === 2 ? 68 : 84)" :fill="paint('pvc')" />
      <use :href="refId('socket')" />
    </g>
    <!-- The bends share a radius and a profile with the two straight sections. -->
    <g v-else-if="id === 3 || id === 4"
      :transform="id === 3 ? 'translate(15 72) rotate(-17)' : 'translate(15 68) rotate(5)'">
      <path d="M2 -15H34.5V15H2Z" :fill="paint('pvc')" />
      <path :fill="paint('bend')" :d="id === 3
        ? 'M33 -15A15 15 0 0 0 43.61 -19.39L64.82 1.82A45 45 0 0 1 33 15Z'
        : 'M33 -15A15 15 0 0 0 48 -30H78A45 45 0 0 1 33 15Z'" />
      <g :transform="id === 3 ? 'translate(54.2 -8.8) rotate(-45)' : 'translate(63 -30) rotate(-90)'">
        <path d="M-1 -15H22V15H-1Z" :fill="paint('pvc')" />
        <use :href="refId('bore')" transform="translate(22 0) scale(.72 1)" />
      </g>
      <use :href="refId('socket')" />
    </g>
    <!-- Equal and reducing wyes -->
    <g v-else-if="id === 5 || id === 10">
      <g transform="translate(33 14) rotate(90) scale(1 -1)">
        <path :d="tube(71)" :fill="paint('pvc')" />
        <use :href="refId('socket')" />
      </g>
      <g :transform="id === 5 ? 'translate(75 29) rotate(135) scale(1 -1)' : 'translate(75 29) rotate(135) scale(1 -.7)'">
        <path d="M1 -15H38L68 15H1Z" :mask="paint('fade')" :fill="paint('pvc')" />
        <use :href="refId('socket')" />
      </g>
    </g>
    <!-- Coupling -->
    <g v-else-if="id === 6" transform="translate(23 65) rotate(-29) scale(1.36)">
      <path :d="tube(45,16.3)" :fill="paint('pvc')" />
      <path d="M32 -16Q35 -18 37 -18H44A8 18 0 0 1 44 18H37Q35 18 32 16C22 14 22 -14 32 -16Z" :fill="paint('pvc')" />
      <path d="M37 -17.5C26 -14 26 14 37 17.5" stroke="#ffae6e" fill="none" />
      <path d="M33 -16.3C23 -14 23 14 33 16.3" stroke="#a53c0b" stroke-opacity=".6" fill="none" />
      <path :d="tube(1,16.5,true)" transform="translate(24)" fill="#8b310d" opacity=".48" />
      <use :href="refId('socket')" />
    </g>
    <!-- Closed cap -->
    <g v-else-if="id === 7" transform="translate(47 35) rotate(80) scale(2.05 -2.1)">
      <path :d="tube(17,15)" :fill="paint('pvc')" />
      <path d="M0 -17H2.5Q3.5 -17 3.5 -15C-5 -14 -5 14 3.5 15Q3.5 17 2.5 17H0Z" :fill="paint('pvc')" />
      <ellipse rx="8.16" ry="17" :fill="paint('lip')" />
      <ellipse cx=".4" rx="7.1" ry="15.2" fill="none" stroke="#993b0e" stroke-width=".65" />
      <ellipse rx="6.8" ry="14.5" fill="none" stroke="#ffb06a" stroke-width=".55" />
    </g>
    <!-- Non-return valve and inspection hatch -->
    <g v-else-if="id === 9">
      <g transform="translate(14 70) rotate(-23) scale(.74 .78)">
        <path :d="tube(100)" :fill="paint('pvc')" />
      </g>
      <linearGradient :id="key('flap')" x2=".1" y2="1">
        <stop stop-color="#a33107" />
        <stop offset=".38" stop-color="#ef742e" />
        <stop offset="1" stop-color="#b5370b" />
      </linearGradient>
      <path d="M25 39L61 51V81L25 69Z" :fill="paint('flap')" />
      <path d="M61 51L82 36V62Q82 71 61 81Z" :fill="paint('inside')" />
      <path d="M61 54V78" stroke="#ff8f40" stroke-width=".9" opacity=".55" />
      <path d="M63 54V76" stroke="#35180d" stroke-width=".65" opacity=".35" />
      <path d="M45 54A8 12 0 0 1 52 74L43 73Z" fill="#842005" opacity=".65" />
      <path d="M20 56L39 49A8 13 0 0 1 49 73L30 79Z" :fill="paint('pvc')" />
      <path d="M21 33L52 20L85 32V40L57 55L21 42Z" fill="#812c12" />
      <path d="M21 33L52 20L85 32L57 49Z" :fill="paint('lip')" stroke="#fd9d55" />
      <path d="M21 33L57 49V54L21 40Z" fill="#d86128" />
      <path d="M39 28V19L47 14L68 21L68 29L60 34Z" fill="#30272a" />
      <path d="M39 19L47 14L68 21L60 26Z" fill="#655d60" />
      <path d="M40 23L60 30L67 25" fill="none" stroke="#110a08" stroke-width="2.4" />
      <path d="M43 19L47 17L62 22L59 23Z" fill="#e55115" />
      <g fill="#dedad6" stroke="#6c5341" stroke-width=".6">
        <ellipse cx="30" cy="33" rx="2.2" ry="1.6" />
        <ellipse cx="56" cy="44" rx="2.2" ry="1.6" />
        <ellipse cx="76" cy="32" rx="2.2" ry="1.6" />
      </g>
      <use :href="refId('socket')" transform="translate(14 70) rotate(-23) scale(1.07 .8)" />
    </g>
  </svg>
</template>
