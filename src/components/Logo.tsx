import { useId, type CSSProperties } from "react";

// Sun mark (Figma "Group", 2026-12-19): the notched sun with the horizon cut out
// of its base, folded into three greens. Two fold lines run from the top edge
// down to the centre of the horizon: left face dark, middle face mid, right face light.
const MARK_PATH =
  "M17.1725 0.0425803C17.5216 -0.0667806 17.8538 0.0317233 17.9916 0.370474C18.567 1.78418 19.6643 5.69699 19.9803 6.35098C20.4634 7.34972 21.5613 8.1001 22.1406 6.61653C22.854 4.78963 23.3659 2.83905 24.0106 0.949227C24.2242 0.322805 24.9014 -0.00592547 25.5324 0.193892C26.8799 0.620603 28.2229 1.06105 29.5614 1.51511C30.211 1.73547 30.5587 2.43908 30.3368 3.08812C29.7802 4.71556 29.1998 6.34899 28.7447 7.99672C28.5966 8.53325 28.4594 9.32232 28.7864 9.81477C28.912 10.004 29.0789 10.1303 29.3088 10.1583C30.0418 10.2474 33.3419 7.74607 35.0953 6.42878C35.6078 6.04384 36.3147 6.13025 36.7037 6.63951C37.4825 7.65851 38.5593 9.15693 39.2915 10.2126C39.6516 10.7318 39.5511 11.4345 39.0489 11.818C38.0306 12.5957 36.9398 13.3157 35.9122 14.0585C35.3775 14.4451 34.7669 14.8267 34.3062 15.2995C34.0379 15.5748 33.7581 15.9483 33.7012 16.3374C33.6674 16.5672 33.704 16.7793 33.8661 16.9542C34.3675 17.4943 38.5563 17.4124 40.7569 17.3582C41.4198 17.3419 41.9676 17.8489 41.9837 18.5118C42.0167 19.8611 41.9921 21.4098 41.9757 22.7853C41.9676 23.4767 41.4057 24.0356 40.7142 24.0355L31.927 24.0336L30.5137 24.0338C30.5137 24.0214 30.5138 24.0088 30.5138 23.9963C30.5138 18.713 26.2309 14.43 20.9475 14.4299C15.6642 14.4299 11.3812 18.713 11.3812 23.9963C11.3812 24.0101 11.3813 24.0237 11.3814 24.0375L1.25403 24.0394C0.563972 24.0396 0.00306627 23.4824 0.00126231 22.7923C-0.00242779 21.3808 0.00199061 19.9693 0.0142801 18.5577C0.0202045 17.8774 0.569446 17.3271 1.24989 17.3276C3.12037 17.3287 5.00574 17.3753 6.86911 17.334C7.35485 17.3232 7.89459 17.2856 8.28238 16.9976C8.39999 16.9103 8.48385 16.7814 8.50751 16.6368C8.69815 15.4714 6.6308 14.2817 5.85205 13.7213C4.99304 13.1087 4.13715 12.4916 3.28449 11.8702C2.72782 11.4645 2.6053 10.685 3.00514 10.1241C3.81291 8.99118 4.6607 7.7922 5.49275 6.69157C5.89538 6.15901 6.64804 6.05372 7.18797 6.44639C8.51258 7.40983 9.82878 8.39429 11.1614 9.34184C11.698 9.72334 12.3229 10.135 12.9945 10.1189C13.1466 10.1153 13.3033 10.0719 13.4114 9.96469C13.4439 9.93242 13.4737 9.89343 13.5046 9.84034C13.9892 9.01017 12.6114 5.09648 11.8656 3.01706C11.6478 2.40969 11.937 1.75124 12.5447 1.53442C13.9176 1.04455 15.8949 0.443065 17.1725 0.0425803Z";
// The two side faces, cut to the outline above.
const FACE_L = "M-0.07 -0.15H10.2834L13.4114 9.96469L20.9475 23.9963V24.94H-0.07Z";
const FACE_R = "M42.9 -0.15H32.0821L28.7864 9.81477L20.9475 23.9963V24.94H42.9Z";

const W = 42;
const H = 24.04;

/** The raw geometry, for drawings that place the mark themselves (the design system page). */
export const MARK = {
  path: MARK_PATH,
  faceL: FACE_L,
  faceR: FACE_R,
  w: W,
  h: H,
  /** Centre and radius of the horizon cut-out; the fold lines meet here. */
  sun: { cx: 20.9475, cy: 23.9963, r: 9.5663 },
  /** Where each fold line bends, and where it meets the top edge. */
  folds: [
    [10.2834, 0, 13.4114, 9.96469],
    [32.0821, 0, 28.7864, 9.81477],
  ],
};

