import { useCallback, useEffect, useRef, useState } from 'react';
import { Game } from '../game/game';
import { Input } from '../game/input';
import { W, H, STEP_MS } from '../game/constants';
import { loadSave } from '../game/save';
import { initAudio, isMuted, setMuted, thrustSound } from '../game/audio';
import Hud from './Hud';
import Menu from './Menu';
import GameOver from './GameOver';

export default function GameCanvas() {
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const gameRef = useRef(null);
  const [hud, setHud] = useState(null);
  const [muted, setMutedState] = useState(isMuted());

  useEffect(() => {
    const game = new Game(canvasRef.current, loadSave());
    const input = new Input(stageRef.current);
    gameRef.current = game;
    if (import.meta.env.DEV) window.__game = game;
    let raf;
    let last = performance.now();
    let acc = 0;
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
        game.draw();
        setHud(game.getHud());
      } catch (err) {
        acc = 0;
        console.error(err);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      input.destroy();
      thrustSound.set(false);
    };
  }, []);

  const start = useCallback(() => {
    initAudio();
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
      <div className="stage" ref={stageRef}>
        <canvas ref={canvasRef} width={W} height={H} />
        {hud && (state === 'playing' || state === 'dying') && <Hud hud={hud} />}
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
