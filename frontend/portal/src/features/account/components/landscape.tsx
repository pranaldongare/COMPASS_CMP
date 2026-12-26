/** The ground a phone's profile stands on: hills, a house and its trees. A picture
 *  only, in the theme's greens (`.land` in styles/portal-phone.css). */
export function Landscape() {
  return (
    <svg
      aria-hidden="true"
      className="land"
      viewBox="0 0 390 96"
      preserveAspectRatio="xMidYMax slice"
    >
      <circle className="land-sun" cx="226" cy="34" r="13" />
      <path
        className="land-cloud"
        d="M60 34a8 8 0 0 1 8-8 12 12 0 0 1 23-2 9 9 0 0 1 9 10z"
      />
      <path
        className="land-far"
        d="M0 66c34-20 66-24 104-8 32 13 52 8 84-10 40-22 82-20 116 0 32 18 58 16 86 4v44H0z"
      />
      <g className="land-tree">
        <path d="M44 72V60" />
        <ellipse cx="44" cy="52" rx="7" ry="11" />
        <path d="M62 76V66" />
        <ellipse cx="62" cy="59" rx="5.5" ry="9" />
        <path d="M196 74V62" />
        <ellipse cx="196" cy="54" rx="6.5" ry="10.5" />
      </g>
      <path
        className="land-near"
        d="M0 82c46-16 98-14 150-2 56 12 104 6 146-6 36-10 66-8 94 0v22H0z"
      />
      <g className="land-house">
        <path className="land-roof" d="m108 66 15-12 15 12z" />
        <path className="land-wall" d="M111 66h24v14h-24z" />
        <path className="land-door" d="M120 71h6v9h-6z" />
      </g>
    </svg>
  );
}
