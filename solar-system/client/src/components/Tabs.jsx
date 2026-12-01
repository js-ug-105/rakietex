export default function Tabs({ items, active, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {items.map((label, i) => (
        <button
          key={label}
          role="tab"
          aria-selected={active === i}
          className={'tab' + (active === i ? ' on' : '')}
          onClick={() => onChange(i)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}