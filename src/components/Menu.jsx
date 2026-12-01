import { SKINS } from '../game/save';

export default function Menu({ hud, onPlay, onSkin }) {
  return (
    <div className="menu">
      <div className="logo">
        <span className="logo-a">Jungle</span>
        <span className="logo-b">Dash</span>
      </div>
      <p className="tagline">Jet through the jungle. Grab the bananas. Don't get bitten.</p>

      <button className="btn primary big" onClick={onPlay}>▶ Play</button>
      <p className="tip">Hold <kbd>Space</kbd> / click / touch to fly · <kbd>P</kbd> pause</p>

      <div className="stats">
        <div><small>Best</small><b>{hud.best} m</b></div>
        <div><small>Bananas</small><b><span className="coin-ico" /> {hud.bank}</b></div>
      </div>

      <div className="skins">
        {SKINS.map((s) => {
          const owned = hud.owned.includes(s.id);
          const on = hud.skin === s.id;
          const afford = hud.bank >= s.price;
          return (
            <button
              key={s.id}
              className={`skin${on ? ' on' : ''}${!owned && !afford ? ' locked' : ''}`}
              onClick={() => onSkin(s.id)}
              disabled={!owned && !afford}
              title={owned ? `Wear ${s.name}` : `Buy ${s.name} for ${s.price} bananas`}
            >
              <span className="swatch" style={{ background: `radial-gradient(circle at 60% 60%, ${s.face} 0 38%, ${s.fur} 40%)`, boxShadow: `inset 0 5px 0 ${s.band}` }} />
              <span className="skin-name">{s.name}</span>
              <span className="skin-price">{on ? 'Wearing' : owned ? 'Wear' : <><span className="coin-ico" /> {s.price}</>}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
