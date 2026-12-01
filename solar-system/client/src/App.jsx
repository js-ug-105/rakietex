import { useEffect, useState } from 'react';
import SolarCanvas from './components/SolarCanvas.jsx';
import TopBar from './components/TopBar.jsx';
import ProfileWindow from './components/ProfileWindow.jsx';
import { getPlanetsEphemeris } from './services/planetsClient.js';

export default function App() {
  const [open, setOpen] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(true); // Startuje jako zapauzowana
  const [wireframe, setWireframe] = useState(false);
  const [day, setDay] = useState(0);

  const [planets, setPlanets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);

    getPlanetsEphemeris()
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res?.data) ? res.data : [];
        setPlanets(list);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const isReady = !loading && !error && planets.length > 0;
  const sim = { speed, setSpeed, paused, setPaused, wireframe, setWireframe };

  return (
    <>
      {isReady ? (
        <SolarCanvas
          planets={planets}
          speed={speed}
          paused={paused}
          wireframe={wireframe}
          onDay={setDay}
        />
      ) : (
        <div className="scene" />
      )}

      <TopBar day={day} speed={speed} bodies={1 + planets.length} />

      {open ? (
        <ProfileWindow
          sim={sim}
          planets={planets}
          loading={loading}
          error={error}
          onClose={() => setOpen(false)}
        />
      ) : (
        <button className="btn reopen" onClick={() => setOpen(true)}>
          Profil układu
        </button>
      )}
    </>
  );
}