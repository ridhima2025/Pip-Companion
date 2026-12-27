import { useId } from 'react'
import type { ArtProps } from './Character'

type Paint = (name: string) => string

// Keep the seated illustration for idle reactions. A walk needs weight-bearing legs.
export function Gojo({ pose }: ArtProps) {
  const id = useId()
  const paint = (name: string) => `url(#${id}-${name})`
  const sleepy = pose === 'doze' || pose === 'sleep'
  const excited = pose === 'hello' || pose === 'land'
  const standing = pose === 'walk' || pose === 'point'

  return (
    <svg viewBox="26 0 480 672" className="art gojo" aria-hidden="true">
      <defs>
        <linearGradient id={id + '-hair'} x1=".42" y1=".3" x2=".55" y2="1">
          <stop stopColor="#fffefa"/><stop offset=".64" stopColor="#f4f5ff"/>
          <stop offset="1" stopColor="#cdd7ee"/>
        </linearGradient>
        <linearGradient id={id + '-skin'} x2=".15" y2="1">
          <stop stopColor="#f5b696"/><stop offset=".58" stopColor="#ffdfc9"/>
          <stop offset="1" stopColor="#ffe5d1"/>
        </linearGradient>
        <linearGradient id={id + '-band'} x1=".12" y1="0" x2=".84" y2="1">
          <stop stopColor="#4e4957"/><stop offset=".39" stopColor="#373543"/>
          <stop offset=".83" stopColor="#2c2935"/><stop offset="1" stopColor="#1e202e"/>
        </linearGradient>
        <linearGradient id={id + '-jacket'} x1="0" y1=".1" x2=".7" y2="1">
          <stop stopColor="#4a4655"/><stop offset=".62" stopColor="#353443"/>
          <stop offset="1" stopColor="#242330"/>
        </linearGradient>
        <linearGradient id={id + '-shoe'} x2=".83" y2=".69">
          <stop stopColor="#55505c"/><stop offset="1" stopColor="#353340"/>
        </linearGradient>
        <radialGradient id={id + '-blush'}>
          <stop stopColor="#ff877f" stopOpacity=".55"/><stop offset="1" stopColor="#ffb395" stopOpacity="0"/>
        </radialGradient>
      </defs>
      <g className="painted" strokeLinecap="round" strokeLinejoin="round" strokeWidth="6.5">
        {standing && <g stroke="#211f2b">
          <StepLeg x={198} far paint={paint} />
          <StepLeg x={290} paint={paint} />
        </g>}
        <g className="gojo-body">
          <g stroke="#211f2b">
            {!standing && <path d="M95 569Q127 532 196 547L300 528Q399 526 361 614Q332 668 258 621Q171 608 102 635Z" fill="#2a2834"/>}
            <g className="torso">
              <path d={standing
                ? 'M169 440Q203 399 300 426Q354 432 335 553Q248 582 147 554Q139 487 169 440Z'
                : 'M169 440Q203 399 300 426C356 433 357 483 372 569Q375 593 368 605L316 574Q239 599 164 566L121 553Q126 492 169 440Z'} fill={paint('jacket')}/>
              <path d="M164 463Q166 501 182 519Q244 561 318 506L297 555Q218 569 163 533Z" fill="#24232f" stroke="none"/>
              <path d="M196 449Q193 511 212 580M228 455Q226 499 239 577M279 495L285 532" fill="none" stroke="#24222e" strokeWidth="4"/>
              <path d="M157 532Q230 566 297 531L300 556Q229 586 159 558Z" fill="#262330" strokeWidth="4"/>
              <path d="M164 543Q214 567 261 553" fill="none" stroke="#4d4859" strokeWidth="3"/>
              <path d="M154 422Q150 432 166 450Q187 474 215 475Q270 474 331 438L341 410Q340 398 321 395Z" fill={paint('jacket')}/>
              <path d="M165 430Q224 452 330 413M193 432L201 469M228 431L233 470" fill="none" strokeWidth="4"/>
              <path d="M207 463Q264 468 327 426" fill="none" stroke="#635d71" strokeWidth="3"/>
            </g>
            {standing ? <WalkingArms pointing={pose === 'point'} paint={paint} /> : <>
              <g className="boot back-boot">
                <path d="M116 632Q148 606 126 571C104 533 43 537 58 585Q68 627 94 635Q108 641 116 632Z" fill="#282634"/>
                <path d="M96 638C77 633 53 585 57 562C62 534 97 555 111 586C128 630 112 643 96 638Z" fill={paint('shoe')}/>
                <path d="M78 616L110 607M72 552Q99 560 108 597" fill="none" strokeWidth="4"/>
                <path d="M61 566Q69 553 86 566" fill="none" stroke="#756d77" strokeWidth="4"/>
              </g>
              <g className="arm back-arm">
                <path d="M159 505C136 495 120 520 125 553L137 588Q151 561 189 577C188 541 180 513 159 505Z" fill={paint('jacket')}/>
                <path d="M136 518Q157 511 172 527" fill="none" stroke="#595463" strokeWidth="4"/>
                <path d="M135 578C133 603 143 618 156 614Q166 621 172 614Q183 618 186 607C198 609 194 573 179 568Q150 558 135 578Z" fill={paint('skin')} stroke="#633d37" strokeWidth="5.5"/>
                <path d="M149 597L154 612M163 596L170 612M178 594L184 606" fill="none" stroke="#d4907a" strokeWidth="3.5"/>
              </g>
              <g className="arm wave-arm">
                <path d="M287 473Q315 432 342 459Q365 476 343 540C336 564 319 579 287 595Q261 573 239 577Q240 566 253 551L284 515" fill={paint('jacket')}/>
                <path d="M283 517Q298 499 316 492M245 569Q265 565 286 579" fill="none" strokeWidth="5"/>
                <path d="M303 465Q325 444 340 470" fill="none" stroke="#5d5767" strokeWidth="4"/>
                <path d="M245 577Q257 571 277 586C282 598 271 627 259 627Q250 632 243 624Q233 625 232 615C221 614 230 591 245 577Z" fill={paint('skin')} stroke="#613e37" strokeWidth="5.5"/>
                <path d="M239 603Q234 609 235 617M250 607L245 622M261 609L255 626" fill="none" stroke="#d4907a" strokeWidth="3.5"/>
              </g>
              <g className="boot front-boot">
                <path d="M268 589Q300 549 339 573C377 594 341 655 288 655Z" fill={paint('jacket')}/>
                <path d="M255 636Q256 566 290 565Q327 565 316 615C311 653 288 672 264 658Q251 653 255 636Z" fill={paint('shoe')}/>
                <path d="M257 623L299 638M288 572Q335 589 286 656" fill="none" strokeWidth="4"/>
                <path d="M264 608Q272 566 292 579" fill="none" stroke="#746f7d" strokeWidth="4"/>
              </g>
            </>}
          </g>
          <g className="head">
            {/* Ears and face share the head pivot. */}
            <g stroke="#693e38">
              <path d="M116 311C85 302 74 341 98 365L126 366Z" fill="#f5af90"/>
              <path d="M108 275Q83 353 109 381C143 429 275 447 342 394C393 424 438 352 402 326L375 265Z" fill={paint('skin')}/>
              <path d="M102 333Q129 349 174 331Q199 320 229 334Q287 364 359 341L350 358L382 322L110 300Z" fill="#f4b193" opacity=".64" stroke="none"/>
              <path d="M369 359C378 342 403 336 398 361Q391 376 369 382Q380 369 369 359Z" fill="#ef9f81" stroke="#c2735f" strokeWidth="4"/>
              <path d="M367 380Q386 376 386 359Q399 353 397 362Q389 380 367 380" stroke="none" fill="#ffc4a9"/>
              <path d="M344 316L353 356L382 321" fill="#c0c5dc" stroke="#846d6c" strokeWidth="4"/>
            </g>
            <g className="blush" stroke="none">
              <ellipse cx="131" cy="350" rx="39" ry="24" fill={paint('blush')}/>
              <ellipse cx="298" cy="355" rx="50" ry="27" fill={paint('blush')}/>
              <path d="M116 354L124 347M128 355L137 347M140 355L148 348M280 360L292 350M295 362L307 352M310 361L319 353" fill="none" stroke="#e89983" strokeWidth="3"/>
            </g>
            <g className="smile" stroke="#8c473b" strokeWidth="6">
              {sleepy ? <path d="M189 369Q205 373 220 367" fill="none"/> :
                pose === 'lifted' ? <ellipse cx="208" cy="369" rx="10" ry="12" fill="#bf6b62"/> :
                excited ? <>
                  <path d="M176 357Q205 368 239 357C232 397 185 399 176 357Z" fill="#a04d4c"/>
                  <path d="M190 377Q207 365 224 377Q208 393 190 377Z" fill="#ff9e9e" stroke="none"/>
                </> : <path d="M178 361C183 377 222 377 238 364" fill="none"/>}
            </g>
            <Hair paint={paint} />
            <g className="blindfold" stroke="#221e29">
              <path d="M96 259C96 233 101 231 121 225C191 200 329 211 398 266Q428 286 417 305L410 331C397 318 386 325 367 332Q288 359 226 321Q204 308 183 319C133 343 100 329 98 303Q94 282 96 259Z" fill={paint('band')}/>
              <path d="M101 253Q129 218 238 220Q298 223 350 245C289 228 218 225 166 237Z" fill="#68606c" opacity=".53" stroke="none"/>
              <path d="M102 281Q111 272 131 269L101 288M130 291Q152 273 191 273Q153 281 130 291M362 269Q393 280 417 307L414 320Q395 287 362 269M344 309Q383 310 405 326Q380 316 344 309" fill="#211f2b" opacity=".72" stroke="none"/>
              <path d="M105 248L102 269" stroke="#696778" strokeWidth="4"/>
            </g>
          </g>
        </g>
      </g>
    </svg>
  )
}

