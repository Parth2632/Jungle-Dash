export default function GameOver({ hud, onRetry, onMenu }) {
  return (
    <div className="overlay">
      <div className="card over">
        {hud.newBest && <div className="badge">New best!</div>}
        <h2>Bonk!</h2>
        <div className="result">
          <div><small>Distance</small><b>{hud.meters} m</b></div>
          <div><small>Bananas</small><b><span className="coin-ico" /> {hud.coins}</b></div>
          <div><small>Close calls</small><b>{hud.nearMisses}</b></div>
        </div>
        <div className="row">
          <button className="btn primary" onClick={onRetry}>↻ Retry</button>
          <button className="btn" onClick={onMenu}>Menu</button>
        </div>
        <p className="tip">Space / Enter to retry · Esc for menu</p>
      </div>
    </div>
  );
}
