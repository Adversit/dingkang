const fruit = `
  <path fill="#415b3b" d="M56 34Q44 9 16 15Q28 38 56 34M57 31Q64 8 89 11Q80 32 57 31"/>
  <path d="M26 19L51 31M80 15L60 28" stroke="#b6bb68" fill="none"/>
  <path fill="#af3822" d="M48 28C10 17 2 63 25 78Q51 96 76 76C99 55 81 17 48 28"/>
  <path fill="#ee6025" d="M45 29C1 18 9 84 45 81C77 96 101 19 55 28Z"/>
  <path fill="#ff9234" d="M47 35C19 20 7 63 38 75Q28 56 47 35M53 35Q74 44 55 78Q89 43 53 35"/>
  <path fill="#416044" d="M50 28Q39 19 27 29L43 33L34 43Q49 41 52 35Q61 42 68 40L60 32L76 28Q66 21 55 27L62 9L56 7Z"/>
  <path d="M23 51Q24 43 30 41" stroke="#ffe3a3" stroke-width="4" fill="none" stroke-linecap="round"/>`

const fish = `
  <path fill="#4f9290" d="M9 68Q26 81 45 69T88 68Q65 61 45 66T9 68M26 79Q47 85 72 76Q54 91 26 79"/>
  <g transform="rotate(-33 50 50)">
  <path fill="#c04428" d="M33 51Q15 31 4 37L14 50L4 65Q24 62 33 51M44 37Q51 16 68 25L63 36M51 62L40 76Q63 74 67 61"/>
  <path fill="#f57c37" d="M22 51Q59 10 89 49Q65 85 22 51"/>
  <path fill="#ffe1a0" d="M23 51Q65 66 88 49Q65 83 23 51"/>
  <path fill="#bb3620" d="M65 33Q52 53 68 65Q82 61 89 49Q82 36 65 33"/>
  <path d="M39 44q9 5 0 10M47 40q9 5 0 10q9 5 0 10M55 37q9 5 0 10q9 5 0 10M65 33Q52 53 68 65" stroke="#fff0bb" fill="none" stroke-width="2"/>
  <circle cx="75" cy="45" r="5" fill="#fff3c9"/><circle cx="76" cy="45" r="3" fill="#143434"/></g>`

const wheat = `
  <path fill="#487250" d="M49 87Q31 80 11 43Q35 56 49 87M51 87Q75 78 90 45Q64 55 51 87"/>
  ${[-32, 30, 0].map(angle => `<g transform="rotate(${angle} 50 85)" fill="${angle ? '#cd7b1a' : '#efad2f'}">
    <path d="M50 88V13" stroke="#946226" stroke-width="3"/>
    <path d="M50 29Q41 18 50 5Q59 18 50 29"/>
    ${[0, 12, 24].map(y => `<path transform="translate(0 ${y})" d="M48 39Q34 36 37 18Q47 24 48 39M52 39Q66 36 63 18Q53 24 52 39"/>`).join('')}
  </g>`).join('')}
  <path stroke="#b93624" stroke-width="5" d="M39 78L60 72M40 72L60 78"/>`

const bird = `
  <circle cx="66" cy="28" r="17" fill="#e76039"/>
  <path fill="#213e59" d="M45 47Q27 44 7 8Q7 47 31 59L9 86L38 69L31 94L56 62Q74 58 78 45L94 40L77 36Q68 26 55 39Q52 22 33 9Q43 31 45 47"/>
  <path fill="#567e92" d="M14 28Q22 51 43 51Q23 58 14 28M17 43L35 56L28 55Z"/>
  <path fill="#fff1c9" d="M42 63Q59 54 62 43L75 45Q72 62 42 63"/>
  <path fill="#df4b21" d="M61 41L78 42Q73 54 62 50Z"/>
  <circle cx="70" cy="38" r="2" fill="#fff3c9"/>`

const pictures = [fruit, fish, wheat, bird]
export function flower(suit) {
  return `<svg aria-hidden="true" viewBox="0 0 100 100">${pictures[suit]}</svg>`
}

// Painted props at the edges of the table.
export const tea = `<svg viewBox="0 0 240 210" aria-hidden="true">
  <ellipse cx="120" cy="113" rx="99" ry="85" fill="#703e25" stroke="#dca667" stroke-width="5"/>
  ${Array.from({length: 39}, (_, i) => `<path transform="rotate(${i * 360 / 39} 120 113)" d="M120 29L120 49" stroke="#c88547" stroke-width="8"/>`).join('')}
  <circle cx="120" cy="113" r="67" fill="#0f2928" opacity=".48"/>
  <circle cx="116" cy="95" r="67" fill="#9cae9e"/>
  <circle cx="116" cy="86" r="65" fill="#fff5d7" stroke="#447183" stroke-width="3"/>
  ${Array.from({length: 20}, (_, i) => `<path transform="rotate(${i * 18} 116 86)" d="M116 24l6 6 -6 6 -6 -6Z" fill="#40718a"/>`).join('')}
  <circle cx="116" cy="86" r="49" fill="#b36719" stroke="#80431c" stroke-width="5"/>
  <path d="M76 94Q83 127 120 127Q149 124 156 92Q113 110 76 94" fill="#e49926"/>
  <path d="M87 62Q98 48 122 48" stroke="#ffecb4" fill="none" stroke-linecap="round" stroke-width="4"/>
  <path d="M96 91Q126 88 133 66Q102 73 96 91M122 110Q148 94 151 85Q130 89 122 110" fill="#6d560f"/>
</svg>`

export const fan = `<svg aria-hidden="true" viewBox="0 0 300 200">
  ${Array.from({length: 16}, (_, i) => `<g transform="rotate(${i * 8 - 60} 150 175)">
    <path d="M150 175L138 12H162Z" fill="${i%2 ? '#efd193' : '#d6a967'}"/>
    <path d="M150 175L138 12M150 175V117" stroke="#99532a" stroke-width="3"/>
    <path d="M139 24H161M140 31H160" stroke="#a1442b" stroke-width="3"/>
  </g>`).join('')}
  <g transform="translate(100 35)">${bird}</g>
  <circle cx="150" cy="175" r="5" fill="#fac45d"/>
</svg>`
