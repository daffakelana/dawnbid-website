import { LogoMark } from "@/components/Logo";

// The opening, on the first visit of a session only: the mark rises over a
// horizon line (a dawn), then flies into its place in the nav while the page
// shows through and the hero starts. About 2.1 s; a click, key, scroll or
// touch cuts it short.
//
// The head script in app/layout.tsx decides before the first paint and sets
// html[data-intro]; without it this stays display: none. The timeline lives
// in intro-script.ts and runs from that head script, so it does not wait for
// React. CSS: "v25 Intro" in landing.css.
export function Intro() {
  return (
    <div className="intro" aria-hidden="true">
      <div className="intro-bg" />
      <div className="intro-stage">
        <div className="intro-fly">
          <div className="intro-sky">
            <div className="intro-sun">
              <LogoMark size={56} className="intro-mark" />
            </div>
          </div>
        </div>
        <span className="intro-line" />
      </div>
    </div>
  );
}
