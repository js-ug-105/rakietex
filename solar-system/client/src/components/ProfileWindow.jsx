import { useState } from 'react';
import Tabs from './Tabs.jsx';
import StatRow from './StatRow.jsx';

const TAB_NAMES = ['Symulacja', 'Ciała', 'Ustawienia'];

function SimulationTab({ speed, setSpeed, paused, setPaused, loading, error }) {
  const statusText = loading
    ? 'Pobieranie efemeryd NASA JPL...'
    : error
      ? `Błąd API: ${error}`
      : 'NASA JPL Horizons (ICRF)';

  return (
    <>
      <p className="name">Układ Słoneczny</p>
      <p className="sub">{statusText}</p>
      <div className="bar">
        <i style={{ width: loading ? '40%' : error ? '0%' : '100%' }} />
        <span>Kompletność układu {loading ? '...' : error ? '0%' : '100%'}</span>
      </div>
      <StatRow label="Prędkość symulacji">
        <input
          type="range"
          min="0.1"
          max="10"
          step="0.1"
          value={speed}
          onChange={(e) => setSpeed(+e.target.value)}
        />
      </StatRow>
      <StatRow label="Mnożnik" accent>{speed.toFixed(1)}x</StatRow>
      <StatRow label="Stan">
        <button className={'btn' + (paused ? ' on' : '')} onClick={() => setPaused(!paused)}>
          {paused ? 'Wznów' : 'Pauza'}
        </button>
      </StatRow>
    </>
  );
}

function BodiesTab({ planets }) {
  return (
    <>
      <StatRow label="Gwiazda" accent>Słońce (Sol)</StatRow>
      <StatRow label="Planety">{planets.length} / 8</StatRow>
      <StatRow label="Źródło danych">JPL Horizons API</StatRow>
      <StatRow label="Modele">Icosahedron, low-poly</StatRow>
    </>
  );
}

function SettingsTab({ wireframe, setWireframe }) {
  return (
    <>
      <StatRow label="Siatka (wireframe)">
        <button className={'btn' + (wireframe ? ' on' : '')} onClick={() => setWireframe(!wireframe)}>
          {wireframe ? 'Włączona' : 'Wyłączona'}
        </button>
      </StatRow>
      <StatRow label="Sterowanie">przeciągnij – obrót, kółko – zoom</StatRow>
    </>
  );
}

export default function ProfileWindow({ sim, planets, loading, error, onClose }) {
  const [tab, setTab] = useState(0);
  return (
    <section className="window">
      <h1>Profil układu</h1>
      <button className="close" onClick={onClose} aria-label="Zamknij">✕</button>
      <Tabs items={TAB_NAMES} active={tab} onChange={setTab} />
      <div className="content">
        {tab === 0 && <SimulationTab {...sim} loading={loading} error={error} />}
        {tab === 1 && <BodiesTab planets={planets} />}
        {tab === 2 && <SettingsTab {...sim} />}
      </div>
    </section>
  );
}