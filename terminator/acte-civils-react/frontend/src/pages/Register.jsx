import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const initial = { nom: '', prenom: '', telephone: '', email: '', password: '', confirmPassword: '' };

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(initial);
  const [photo, setPhoto] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }
    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (photo) fd.append('photo', photo);
      await register(fd);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || "Échec de l'inscription.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="auth-illustration">
          <h1>Créer un compte</h1>
          <p>Inscrivez-vous en tant qu'administrateur pour gérer les officiers d'état civil et superviser les registres.</p>
        </div>
        <div className="auth-form-side">
          <h2>Inscription — Administrateur</h2>
          <p className="auth-subtitle">Tous les champs sont obligatoires</p>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-group">
                <label>Nom</label>
                <input name="nom" value={form.nom} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Prénom</label>
                <input name="prenom" value={form.prenom} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Téléphone</label>
                <input name="telephone" value={form.telephone} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Email</label>
                <input type="email" name="email" value={form.email} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Mot de passe</label>
                <input type="password" name="password" value={form.password} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Confirmer le mot de passe</label>
                <input type="password" name="confirmPassword" value={form.confirmPassword} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Photo de profil</label>
                <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files[0])} />
              </div>
            </div>
            <button className="btn btn-primary btn-block" type="submit" disabled={loading} style={{ marginTop: 14 }}>
              {loading ? 'Inscription…' : "S'inscrire"}
            </button>
          </form>

          <div className="auth-links">
            Déjà un compte ? <Link to="/login">Connectez-vous</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
