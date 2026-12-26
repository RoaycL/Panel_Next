<script setup lang="ts">
import { useId } from 'vue'

defineProps<{ dark?: boolean }>()
// Each card (including the gallery sample) owns its own SVG paint servers.
const id = useId()
const paint = (name: string) => `url(#${id}-${name})`
</script>

<template>
  <div class="ink-landscape" :class="{ moonlit: dark }" aria-hidden="true">
    <i class="orb" />
    <svg viewBox="0 0 720 360" preserveAspectRatio="none" focusable="false">
      <defs>
        <linearGradient :id="`${id}-water`" x2="0" y2="1">
          <stop stop-color="var(--mist)" stop-opacity=".25" />
          <stop offset="1" stop-color="var(--lake)" />
        </linearGradient>
        <linearGradient :id="`${id}-far`" x2="0" y2="1">
          <stop stop-color="var(--jade)" stop-opacity=".68" />
          <stop offset=".85" stop-color="var(--mist)" stop-opacity=".2" />
        </linearGradient>
        <linearGradient :id="`${id}-ridge`" x2=".2" y2="1">
          <stop stop-color="var(--rock)" />
          <stop offset=".6" stop-color="var(--jade)" />
          <stop offset="1" stop-color="var(--mist)" stop-opacity=".3" />
        </linearGradient>
        <linearGradient :id="`${id}-shore`" x2="0" y2="1">
          <stop stop-color="var(--pine)" />
          <stop offset=".78" stop-color="var(--rock)" />
          <stop offset="1" stop-color="var(--jade)" stop-opacity=".56" />
        </linearGradient>
        <linearGradient :id="`${id}-haze`">
          <stop stop-color="var(--paper)" />
          <stop offset=".36" stop-color="var(--paper)" stop-opacity=".88" />
          <stop offset=".62" stop-color="var(--paper)" stop-opacity="0" />
        </linearGradient>
        <filter :id="`${id}-fibres`" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <pattern :id="`${id}-grain`" width="104" height="104" patternUnits="userSpaceOnUse">
          <rect width="104" height="104" :filter="paint('fibres')" />
        </pattern>
        <!-- A wind-bent pine, drawn from its root. -->
        <g :id="`${id}-pine`" fill="currentColor">
          <path d="M-6 2Q-3-7-8-23L-16-40L-13-51L-22-68L-31-73L-21-70L-17-75L-19-68L-13-57L-3-65L-12-53L-12-43Q-5-36 0-47L5-52L10-54L4-49Q0-37-10-37L-3-25L2-30L14-31L20-38L16-29L5-28L-2-21L2-8L7 2ZM-8-25L-23-28L-35-38L-24-32L-37-46L-19-31L-8-29Z" />
          <path d="M-54-70L-48-74L-50-76L-42-76L-37-81L-34-80L-33-83L-25-81L-25-84L-16-86L-9-82L-7-83L2-79L0-77L10-73L6-71L-8-72L-10-69L-20-73L-32-70L-40-72Z" />
          <path d="M-15-61L-11-65L-8-64L-5-68L4-67L8-70L15-69L20-64L22-65L31-61L22-59L15-61L7-58L4-61L-2-59ZM-59-41L-52-44L-54-45L-45-49L-42-48L-37-52L-29-50L-27-47L-20-46L-16-42L-23-43L-27-40L-32-42L-40-39L-45-41Z" />
          <path d="M-2-48L4-54L13-55L20-52L27-52L30-48L37-45L33-43L21-45L18-42L9-44ZM4-34L12-39L22-41L30-37L36-37L41-33L30-32L16-34L11-32Z" />
        </g>
        <path :id="`${id}-bird`" d="M0 0Q9-1 13 5Q16-1 26-5Q17 1 14 9Q9 3 0 0Z" />
        <path :id="`${id}-boat`" d="M0 0Q34 5 78-2L65 6L17 7Q7 5 0 0ZM13 0Q14-11 22-11L39-10Q46-8 47 0L42 1Q40-8 36-8Q32-7 32 1Z" />
      </defs>

      <!-- Distant pass, clouds and the lighter flank of the main mountain. -->
      <path d="M148 200L207 162L230 165L278 142L285 143L324 118L331 120L348 107L362 117L389 128L409 125L437 101L444 104L458 95L476 106L491 107L511 92L526 88L532 80L550 88L571 109L609 107L690 65L720 74V236H148Z" :fill="paint('far')" />
      <path d="M220 191Q318 143 359 157T451 143Q477 131 517 161Q447 149 409 174Z" fill="var(--mist)" opacity=".7" />
      <path d="M291 221L306 185L358 170L386 148L391 151L414 136L434 150L459 153L482 161L521 150L553 118L566 112L577 98L582 100L608 80L618 76L628 58L636 55L640 44L650 52L660 74L669 74L684 88L695 80L720 92V251H291Z" :fill="paint('ridge')" />
      <path d="M640 44L628 75L613 85L602 108L579 129L602 118L591 145L548 169L526 191L578 171L607 143L637 109L629 113L641 96L634 98L651 73ZM652 65L663 107L654 131L678 110L711 108L685 91L665 80Z" fill="var(--rock)" opacity=".34" />
      <path d="M277 219Q352 181 425 186T572 170Q530 186 523 199Q579 186 666 191L535 220L395 234Z" fill="var(--mist)" opacity=".52" />
      <path d="M411 241L438 224L472 219L518 196L545 200L575 181L583 183L601 168L609 170L633 150L662 145L683 120L689 122L701 105L720 101V249Z" :fill="paint('shore')" opacity=".86" />
      <path d="M0 234Q272 244 437 233L720 239V360H0Z" :fill="paint('water')" />
      <path d="M0 121L93 174L189 190L234 218L296 229L335 244L376 252H0Z" :fill="paint('far')" />
      <path d="M394 253L466 246L544 249L579 245L668 251ZM478 300L521 296L552 298L521 301ZM319 327L446 323L487 326L405 326Z" fill="var(--mist)" opacity=".84" />
      <g fill="var(--orb)" opacity=".54">
        <path d="M482 261L520 258L567 260L542 262ZM514 265L559 266L484 268ZM494 276L529 274L548 276ZM472 286L534 284L571 286L510 288ZM495 308L559 306L536 310ZM439 337L528 334L553 338Z" />
      </g>
      <path d="M511 255L537 252L551 246L570 247L593 237L610 234L635 216L659 213L688 184L720 163V266L661 262L616 258Z" :fill="paint('shore')" />
      <g color="var(--rock)">
        <use :href="`#${id}-pine`" transform="translate(602 239) scale(.18)" />
        <use :href="`#${id}-pine`" transform="translate(617 235) scale(-.26 .26)" />
        <use :href="`#${id}-pine`" transform="translate(631 229) scale(.22)" />
        <use :href="`#${id}-pine`" transform="translate(660 221) scale(.39)" />
        <use :href="`#${id}-pine`" transform="translate(685 199) scale(.29)" />
      </g>
      <rect width="720" height="360" :fill="paint('haze')" />
      <g fill="var(--flight)">
        <use :href="`#${id}-bird`" transform="translate(396 86) rotate(-8) scale(.87)" />
        <use :href="`#${id}-bird`" transform="translate(428 68) rotate(9) scale(.59)" />
        <use :href="`#${id}-bird`" transform="translate(455 60) scale(.42)" />
        <use :href="`#${id}-bird`" transform="translate(419 101) rotate(14) scale(.48)" />
      </g>
      <!-- A ferryman and the broken reflection of the hull. -->
      <g transform="translate(362 283)" fill="var(--pine)">
        <path d="M-28 7L27 6L98 7L71 9L116 11L49 11L-18 10L21 9Z" opacity=".46" />
        <use :href="`#${id}-boat`" transform="translate(1 15) scale(1 -.58)" opacity=".22" />
        <use :href="`#${id}-boat`" />
        <path d="M52 1L55-10L54-15L50-15L57-20L64-15H60L59-12L63-5L67-4L60-3L58 0ZM53-1L49 2L55-9Z" />
        <path d="M51-14L80 7" stroke="var(--pine)" stroke-width="1.3" />
      </g>
      <path d="M720 268L701 274L689 288L658 291L646 310L634 316L596 321L579 330L545 333L530 351L492 360H720Z" :fill="paint('shore')" />
      <g color="var(--pine)">
        <use :href="`#${id}-pine`" transform="translate(670 300) rotate(-13) scale(1.02)" />
        <use :href="`#${id}-pine`" transform="translate(711 287) rotate(9) scale(-1.27 1.27)" />
        <use :href="`#${id}-pine`" transform="translate(623 324) rotate(-14) scale(.55)" />
      </g>
      <path d="M720 294L688 302L674 327L643 323L635 334L600 341L582 357L539 360H720Z" fill="var(--pine)" opacity=".8" />
    </svg>
    <svg class="paper-grain" focusable="false"><rect width="100%" height="100%" :fill="paint('grain')" /></svg>
  </div>
