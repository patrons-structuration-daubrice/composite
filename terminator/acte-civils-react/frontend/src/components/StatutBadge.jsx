const LABELS = {
  en_attente: 'En attente de validation',
  validee: 'Validé',
  rejetee: 'Rejeté',
};

const CLASSES = {
  en_attente: 'badge-orange',
  validee: 'badge-green',
  rejetee: 'badge-red',
};

export default function StatutBadge({ statut }) {
  if (!statut) return null;
  return <span className={`badge ${CLASSES[statut] || 'badge-blue'}`}>{LABELS[statut] || statut}</span>;
}
