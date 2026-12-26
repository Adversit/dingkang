import {beacon} from './harbor-water';

/** Fixed to the low rocks between the boat channel and the cliff houses. */
export default function HarborBeacon() {
  return <svg className="harbor-beacon" viewBox="0 0 2172 724" aria-hidden="true">
    <defs>
      <linearGradient id="harbor-stone">
        <stop stopColor="#3e5963"/><stop offset=".15" stopColor="#203743"/>
        <stop offset=".52" stopColor="#48606b"/><stop offset=".88" stopColor="#c8bda3"/>
        <stop offset="1" stopColor="#796c52"/>
      </linearGradient>
      <linearGradient id="harbor-copper">
        <stop stopColor="#211e26"/><stop offset=".58" stopColor="#804131"/>
        <stop offset=".85" stopColor="#cf6840"/><stop offset="1" stopColor="#784027"/>
      </linearGradient>
      <radialGradient id="harbor-lantern">
        <stop stopColor="#fffce1"/><stop offset=".1" stopColor="#ffdd83" stopOpacity=".9"/>
        <stop offset=".32" stopColor="#ffaf42" stopOpacity=".3"/>
        <stop offset="1" stopColor="#ffaf42" stopOpacity="0"/>
      </radialGradient>
    </defs>
    <g transform={`translate(${beacon.x} ${beacon.y})`}>
      <path fill="#0b1a21" d="M-55 142l12-14 14-6 8-6 24-3 19 6 10-1 20 19-24-4-19 6-22-2-21 5-6-4Z"/>
      <path fill="#876f44" d="M-47 131l18-10 11-3 27-4 21 3 10 8-16-5-21-1-27 4Z"/>
      <path fill="url(#harbor-stone)" stroke="#142129" strokeWidth="1.6" d="M-12 18H12L22 120Q0 126-22 120Z"/>
      <path fill="url(#harbor-copper)" d="M-13 30Q0 33 13 30L15 52Q0 55-15 52ZM-17 73Q0 76 17 73L20 96Q0 99-20 96Z"/>
      <path fill="#0a181f" d="M-21 8H21V15L12 21H-12L-21 15ZM-23 117Q0 122 23 117V123Q0 128-23 123Z"/>
      <path stroke="#17242a" strokeWidth="1.8" fill="#ffcd72" d="M-6 118v-11q4-6 8 0v12ZM-3 61h5v8h-5ZM1 37h4v7H1Z"/>
      <path fill="#d69346" d="M-12-10H12V9H-12Z"/>
      <path stroke="#121e24" strokeWidth="2" d="M-12-10V9M12-10V9M-7-10V9M7-10V9M-20 10V1H20V10M-16 1V9M16 1V9M0-19V-31"/>
      <path fill="url(#harbor-copper)" stroke="#12252d" strokeWidth="1.4" d="M-16-10L0-23 16-10Z"/>
      <path stroke="#f3bf70" strokeWidth="1.5" d="M-17-10H17M-21 9H21M-12 21H12"/>
      <circle r="39" fill="url(#harbor-lantern)"/>
      <circle r="5" fill="#ffffeb"/>
    </g>
  </svg>;
}
