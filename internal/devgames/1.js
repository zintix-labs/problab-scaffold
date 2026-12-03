// demo_cascade: marks the scatters on the trigger step; the side panel shows the
// trigger state, the scatter award, the cascade count and free-game progress.
// It also shows layers: on the gravity step a dashed frame stays fixed where the
// previous step cleared, and the remaining symbols slide through it; each symbol
// that drops carries a "rows dropped" tag at its top right; a halo sits behind
// each Wild, covered by the symbol and moving with it.
(() => {
  const { kv, progress, sym } = DEV.util;
  const T = (en, zh) => DEV.t({ en, zh });
  const scatters = (ctx) => (ctx.act.acttype === "trigger" && ctx.act.ext ? ctx.act.ext.scatter_hits || [] : []);

  // Cascades in this round up to the current step (each clear act is one cascade)
  function clears(ctx) {
    const acts = ctx.mode.acts;
    const at = acts.indexOf(ctx.act);
    let n = 0;
    for (let i = 0; i <= at; i++) if (acts[i].round === ctx.act.round && acts[i].acttype === "clear") n++;
    return n;
  }

  const isWild = (ctx, idx) => ctx.screen[idx] >= 0 && sym(ctx, ctx.screen[idx]).startsWith("W");

  // Marks for the gravity step, computed once per step: cleared holds the cells
  // the previous (clear) step emptied, fell maps idx to the rows it dropped
  let cache = null;
  function drop(ctx) {
    if (cache && cache.act === ctx.act) return cache;
    cache = { act: ctx.act, cleared: new Set(), fell: new Map() };
    if (ctx.act.acttype !== "gravity" || !ctx.prevScreen) return cache;
    ctx.prevScreen.forEach((id, idx) => id >= 0 && sym(ctx, id).startsWith("Z") && cache.cleared.add(idx));
    (DEV.util.motion(ctx) || new Map()).forEach((m, idx) => !m.fade && m.dy < 0 && cache.fell.set(idx, -m.dy));
    return cache;
  }

  DEV.register(1, {
    title: { en: "demo_cascade info", zh: "demo_cascade 資訊" },
    modes: { 0: "BaseGame", 1: "FreeGame" },
    css: `
      body[data-gid="1"] .layer.cleared { outline: 2px dashed var(--mark); outline-offset: -2px; }
      body[data-gid="1"] .layer.halo { inset: -4px; border-radius: 11px; background: var(--sym-w); opacity: .45; }
      body[data-gid="1"] .layer.fell {
        align-items: flex-start; justify-content: flex-end; padding: 2px 5px;
        font-size: 11px; color: var(--mark);
      }
    `,
    layers: [
      // Behind the symbol, one ring larger than the cell: the exposed ring is the halo; follows the symbol
      { name: "halo", behind: true, follow: true, cls: (idx, ctx) => (isWild(ctx, idx) ? ["halo"] : []) },
      // Fixed in place (no follow): the frame stays while symbols slide through it; a larger z puts it above fell
      { name: "cleared", z: 1, cls: (idx, ctx) => (drop(ctx).cleared.has(idx) ? ["cleared"] : []) },
      // Follows the symbol: plays the same drop motion as its cell
      {
        name: "fell", follow: true,
        cls: (idx, ctx) => (drop(ctx).fell.has(idx) ? ["fell"] : []),
        text: (idx, ctx) => drop(ctx).fell.has(idx) && `↓${drop(ctx).fell.get(idx)}`,
      },
    ],
    cellClass: (idx, ctx) => (scatters(ctx).includes(idx) ? ["mark"] : []),
    badge: (idx, ctx) => (scatters(ctx).includes(idx) ? "S" : ""),
    panel(ctx) {
      const fixed = ctx.game.fixed;
      const ext = ctx.ext;
      const rows = [
        [T("Triggered", "觸發"), ext ? T("yes", "是") : T("not yet", "尚未")],
        ["Scatter", ext ? ext.scatters : "—"],
      ];
      if (ext) rows.push([T("Scatter pay", "Scatter 加給"), `${fixed.scatter_pay} × ${T("multiplier", "押注倍數")} ${ctx.segment.betmult} = ${fixed.scatter_pay * ctx.segment.betmult}`]);
      rows.push([T("Clears this round", "本 round 消除"), T(`${clears(ctx)} (max ${fixed.max_step})`, `${clears(ctx)} 次（上限 ${fixed.max_step}）`)]);
      let html = kv(rows);
      if (ctx.mode.modeid === 1) html += progress(ctx.act.round + 1, fixed.free_rounds, T("FG spins", "FG 轉數"));
      return html;
    },
  });
})();
