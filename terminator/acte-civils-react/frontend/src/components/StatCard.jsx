export default function StatCard({ label, value, icon, className = '' }) {
  return (
    <div className={`stat-card ${className}`}>
      <div>
        <div className="label">{label}</div>
        <div className="value">{value}</div>
      </div>
      <div className="icon">{icon}</div>
    </div>
  );
}
