export default function StatRow({ label, children, accent = false }) {
  return (
    <div className="row">
      <span>{label}</span>
      <b className={accent ? 'accent' : ''}>{children}</b>
    </div>
  );
}