/** The three faces, clipped to the outline. Place inside an <svg> in mark units. */
export function MarkArt({ id }: { id: string }) {
  return (
    <>
      <clipPath id={id}>
        <path d={MARK_PATH} />
      </clipPath>
      <g clipPath={`url(#${id})`} className="mark-art">
        <path d={MARK_PATH} fill="var(--logo-mark)" />
        <path d={FACE_L} fill="var(--logo-shade)" />
        <path d={FACE_R} fill="var(--logo-light)" />
      </g>
    </>
  );
}

// Second candidate (Figma "Group 2"): a sheet folded into three faces, in the
// same three greens. 228 x 213, nearly square.
const FOLD = {
  w: 228,
  h: 213,
  shade:
    "M23.9188 74.4092C30.9527 69.1151 40.9948 64.4979 48.696 59.9829C51.1368 58.552 53.9199 56.4327 56.3038 55.1505C62.3746 51.574 69.0981 48.37 75.0883 44.7048C80.5959 41.3351 85.4561 38.3147 91.2222 35.2836C98.418 31.5012 105.371 26.8229 112.475 22.82L138.704 7.74552C142.928 5.32738 148.41 2.63089 152.265 0C149.676 5.30302 147.367 8.24965 144.552 13.1185L128.331 41.2061L81.9242 121.748C80.5404 122.861 76.8209 130.29 75.6183 132.354L60.338 158.732L38.4674 196.114C36.8834 198.859 31.679 209.096 30.1203 210.915C29.7723 211.491 29.4473 211.983 29.1972 212.613C29.0308 212.702 29.0614 212.654 28.7958 212.615C23.6076 203.995 19.267 195.057 13.766 186.56C10.1937 181.041 7.23761 174.556 3.85441 168.909C2.63311 166.871 1.20458 165.008 0 162.959C0.833818 158.797 2.50338 154.603 3.60384 150.48C8.23844 133.117 12.325 115.689 17.5428 98.4912C19.9325 90.6145 21.4507 82.3361 23.9188 74.4092Z",
  light:
    "M93.8978 149.193C95.1943 149.558 97.9721 148.393 99.4348 148.052C106.309 146.449 112.97 144.101 119.774 142.279L213.279 117.548C218.095 116.241 223.231 114.453 227.764 113.288C223.85 130.682 218.515 148.083 213.883 165.304C212.585 170.131 211.536 175.329 209.978 180.04L100.293 199.839L51.9256 208.828C46.0495 209.87 34.8416 212.169 29.1973 212.613C29.4474 211.983 29.7723 211.491 30.1204 210.915C34.1189 209.827 39.4297 202.195 42.6103 199.298C46.4849 195.687 50.5087 192.123 54.0188 188.143C57.3352 184.115 61.6175 181.081 65.1104 177.236C69.6421 172.249 74.599 167.484 79.4881 162.856C82.1105 160.373 90.864 150.22 93.8978 149.193Z",
  mid: "M191.061 25.6581C192.358 27.657 193.419 29.9485 194.606 32.0261C196.695 35.6814 198.742 39.4783 200.871 43.101L213.135 64.2856C215.352 68.0832 218.204 72.4991 220.218 76.3054C211.816 80.8498 203.892 85.5129 195.712 90.4191C191.764 92.7876 187.585 94.9013 183.566 97.1544C181.26 98.4473 178.777 100.371 176.532 101.585C169.601 105.332 162.956 109.434 155.938 113.01C154.043 113.976 151.091 116.49 149.179 117.436C144.205 119.9 139.612 122.722 134.802 125.412C129.774 128.225 124.792 131.608 119.793 134.297C113.072 137.913 106.529 141.574 100.027 145.577C98.2427 146.676 95.5363 148.076 93.8977 149.193C90.864 150.22 82.1105 160.373 79.488 162.856C74.5989 167.484 69.642 172.249 65.1104 177.236C61.6174 181.081 57.3352 184.115 54.0188 188.143C50.5087 192.123 46.4848 195.687 42.6103 199.298C39.4297 202.195 34.1189 209.827 30.1204 210.915C31.6791 209.096 36.8834 198.859 38.4675 196.114L60.3381 158.732L75.6183 132.354C76.821 130.29 80.5404 122.861 81.9243 121.748C83.9649 120.873 92.5199 112.662 94.3343 111.029L111.421 95.8695C114.108 93.4977 116.97 91.3463 119.606 89.0235L191.061 25.6581Z",
};

