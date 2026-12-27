import { useEffect, useId, useRef } from 'react'
import type { ArtProps } from './Character'

export function Jelly({ pose, animate }: ArtProps) {
  const id = useId()
  const eyes = useRef<SVGGElement>(null)
  const sleeping = pose === 'sleep' || pose === 'doze'
  const happy = pose === 'hello' || pose === 'land'
  const stepping = pose === 'walk' || pose === 'point'
  useEffect(() => {
    if (!animate || sleeping || happy) return
    // A brief blink every few seconds is much cheaper than animating the
    // vector paths all the time, including while the eyes are wide open.
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let timer: number
    function schedule() {
      timer = window.setTimeout(() => {
        if (!reduced.matches) {
          eyes.current?.animate(
            [{ transform: 'none' }, { transform: 'scaleY(.08)' }, { transform: 'none' }],
            { duration: 185, easing: 'ease-in-out' }
          )
        }
        schedule()
      }, 3700 + Math.random() * 4100)
    }
    schedule()
    return () => clearTimeout(timer)
  }, [animate, sleeping, happy])
  return (
    <svg viewBox="0 0 480 316" className="art jelly" aria-hidden="true">
      <defs>
        <radialGradient id={id} cx=".5" cy=".49" r=".58">
          <stop stopColor="#ffb4c9"/>
          <stop offset=".42" stopColor="#ffc6da"/>
          <stop offset=".7" stopColor="#e8def8"/>
          <stop offset=".88" stopColor="#d6f7ff"/>
          <stop offset="1" stopColor="#9ecbeb"/>
        </radialGradient>
        <linearGradient id={id + 'rim'} x2="0" y2="1">
          <stop stopColor="#fff" stopOpacity=".9"/>
          <stop offset=".82" stopColor="#e2f2ff" stopOpacity=".05"/>
          <stop offset="1" stopColor="#726eb8" stopOpacity=".35"/>
        </linearGradient>
      </defs>
      <g className="painted" stroke="#4b5375" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
        {stepping && <>
          <JellyFoot x={154} far />
          <JellyFoot x={315} />
        </>}
        <g className="jelly-body">
          {!stepping && <path className="flipper" d="M115 214C50 213 7 153 14 212Q21 269 113 271Z" fill="#d5efff"/>}
          <g className="gel">
            <path d="M14 244C15 214 61 210 102 142C137 85 164 14 241 13C333 12 361 123 403 164C426 188 469 203 472 241C476 275 451 294 401 284C341 271 314 310 219 307C152 306 133 282 78 284Q6 287 14 244Z" fill={`url(#${id})`} fillOpacity=".96"/>
            <g stroke="none">
              <path d="M23 246C42 257 69 222 107 164C157 87 183 44 237 42C321 38 332 118 386 174Q412 202 458 220C427 202 389 164 363 115C310 12 255 12 222 19C145 37 131 114 85 172Q70 194 34 220Q26 228 23 246Z" fill={`url(#${id}rim)`}/>
              <path d="M21 243C49 288 120 254 163 275Q219 300 311 279C372 262 386 268 426 269Q458 270 467 240Q474 288 417 282C350 263 292 327 168 295Q115 277 61 280Q20 279 21 243Z" fill="#8489c5" opacity=".38"/>
              <g className="gleam" fill="#fff">
                <ellipse cx="181" cy="63" rx="32" ry="13" transform="rotate(-39 181 63)" opacity=".94"/>
                <circle cx="147" cy="101" r="8"/>
                <ellipse cx="403" cy="212" rx="16" ry="7" transform="rotate(38 403 212)" opacity=".77"/>
                <path d="M309 70Q314 93 330 93Q312 96 309 115Q306 95 290 93Q306 91 309 70Z" opacity=".93"/>
                <circle cx="336" cy="112" r="4.5"/>
                <ellipse cx="89" cy="240" rx="14" ry="7" opacity=".58"/>
              </g>
            </g>
          </g>
          <g className="jelly-face" stroke="#453752" strokeWidth="6">
            <g stroke="none" fill="#ff819b" opacity=".65">
              <ellipse cx="158" cy="198" rx="24" ry="10"/>
              <ellipse cx="315" cy="198" rx="24" ry="10"/>
            </g>
            <g className="eyes" ref={eyes}>
              {sleeping || happy ?
                <path d={sleeping ? 'M184 165Q202 180 219 164M264 165Q278 179 293 164' : 'M184 162Q202 134 219 161M264 161Q278 138 293 161'} fill="none" strokeWidth="9"/> :
                <>
                  <ellipse cx="202" cy="152" rx="28" ry="43" fill="#fffef3" strokeWidth="4.5"/>
                  <ellipse cx={stepping ? 190 : 213} cy="149" rx="9" ry="14" fill="#252337" stroke="none"/>
                  <ellipse cx="278" cy="148" rx="15" ry="25" fill="#252337" stroke="none"/>
                  <g fill="#fff" stroke="none">
                    <circle cx={stepping ? 193 : 216} cy="143" r="3.5"/><ellipse cx="282" cy="139" rx="5.5" ry="8"/>
                  </g>
                </>}
            </g>
            {pose === 'lifted' ? <ellipse cx="240" cy="202" rx="10" ry="13" fill="#cf7295"/> :
              happy ? <path d="M217 190Q240 198 263 190Q241 251 217 190Z" fill="#ff87a6"/> :
              <path d={sleeping ? 'M227 204Q240 210 253 204' : 'M217 196Q237 231 260 195'} fill="none"/>}
          </g>
          {stepping && <>
            {pose === 'point' ? (
              <g className="reach">
                <path d="M118 175Q75 167 41 171L-60 150C-105 142 -120 167 -87 183Q-40 204 3 224Q62 253 99 219"
                  fill="#cdeeff"/>
                <path d="M-78 163Q-62 162 -29 172" stroke="#fff" strokeWidth="10" fill="none"/>
                <path d="M-25 209Q38 235 79 215" stroke="#a4c9f0" strokeWidth="8" fill="none"/>
              </g>
            ) : <JellyArm far />}
            <JellyArm />
          </>}
        </g>
      </g>
    </svg>
  )
}

// These two soft pads stay separate from the bell as it squashes over them.
function JellyFoot({ x, far }: { x: number; far?: boolean }) {
  return <g transform={`translate(${x} 238)`}>
    <g className={`jelly-foot ${far ? 'far' : 'near'}`}>
      <path d="M-34 0Q9 -15 45 12C62 62 23 75 -38 68Q-85 62 -55 39Z" fill={far ? '#b9dbf6' : '#d6f7ff'}/>
      <path d="M-45 53L-32 43" fill="none" stroke="#fff" strokeWidth="9"/>
    </g>
  </g>
}

function JellyArm({ far }: { far?: boolean }) {
  return <g transform={far ? 'translate(109 185)' : 'translate(371 185) scale(-1 1)'}>
    <g className={`jelly-arm ${far ? 'far' : 'near'}`}>
      <path d="M3 -15C-58 -32 -123 46 -97 67Q-76 88 -19 47L12 30" fill="#d5efff"/>
      <path d="M-76 28Q-56 9 -40 8" fill="none" stroke="white" strokeWidth="9"/>
    </g>
  </g>
}