// The shin folds under the thigh during the swing. The shoe rolls off its toe.
function StepLeg({ x, far, paint }: { x: number; far?: boolean; paint: Paint }) {
  const cloth = far ? '#292735' : paint('jacket')
  return <g transform={`translate(${x} 526)`}>
    <g className={`step-leg ${far ? 'far' : 'near'}`}>
      <path d="M-36 6Q0 -10 36 6L30 67Q6 85 -29 69Z" fill={cloth}/>
      <g className="shin">
        <path d="M-29 55Q-6 45 30 53L25 108L-26 107Z" fill={cloth}/>
        <path d="M-22 58L7 66L-11 71M-18 91L15 95" stroke="#514e61" strokeWidth="4" fill="none"/>
        <g className="step-boot">
          <path d="M-24 90L24 91L29 127Q-2 138 -68 130C-78 108 -56 106 -35 103Z" fill={paint('shoe')}/>
          <path d="M-69 122Q-17 128 27 119L27 131Q-12 139 -69 132Z" fill="#272533" strokeWidth="5"/>
          <path d="M-53 112L-36 109M-28 100L-10 104" stroke="#777182" strokeWidth="4" fill="none"/>
        </g>
      </g>
    </g>
  </g>
}

function WalkingArms({ pointing, paint }: { pointing: boolean; paint: Paint }) {
  return <>
    {pointing ? (
      <g className="reach">
        <path d="M171 442Q133 426 98 435L45 417L27 472Q93 506 159 495Q181 482 171 442Z" fill={paint('jacket')}/>
        <path d="M55 423L39 474M107 443L93 467" fill="none" strokeWidth="5"/>
        <path d="M143 444Q127 440 103 445L64 433" fill="none" strokeWidth="4" stroke="#655f70"/>
        {/* An extended index finger, with the thumb resting over the curled fingers. */}
        <path d="M40 429Q18 414 3 414L-42 405C-60 402 -66 421 -47 427L-19 435C-30 441 -25 454 -16 455Q-17 467 -5 468Q4 478 17 468L31 462Z"
          fill={paint('skin')} stroke="#633d37" strokeWidth="5.5"/>
        <path d="M19 438Q-4 422 -15 435Q-16 445 3 448M-16 454L-6 455M-5 467L3 461"
          fill="none" stroke="#cc8069" strokeWidth="4"/>
      </g>
    ) : <SwingArm x={162} far paint={paint}/>}
    <SwingArm x={318} paint={paint}/>
  </>
}