</template>

<style scoped>
.ink-landscape {
  --paper: #f7f3e7;
  --mist: #f6f0dc;
  --lake: #a1c2bd;
  --jade: #77a9a1;
  --rock: #35616a;
  --pine: #163d42;
  --flight: #274849;
  --orb: #de6445;
  position: absolute;
  inset: 0;
  overflow: hidden;
  isolation: isolate;
  pointer-events: none;
  container-type: size;
  background: radial-gradient(ellipse at 77% 33%, var(--mist), transparent 55%), linear-gradient(140deg, var(--paper) 30%, #b4d0cb);
}
.moonlit {
  --paper: #142738;
  --mist: #7295a4;
  --lake: #203f54;
  --jade: #4f7789;
  --rock: #19394b;
  --pine: #081c28;
  --flight: #0e2b3c;
  --orb: #ffe8b0;
  background: radial-gradient(ellipse at 73% 31%, #7696a6, transparent 47%), linear-gradient(135deg, var(--paper) 42%, #294e69);
}
.orb {
  position: absolute;
  bottom: min(64cqh, 44.8cqw);
  left: 72%;
  transform: translateX(-50%);
  width: min(13cqw, 26cqh);
  aspect-ratio: 1;
  border-radius: 50%;
  background: linear-gradient(var(--orb), color-mix(in srgb, var(--orb) 50%, var(--mist)));
  box-shadow: 0 0 min(10cqw, 22cqh) color-mix(in srgb, var(--orb) 42%, transparent);
}
svg { position: absolute; inset: auto 0 0; width: 100%; height: min(100cqh, 70cqw); }
.paper-grain { height: 100%; mix-blend-mode: multiply; opacity: .2; }
.moonlit .paper-grain { mix-blend-mode: screen; opacity: .085; }
</style>
