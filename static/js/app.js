/* Calculates on the phone instead of asking the server, so the app works offline.
   Without JavaScript the form still submits to Django as before. */
(function () {
  "use strict";

  const form = document.getElementById("exposure-form");
  const out = document.getElementById("result");
  if (!form || !out) return;

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function readForm() {
    const v = (name) => form.elements[name].value;
    return {
      light: parseInt(v("light"), 10),
      aperture: v("aperture") === "" ? null : parseFloat(v("aperture")),
      shutter: v("shutter") === "" ? null : Exposure.parseShutter(v("shutter")),
      iso: v("iso") === "" ? null : parseInt(v("iso"), 10),
    };
  }

  function tile(label, value, solved) {
    return `<div class="value${solved ? " solved" : ""}">
      <span class="value-label">${label}</span>
      <span class="value-number">${esc(value)}</span></div>`;
  }

  function render(r) {
    const off = r.stops_off === 0
      ? "Exposure matches exactly."
      : `Off by ${r.stops_off.toFixed(2)} stop ${r.stops_off > 0 ? "(slightly brighter)" : "(slightly darker)"}.`;
    out.innerHTML = `<div class="result">
      <p class="result-title">Set your camera to:</p>
      <div class="values">
        ${tile("Aperture", "f/" + r.camera.aperture, r.solved === "aperture")}
        ${tile("Shutter", r.camera.shutter, r.solved === "shutter")}
        ${tile("ISO", r.camera.iso, r.solved === "iso")}
      </div>
      <p class="small">Exact: f/${r.exact.aperture.toFixed(1)} &nbsp; ${esc(r.exact.shutter)} &nbsp; ISO ${r.exact.iso}
        · EV ${r.ev100}<br>${off}</p>
      ${r.out_of_range ? '<p class="errorlist">The exact value is outside the camera\'s range. Change one of the other settings.</p>' : ""}
    </div>`;
  }

  function showError(msg) {
    out.innerHTML = `<ul class="errorlist"><li>${esc(msg)}</li></ul>`;
  }

  function update(pushUrl, quiet) {
    const data = readForm();
    const missing = [data.aperture, data.shutter, data.iso].filter((x) => x == null).length;
    if (missing !== 1) {
      // While the user is still picking values, don't nag; on Calculate, explain.
      if (quiet) out.innerHTML = "";
      else showError("Fill in two settings and leave one empty: that one gets calculated.");
      return;
    }
    render(Exposure.calculate(data));
    if (pushUrl) {
      // Keep the URL shareable, the same as the server version
      history.replaceState(null, "", "?" + new URLSearchParams(new FormData(form)).toString());
    }
  }

  form.addEventListener("submit", (e) => { e.preventDefault(); update(true); });
  form.addEventListener("change", () => update(true, true));

  // Offline, the cached page has no result in it: fill the form from the URL and calculate.
  const params = new URLSearchParams(location.search);
  if (params.has("light")) {
    for (const [k, val] of params) if (form.elements[k]) form.elements[k].value = val;
    update(false);
  }

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js"));
  }
})();
