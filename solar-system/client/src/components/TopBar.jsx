export default function TopBar({ day, speed, bodies }) {
  return (
    <header className="topbar">
      <span><b>◐</b>Dzień {day.toLocaleString('pl-PL')}</span>
      <span><b>▮▮</b>{speed.toFixed(1)}x</span>
      <span><b>●</b>{bodies} ciała</span>
      <span className="badge">Sol</span>
    </header>
  );
}