function SwingArm({ x, far, paint }: { x: number; far?: boolean; paint: Paint }) {
  return <g transform={`translate(${x} 461)`}>
    <g className={`swing-arm ${far ? 'far' : 'near'}`}>
      <path d="M-27 19Q-26 -21 9 -17Q38 -13 35 37L22 99Q-5 115 -40 90L-23 51Z" fill={paint('jacket')}/>
      <path d="M-21 51L2 56M-33 82Q-13 96 23 90" strokeWidth="5" fill="none"/>
      <path d="M-12 0Q18 -16 25 20" fill="none" stroke="#655f70" strokeWidth="5"/>
      <path d="M-35 94Q-51 118 -35 128C-33 137 -18 137 -12 133Q3 139 10 126Q21 118 14 102Z"
        fill={paint('skin')} stroke="#633d37" strokeWidth="5.5"/>
      <path d="M-26 119L-29 130M-10 121L-12 132" stroke="#d4907a" strokeWidth="4" fill="none"/>
    </g>
  </g>
}

function Hair({ paint }: { paint: Paint }) {
  return (
    <g className="hair" stroke="#554a50">
      <path d="M100 244Q75 235 44 247Q60 225 85 211Q53 196 34 197Q48 183 86 175Q57 153 47 110Q72 127 112 135Q97 116 102 49Q120 76 156 105Q152 70 179 14Q213 42 225 75Q229 55 280 6Q290 32 288 76Q319 44 390 23Q378 70 365 102Q412 87 447 67Q440 113 421 145Q453 142 479 136Q463 165 438 182Q473 191 497 216L443 233Q461 256 482 276Q457 278 436 275L448 311L403 280Q247 202 100 244Z" fill={paint('hair')} strokeWidth="6.5"/>
      <g fill="#c3c8df" stroke="none">
        <path d="M53 240Q77 212 110 213L88 199Q125 201 150 221L102 246Q83 233 53 240Z"/>
        <path d="M145 170Q167 202 199 214L173 215Q154 202 145 170ZM212 160Q212 194 226 217L215 219Q204 195 212 160ZM266 219Q288 194 316 191Q294 200 279 222ZM318 231Q345 207 381 215Q349 217 336 236Z"/>
        <path d="M363 243Q388 244 411 258L389 221Q413 228 435 251L428 230Q452 260 473 272L432 269L442 302L391 271Z"/>
      </g>
      <path d="M141 212Q125 198 103 193M175 181Q142 169 132 137Q146 159 158 164M186 145Q167 117 181 76Q186 112 211 145M221 145Q222 111 266 76Q257 103 256 130M237 211Q254 129 336 95Q314 116 305 144M293 172Q338 121 381 136Q348 149 333 178M347 184Q372 167 408 178" stroke="#babacb" fill="none" strokeWidth="3.7"/>
      <path d="M186 35Q172 66 167 89M269 30Q248 51 240 72M367 46L296 87M416 102L361 120M448 155Q431 161 408 161" stroke="white" strokeWidth="9" fill="none"/>
    </g>
  )
}
