// Timeline of the landing intro (Intro.tsx). It runs inside the head script in
// app/layout.tsx, right after that script set html[data-intro="on"], so it
// does not wait for React. On the first frame that has both marks it
// measures where the nav's mark sits and sets the flight on <html>
// (--intro-x, --intro-y, --intro-s). Then data-intro goes "on" -> "out" at
// 1300 ms (the sun is up at 1.1 s and rests a beat; then it flies and the
// cover fades) -> removed 850 ms later, once the 0.8 s flight has landed.
// A click, key, scroll or touch while "on" goes to "skip" (everything
// fades) -> removed. If the marks never show up (not the landing), it gives
// up after about two seconds.
export const introScript = `(function(){var d=document.documentElement,t,n=0,ev=["pointerdown","keydown","wheel","touchstart"];function off(){ev.forEach(function(e){removeEventListener(e,skip,true)})}function end(){clearTimeout(t);off();d.removeAttribute("data-intro");["--intro-x","--intro-y","--intro-s"].forEach(function(p){d.style.removeProperty(p)});if(!d.getAttribute("style"))d.removeAttribute("style")}function skip(){if(d.getAttribute("data-intro")!=="on")return;clearTimeout(t);off();d.setAttribute("data-intro","skip");t=setTimeout(end,220)}function go(){if(d.getAttribute("data-intro")!=="on")return;var f=document.querySelector(".intro-fly"),m=document.querySelector(".lp-nav .brand-link .mark-swap");if(!f||!m){if(++n<120)requestAnimationFrame(go);else end();return}var a=f.getBoundingClientRect(),b=m.getBoundingClientRect();d.style.setProperty("--intro-x",(b.left+b.width/2-a.left-a.width/2).toFixed(1)+"px");d.style.setProperty("--intro-y",(b.top+b.height/2-a.top-a.height/2).toFixed(1)+"px");d.style.setProperty("--intro-s",(b.height/a.height).toFixed(4));t=setTimeout(function(){off();d.setAttribute("data-intro","out");t=setTimeout(end,850)},1300)}ev.forEach(function(e){addEventListener(e,skip,{capture:true,passive:true})});requestAnimationFrame(go)})()`;
