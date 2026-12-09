import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import SousCentreSearch from '../components/SousCentreSearch';

const ROLES = [
  { value: 'administrateur', label: 'Administrateur' },
  { value: 'officier', label: 'Officier' },
  { value: 'secretaire', label: 'Secrétaire' },
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState('administrateur');
  const [form, setForm] = useState({ email: '', password: '' });
  const [sousCentre, setSousCentre] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleRoleChange = (r) => {
    setRole(r);
    setSousCentre(null);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (role !== 'administrateur' && !sousCentre) {
      setError('Veuillez sélectionner votre sous-centre.');
      return;
    }

    setLoading(true);
    try {
      await login({ ...form, role, sous_centre_id: sousCentre?.id });
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Échec de la connexion.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="auth-illustration">
          <h1>Bienvenue !</h1>
          <p>
            Plateforme de gestion des actes civils de la mairie — naissances, mariages,
            décès et divorces, centralisés et sécurisés.
          </p>
          <p style={{ fontSize: '0.85rem', opacity: 0.8 }}>
            Connectez-vous en tant qu'Administrateur, Officier ou Secrétaire d'état civil.
          </p>
        </div>
        <div className="auth-form-side">
          <h2>Connexion</h2>
          <p className="auth-subtitle">Accédez à votre espace de travail</p>

          <div className="role-toggle role-toggle-3">
            {ROLES.map((r) => (
              <button key={r.value} type="button" className={role === r.value ? 'active' : ''} onClick={() => handleRoleChange(r.value)}>
                {r.label}
              </button>
            ))}
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            {role !== 'administrateur' && (
              <div className="form-group">
                <label>Sous-centre d'affectation</label>
                <SousCentreSearch value={sousCentre} onChange={setSousCentre} mode="public" placeholder="Rechercher votre sous-centre (nom, région, département…)" />
              </div>
            )}
            <div className="form-group">
              <label>Email</label>
              <input type="email" name="email" value={form.email} onChange={handleChange} placeholder="vous@mairie.cm" required />
            </div>
            <div className="form-group">
              <label>Mot de passe</label>
              <input type="password" name="password" value={form.password} onChange={handleChange} required placeholder="••••••••" />
            </div>
            <button className="btn btn-primary btn-block" type="submit" disabled={loading} style={{ marginTop: 10 }}>
              {loading ? 'Connexion…' : 'Se connecter'}
            </button>
          </form>

          {role === 'administrateur' && (
            <div className="auth-links">
              Pas encore de compte administrateur ? <Link to="/register">Inscrivez-vous</Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
