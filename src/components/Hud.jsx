const ICON = { shield: '🍃', magnet: '🧲', turbo: '🌶️', double: '×2', lift: '🪶' };

function Ring({ p }) {
  const r = 20;
  const c = 2 * Math.PI * r;
  return (
    <div className="ring" style={{ '--c': p.color }}>
      <svg viewBox="0 0 48 48">
        <circle cx="24" cy="24" r={r} className="ring-bg" />
        <circle cx="24" cy="24" r={r} className="ring-fg" strokeDasharray={c} strokeDashoffset={c * (1 - p.frac)} />
      </svg>
      <span>{ICON[p.type]}</span>
    </div>
  );
}

export default function Hud({ hud, onPause }) {
  return (
    <div className="hud">
      <div className="hud-left">
        <div className="pill dist"><b>{hud.meters}</b> m</div>
        <div className="pill coins" key={hud.coins}><span className="coin-ico" /> <b>{hud.coins}</b></div>
      </div>
      <div className="hud-right">
        <div className="pill small">Best {Math.max(hud.best, hud.meters)} m</div>
        <div className="pill small">Lv {hud.level}</div>
        {hud.state === 'playing' && (
          <button
            className="pause-btn"
            aria-label="Pause"
            // stop the tap from also reaching the game, where it would make the monkey fly
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onPause}
          >
            <span />
            <span />
          </button>
        )}
      </div>
      <div className="powers">
        {hud.powers.map((p) => <Ring key={p.type} p={p} />)}
      </div>
      {hud.banner && (
        <div className="banner" key={hud.banner.id}>
          <div>{hud.banner.text}</div>
          <small>{hud.banner.sub}</small>
        </div>
      )}
      <div className="toasts">
        {hud.toasts.map((t) => (
          <div className="toast" key={t.id} style={{ color: t.color }}>{t.text}</div>
        ))}
      </div>
    </div>
  );
}