function FoldArt() {
  return (
    <g className="mark-art">
      <path d={FOLD.shade} fill="var(--logo-shade)" />
      <path d={FOLD.light} fill="var(--logo-light)" />
      <path d={FOLD.mid} fill="var(--logo-mark)" />
    </g>
  );
}

// Third candidate (Figma "Group", second file of that name, 2026-12-19): a
// round sun whose rays fan out from its left edge, cut by six white wedges.
// Mid green behind, dark face over the top half, light face over the bottom.
// 192 x 192.
const BURST = {
  w: 192,
  h: 192,
  outline:
    "M55.1959 9.10268L28.2821 64.2844L83.4467 0.822846C95.4647 -0.760878 107.674 -0.0541523 119.429 2.90566L35.9962 75.427L144.183 12.9683C155.712 19.6602 165.722 28.6802 173.573 39.4535L39.4247 88.2839L189.405 73.8414C192.86 88.4104 192.86 103.586 189.405 118.155L39.4247 103.712L173.573 152.543C165.722 163.316 155.712 172.336 144.183 179.028L35.9962 116.569L119.429 189.09C107.674 192.05 95.4647 192.757 83.4467 191.173L28.2821 127.712L55.1959 182.893C38.6943 175.145 24.7401 162.858 14.9655 147.47C5.19088 132.082 0 114.228 0 95.9981C0 77.7678 5.19088 59.9145 14.9655 44.5262C24.7401 29.138 38.6943 16.8511 55.1959 9.10268Z",
  top: "M-13.717 -13.714H209.136V53.1418L39.4247 88.2839L-0.00303364 95.998H-13.717V-13.714Z",
  bottom: "M-13.717 209.139H209.136V138.854L39.4247 103.712L-0.00303364 95.998H-13.717V209.139Z",
};

function BurstArt({ id }: { id: string }) {
  return (
    <>
      <clipPath id={id}>
        <path d={BURST.outline} />
      </clipPath>
      <g clipPath={`url(#${id})`} className="mark-art">
        <path d={BURST.outline} fill="var(--logo-mark)" />
        <path d={BURST.top} fill="var(--logo-shade)" />
        <path d={BURST.bottom} fill="var(--logo-light)" />
      </g>
    </>
  );
}

export type LogoId = "sun" | "fold" | "burst";

/** The logos the nav picker offers. `hk` is the height next to the sun mark's: the fold
 *  and the burst are about square, so they stand taller to carry the same weight. */
export const LOGOS: { id: LogoId; label: string; w: number; h: number; hk: number }[] = [
  { id: "sun", label: "Logo 1", w: W, h: H, hk: 1 },
  { id: "fold", label: "Logo 2", w: FOLD.w, h: FOLD.h, hk: 1.3 },
  { id: "burst", label: "Logo 3", w: BURST.w, h: BURST.h, hk: 1.3 },
];

/** One logo on its own, not following the picker. `size` is the sun mark's height. */
export function MarkIcon({ logo, size }: { logo: LogoId; size: number }) {
  const id = `dbi${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const l = LOGOS.find((x) => x.id === logo)!;
  const h = size * l.hk;
  return (
    <svg height={h} width={(h * l.w) / l.h} viewBox={`0 0 ${l.w} ${l.h}`} aria-hidden="true">
      {logo === "sun" ? <MarkArt id={id} /> : logo === "fold" ? <FoldArt /> : <BurstArt id={id} />}
    </svg>
  );
}

/** The mark that follows the picker (html[data-logo]); every logo is drawn and CSS swaps
 *  them with a turn and a fade. `size` is the sun mark's height in px. */
export function LogoMark({ size = 26, className = "logo-mark" }: { size?: number; className?: string }) {
  const id = `dbm${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <span className={`mark-swap ${className}`} style={{ "--mh": `${size}px` } as CSSProperties} aria-hidden="true">
      <svg className="mark-v mark-sun" viewBox={`0 0 ${W} ${H}`}>
        <MarkArt id={id} />
      </svg>
      <svg className="mark-v mark-fold" viewBox={`0 0 ${FOLD.w} ${FOLD.h}`}>
        <FoldArt />
      </svg>
      <svg className="mark-v mark-burst" viewBox={`0 0 ${BURST.w} ${BURST.h}`}>
        <BurstArt id={`${id}b`} />
      </svg>
    </span>
  );
}

/** `size` is the line height of the lockup; the mark sits a little shorter so it weighs the same as the word. */
export function Lockup({ size = 26 }: { size?: number }) {
  return (
    <span className="lockup">
      <LogoMark size={Math.round(size * 0.72)} />
      <span className="lockup-word">Dawnbid</span>
    </span>
  );
}
