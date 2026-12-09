/* Client-side port of calculator/core.py, stops.py and service.py.
   Runs on the phone, so the app works offline. Keep in sync with the Python. */
(function (root) {
  "use strict";

  const log2 = Math.log2;

  // ---------- core.py ----------
  function ev100(aperture, shutter, iso) {
    return log2(aperture ** 2 / shutter) - log2(iso / 100);
  }
  function solveShutter(ev, aperture, iso) {
    return aperture ** 2 / 2 ** (ev + log2(iso / 100));
  }
  function solveAperture(ev, shutter, iso) {
    return Math.sqrt(shutter * 2 ** (ev + log2(iso / 100)));
  }
  function solveIso(ev, aperture, shutter) {
    return (100 * aperture ** 2) / (shutter * 2 ** ev);
  }
  function parseShutter(text) {          // "1/250" or "2"
    text = String(text);
    if (text.includes("/")) {
      const [num, den] = text.split("/");
      return parseFloat(num) / parseFloat(den);
    }
    return parseFloat(text);
  }
  // Same result as Python's round(), which rounds the exact binary value.
  // Ties (like 6.25 -> 6.2) go to the even neighbour; everything else to the nearest.
  function pyRound(x, digits = 0) {
    const exact = Math.abs(x).toFixed(100);          // the float's full decimal expansion
    const cut = exact.indexOf(".") + 1 + digits;
    if (!/^50*$/.test(exact.slice(cut))) return Number(x.toFixed(digits));  // not a tie
    const kept = exact.slice(0, cut).replace(/\.$/, "");
    const lastDigit = Number(kept.replace(".", "").slice(-1));
    const step = 10 ** -digits;
    const down = Number(kept);
    const r = lastDigit % 2 === 0 ? down : down + step;
    return Number((Math.sign(x) * r).toFixed(digits));
  }
  function formatShutter(seconds) {
    if (seconds >= 0.3) return `${pyRound(seconds, 1)}s`;
    return `1/${pyRound(1 / seconds)}`;
  }
  function solveMissing(ev, aperture, shutter, iso) {
    const missing = [aperture, shutter, iso].filter((v) => v == null).length;
    if (missing !== 1) throw new Error("Fill in exactly two of: aperture, shutter, ISO");
    if (aperture == null) aperture = solveAperture(ev, shutter, iso);
    else if (shutter == null) shutter = solveShutter(ev, aperture, iso);
    else iso = solveIso(ev, aperture, shutter);
    return { aperture, shutter, iso };
  }

  // ---------- stops.py ----------
  const APERTURES = [
    1.0, 1.1, 1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.5, 2.8, 3.2, 3.5, 4, 4.5, 5, 5.6,
    6.3, 7.1, 8, 9, 10, 11, 13, 14, 16, 18, 20, 22, 25, 29, 32,
  ];
  const SHUTTERS = [
    "30", "25", "20", "15", "13", "10", "8", "6", "5", "4", "3.2", "2.5", "2",
    "1.6", "1.3", "1", "0.8", "0.6", "0.5", "0.4", "0.3",
    "1/4", "1/5", "1/6", "1/8", "1/10", "1/13", "1/15", "1/20", "1/25", "1/30",
    "1/40", "1/50", "1/60", "1/80", "1/100", "1/125", "1/160", "1/200", "1/250",
    "1/320", "1/400", "1/500", "1/640", "1/800", "1/1000", "1/1250", "1/1600",
    "1/2000", "1/2500", "1/3200", "1/4000", "1/5000", "1/6400", "1/8000",
  ];
  const ISOS = [
    50, 64, 80, 100, 125, 160, 200, 250, 320, 400, 500, 640, 800, 1000, 1250,
    1600, 2000, 2500, 3200, 4000, 5000, 6400, 8000, 10000, 12800, 16000,
    20000, 25600,
  ];

  // Closest option on a log scale (in stops); first one wins a tie, like Python's min()
  function nearest(value, options, key = Number) {
    let best = options[0];
    let bestDist = Infinity;
    for (const o of options) {
      const d = Math.abs(log2(key(o)) - log2(value));
      if (d < bestDist) { best = o; bestDist = d; }
    }
    return best;
  }
  const nearestAperture = (n) => nearest(n, APERTURES);
  const nearestShutter = (s) => nearest(s, SHUTTERS, parseShutter);
  const nearestIso = (n) => nearest(n, ISOS);

  // ---------- service.py ----------
  /* data: {light: number, aperture: number|null, shutter: seconds|null, iso: number|null} */
  function calculate(data) {
    const ev = data.light;
    const r = solveMissing(ev, data.aperture, data.shutter, data.iso);
    const camera = { ...r };
    let solved;
    if (data.aperture == null) {
      solved = "aperture";
      camera.aperture = nearestAperture(r.aperture);
    } else if (data.shutter == null) {
      solved = "shutter";
      camera.shutter = parseShutter(nearestShutter(r.shutter));
    } else {
      solved = "iso";
      camera.iso = nearestIso(r.iso);
    }
    const stopsOff = pyRound(ev - ev100(camera.aperture, camera.shutter, camera.iso), 2);
    return {
      ev100: ev,
      solved,
      exact: {
        aperture: pyRound(r.aperture, 1),
        shutter: formatShutter(r.shutter),
        iso: pyRound(r.iso),
      },
      camera: {
        aperture: camera.aperture,
        shutter: formatShutter(camera.shutter),
        iso: pyRound(camera.iso),
      },
      stops_off: stopsOff,
      out_of_range: Math.abs(stopsOff) > 0.5,
    };
  }

  const api = { calculate, parseShutter, formatShutter, nearestAperture, nearestShutter, nearestIso, ev100 };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Exposure = api;
})(this);
