import { useEffect, useRef, useState } from 'react';
import { createScene } from '../three/createScene.js';
import { PLANET_INFO } from '../three/planetInfo.js';

export default function SolarCanvas({ planets, speed, paused, wireframe, onDay }) {
  const containerRef = useRef(null);
  const engineRef = useRef(null);
  const onDayRef = useRef(onDay);
  const [selected, setSelected] = useState(null);
  onDayRef.current = onDay;

  useEffect(() => {
    const engine = createScene(containerRef.current, {
      initialPlanets: planets,
      initialOptions: { speed, paused, wireframe },
      onDay: (d) => onDayRef.current?.(d),
      onSelect: setSelected,
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setOptions({ speed, paused, wireframe });
  }, [speed, paused, wireframe]);

  useEffect(() => {
    if (Array.isArray(planets) && planets.length > 0) {
      engineRef.current?.setPlanets(planets);
    }
  }, [planets]);

  const info = selected ? PLANET_INFO[selected] : null;

  return (
    <>
      <div ref={containerRef} className="scene" />
      {info && (
        <aside className="planet-info" aria-label={`Informacje: ${info.name}`}>
          <button
            className="planet-info-close"
            onClick={() => setSelected(null)}
            aria-label="Zamknij informacje o planecie"
          >
            ✕
          </button>
          <h2>{info.name}</h2>
          <dl>
            <dt>Średnica</dt><dd>{info.diameter}</dd>
            <dt>Okres obiegu</dt><dd>{info.year}</dd>
            <dt>Doba</dt><dd>{info.day}</dd>
            <dt>Odległość od Słońca</dt><dd>{info.distance}</dd>
            <dt>Księżyce</dt><dd>{info.moons}</dd>
            <dt>Temp. średnia</dt><dd>{info.temp}</dd>
          </dl>
        </aside>
      )}
    </>
  );
}