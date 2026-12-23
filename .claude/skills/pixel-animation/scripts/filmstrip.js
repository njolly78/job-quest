/*
 * Film a move frame by frame in a running canvas game. Paste into the page's console (or run it through a browser tool).
 * It stops nothing and saves nothing: it copies the canvas after each step and lays the copies out in one image.
 *
 *   const strip = filmstrip({
 *     canvas: document.querySelector('canvas'),
 *     step:   () => game.step(1),              // advance exactly one game tick and draw
 *     region: () => ({ x, y, w, h }),          // what to copy, in canvas pixels, following the character
 *     start:  () => press('attack'),           // optional: begin the move
 *     frames: 30, every: 1,                    // how many ticks, and keep one in `every`
 *     label:  (tick) => 'f' + tick,            // optional text on each picture
 *     zoom: 3, columns: 8,
 *   });
 *   document.body.append(strip);               // or strip.toDataURL()
 *
 * If the game has no way to step, pass step: () => new Promise(requestAnimationFrame) and await the call.
 * Tips: turn off anything random, pin the target in place, and film the move standing, moving, in the air and chained.
 * Hit pause repeats the same picture; that is correct, and shows how long the hit hangs.
 */
function filmstrip(o) {
  const every = o.every || 1, zoom = o.zoom || 3, columns = o.columns || 8, gap = 3, shots = [];
  const take = (tick) => {
    const r = o.region ? o.region(tick) : { x: 0, y: 0, w: o.canvas.width, h: o.canvas.height };
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(r.w)); c.height = Math.max(1, Math.round(r.h));
    c.getContext('2d').drawImage(o.canvas, -Math.round(r.x), -Math.round(r.y));
    shots.push({ c, text: o.label ? o.label(tick) : 'f' + tick });
  };
  const layOut = () => {
    if (!shots.length) throw new Error('filmstrip: nothing was filmed');
    const w = Math.max(...shots.map((s) => s.c.width)) * zoom + gap, h = Math.max(...shots.map((s) => s.c.height)) * zoom + gap;
    const sheet = document.createElement('canvas');
    sheet.width = Math.min(columns, shots.length) * w; sheet.height = Math.ceil(shots.length / columns) * h;
    const g = sheet.getContext('2d');
    g.fillStyle = '#222'; g.fillRect(0, 0, sheet.width, sheet.height);
    g.imageSmoothingEnabled = false; g.font = '12px monospace'; g.textBaseline = 'top';
    shots.forEach((s, i) => {
      const x = (i % columns) * w, y = Math.floor(i / columns) * h;
      g.drawImage(s.c, x, y, s.c.width * zoom, s.c.height * zoom);
      g.fillStyle = '#000'; g.fillText(s.text, x + 4, y + 4); g.fillStyle = '#fff'; g.fillText(s.text, x + 3, y + 3);
    });
    return sheet;
  };
  if (o.start) o.start();
  const total = o.frames || 24;
  const run = (tick) => {
    for (let t = tick; t < total; t++) {
      const wait = o.step(t);
      if (wait && typeof wait.then === 'function') return wait.then(() => { if (t % every === 0) take(t); return run(t + 1); });
      if (t % every === 0) take(t);
    }
    return layOut();
  };
  return run(0);
}
if (typeof module !== 'undefined') module.exports = { filmstrip };
