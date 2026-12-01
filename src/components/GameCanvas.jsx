import { useCallback, useEffect, useRef, useState } from 'react';
import { Game } from '../game/game';
import { Input } from '../game/input';
import { W, H, STEP_MS, pickWidth } from '../game/constants';
import { loadSave } from '../game/save';
import { initAudio, isMuted, setMuted, thrustSound } from '../game/audio';
import Hud from './Hud';
import Menu from './Menu';
import GameOver from './GameOver';

// On phones, go fullscreen (hides the browser's address bar) and hold landscape when a run starts.
// Browsers only allow this from a tap, and some (iPhone Safari) don't support it at all, so
// every step is optional and failures are ignored.
function goFullscreen() {
  try {
    if (!window.matchMedia('(pointer: coarse)').matches) return;
    const el = document.documentElement;
    if (document.fullscreenElement || !el.requestFullscreen) return;
    el.requestFullscreen({ navigationUI: 'hide' })
      .then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'))
      .catch(() => {});
  } catch {
    // not supported: keep playing in the normal browser view
  }
}

export default function GameCanvas() {
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const gameRef = useRef(null);
  const [hud, setHud] = useState(null);
  const [muted, setMutedState] = useState(isMuted());
  const [aspect, setAspect] = useState(W / H);

  useEffect(() => {
    const game = new Game(canvasRef.current, loadSave());
    const input = new Input(stageRef.current);
    gameRef.current = game;
    if (import.meta.env.DEV) window.__game = game;
    let raf;
    let last = performance.now();
    let acc = 0;
    let hudKey = '';
    let hudMeters = -1;
    let hudTime = 0;
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      acc += Math.min(100, now - last);
      last = now;
      try {
        while (acc >= STEP_MS) {
          game.step(input);
          input.endFrame();
          acc -= STEP_MS;
        }
        game.draw(acc / STEP_MS);
        // Only re-render the React HUD when something on it changed. The distance counter alone
        // changes almost every frame at speed, so on its own it refreshes at most ~10 times a second.
        const h = game.getHud();
        const key = JSON.stringify({ ...h, meters: 0, best: 0 });
        if (key !== hudKey || (h.meters !== hudMeters && now - hudTime > 100)) {
          hudKey = key;
          hudMeters = h.meters;
          hudTime = now;
          setHud(h);
        }
      } catch (err) {
        acc = 0;
        console.error(err);
      }
    };
    raf = requestAnimationFrame(loop);
    // Re-fit the game whenever the visible window changes shape: resizing, rotating, going
    // fullscreen, or the phone's address bar sliding in and out.
    let resizeTimer;
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const w = pickWidth();
        if (Math.abs(w - W) < 8) return;
        game.resize(w);
        setAspect(w / H);
      }, 120);
    };
    window.addEventListener('resize', onResize);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
    // pause automatically when the player switches apps or locks the phone
    const onHidden = () => { if (document.hidden && game.state === 'playing') game.setPaused(true); };
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.removeEventListener('resize', onResize);
      if (window.visualViewport) window.visualViewport.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onHidden);
      clearTimeout(resizeTimer);
      cancelAnimationFrame(raf);
      input.destroy();
      thrustSound.set(false);
    };
  }, []);

  const start = useCallback(() => {
    initAudio();
    goFullscreen();
    gameRef.current.start();
  }, []);

  const toMenu = useCallback(() => gameRef.current.toMenu(), []);

  const state = hud && hud.state;
  useEffect(() => {
    if (state !== 'menu' && state !== 'over') return undefined;
    const onKey = (e) => {
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'Enter') start();
      else if (e.code === 'Escape' && state === 'over') toMenu();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state, start, toMenu]);

  const toggleMute = () => {
    initAudio();
    setMuted(!muted);
    setMutedState(!muted);
  };

  return (
    <div className="page">
      <div className="stage" ref={stageRef} style={{ '--ar': aspect }}>
        <canvas ref={canvasRef} width={W} height={H} />
        {hud && (state === 'playing' || state === 'dying') && <Hud hud={hud} onPause={() => gameRef.current.setPaused(true)} />}
        {hud && state === 'menu' && (
          <Menu hud={hud} onPlay={start} onSkin={(id) => gameRef.current.buyOrEquip(id)} />
        )}
        {hud && state === 'over' && <GameOver hud={hud} onRetry={start} onMenu={toMenu} />}
        {hud && hud.paused && (
          <div className="overlay">
            <div className="card">
              <h2>Paused</h2>
              <button className="btn primary" onClick={() => gameRef.current.setPaused(false)}>Resume</button>
              <button className="btn" onClick={toMenu}>Quit to menu</button>
              <p className="tip">Press P or Esc to resume</p>
            </div>
          </div>
        )}
        <button className="mute" onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'}>
          {muted ? '🔇' : '🔊'}
        </button>
      </div>
      <div className="rotate-hint">Turn your phone sideways for the best view</div>
    </div>
  );
}
