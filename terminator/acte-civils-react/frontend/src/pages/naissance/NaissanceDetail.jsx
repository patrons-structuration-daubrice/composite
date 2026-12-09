import { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/axios';
import Layout from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import ApproveBox from '../../components/ApproveBox';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace('/api', '');

const COLORS = {
  navy: '#383a5c',      // Couleur violacée/marine des pilules et titres
  navyDark: '#383a5c',  // Bouton central "Copie Littérale"
  green: '#1a4325',     // Boutons vert foncé "Imprimer Extrait" et "Afficher Extrait"
  bgCard: '#eeeeee',    // Fond gris de la carte centrale
};

const styles = {
  pageWrapper: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    padding: '20px 0',
    fontFamily: '"Times New Roman", Times, Georgia, serif',
  },
  titleContainer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 40,
  },
  babyIcon: {
    width: 42,
    height: 42,
    fill: COLORS.navy,
  },
  mainTitle: {
    fontSize: 32,
    fontWeight: 700,
    color: COLORS.navy,
    letterSpacing: '0.05em',
    textTransform: 'uppercase',
    margin: 0,
    fontFamily: '"Times New Roman", Times, Georgia, serif',
  },
  card: {
    background: COLORS.bgCard,
    borderRadius: 16,
    padding: '36px 48px',
    width: '100%',
    maxWidth: 900,
    boxSizing: 'border-box',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: '50%',
    background: COLORS.navy,
    color: '#ffffff',
    fontSize: 18,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    textDecoration: 'none',
    marginBottom: 28,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    rowGap: 24,
    columnGap: 30,
    marginBottom: 36,
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  label: {
    fontWeight: 700,
    color: '#000000',
    fontSize: 17,
    whiteSpace: 'nowrap',
    fontFamily: '"Times New Roman", Times, Georgia, serif',
  },
  pill: {
    background: COLORS.navy,
    color: '#ffffff',
    borderRadius: 999,
    padding: '8px 18px',
    fontSize: 16,
    flex: 1,
    textAlign: 'center',
    fontFamily: '"Times New Roman", Times, Georgia, serif',
  },
  actions: {
    display: 'flex',
    justifyContent: 'center',
    gap: 20,
    marginTop: 10,
  },
  btnGreen: {
    background: COLORS.green,
    color: '#ffffff',
    border: 'none',
    borderRadius: 6,
    padding: '12px 24px',
    fontSize: 16,
    fontWeight: 400,
    fontFamily: '"Times New Roman", Times, Georgia, serif',
    textDecoration: 'none',
    display: 'inline-block',
  },
  btnNavy: {
    background: COLORS.navyDark,
    color: '#ffffff',
    border: 'none',
    borderRadius: 6,
    padding: '12px 24px',
    fontSize: 16,
    fontWeight: 400,
    fontFamily: '"Times New Roman", Times, Georgia, serif',
    textDecoration: 'none',
    display: 'inline-block',
  },
};

export default function NaissanceDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [acte, setActe] = useState(null);
  const [error, setError] = useState('');
  const [soucheMsg, setSoucheMsg] = useState('');

  const reload = useCallback(() => {
    api.get(`/naissances/${id}`)
      .then(({ data }) => setActe(data.data))
      .catch(() => setError('Acte introuvable.'));
  }, [id]);

  useEffect(() => { reload(); }, [reload]);

  const canPrint = user?.role === 'administrateur' || acte?.statut === 'validee';

  const handlePrint = async (path) => {
    try {
      const { data } = await api.get(`/souche/verifier/naissance/${id}`);
      if (!data.peutImprimer) {
        setSoucheMsg(`⛔ ${data.message}`);
        setTimeout(() => setSoucheMsg(''), 8000);
        return;
      }
    } catch (err) {
      setSoucheMsg(err.response?.data?.message || 'Erreur lors de la vérification avant impression.');
      setTimeout(() => setSoucheMsg(''), 8000);
      return;
    }

    const confirmed = window.confirm(
      "Confirmer l'impression de cet acte ? Une copie sera automatiquement archivée dans la souche."
    );
    if (!confirmed) return;
    window.open(`${API_ORIGIN}/api/naissances/${id}/${path}/souche`, '_blank', 'noopener,noreferrer');
    setSoucheMsg("✅ Acte envoyé à l'impression et archivé dans la souche.");
    setTimeout(() => setSoucheMsg(''), 6000);
  };

  return (
    <Layout title="">
      <div style={styles.pageWrapper}>
        {/* Titre avec Icône Bébé */}
        <div style={styles.titleContainer}>
          <svg style={styles.babyIcon} viewBox="0 0 24 24">
            <path d="M12,2A3,3 0 0,0 9,5A3,3 0 0,0 12,8A3,3 0 0,0 15,5A3,3 0 0,0 12,2M12,9C9.67,9 7.67,10.25 6.6,12.16C6.2,12.87 6.5,13.77 7.21,14.17C7.92,14.57 8.82,14.3 9.22,13.6C9.83,12.57 10.87,12 12,12C13.13,12 14.17,12.57 14.78,13.6C15.18,14.3 16.08,14.57 16.79,14.17C17.5,13.77 17.8,12.87 17.4,12.16C16.33,10.25 14.33,9 12,9M5,15E2,2 0 0,0 3,17E2,2 0 0,0 5,19A2,2 0 0,0 7,17A2,2 0 0,0 5,15M19,15A2,2 0 0,0 17,17A2,2 0 0,0 19,19A2,2 0 0,0 21,17A2,2 0 0,0 19,15Z" />
          </svg>
          <h1 style={styles.mainTitle}>DETAILS DE L'ACTE DE NAISSANCE</h1>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {!acte && !error && <div className="loading-box">Chargement…</div>}

        {acte && (
          <div style={{ width: '100%', maxWidth: 900 }}>
            <ApproveBox acte={acte} apiPath={`/naissances/${acte.id_auto}`} onUpdated={reload} />
          </div>
        )}

        {acte && (
          <div style={styles.card}>
            {/* Bouton retour rond violet avec flèche blanche */}
            <Link to="/naissances" style={styles.backBtn} aria-label="Retour">
              ➔
            </Link>

            {/* Grille exacte de 4 lignes de 2 colonnes */}
            <div style={styles.grid}>
              {/* Ligne 1 */}
              <div style={styles.row}>
                <span style={styles.label}>N° Bulletin :</span>
                <span style={styles.pill}>{acte.numero_acte || acte.id}</span>
              </div>
              <div style={styles.row}>
                <span style={styles.label}>Régistre de l'Année :</span>
                <span style={styles.pill}>{acte.date_enregistrement}</span>
              </div>

              {/* Ligne 2 */}
              <div style={styles.row}>
                <span style={styles.label}>Prénom :</span>
                <span style={styles.pill}>{acte.prenom_enfant}</span>
              </div>
              <div style={styles.row}>
                <span style={styles.label}>Nom de Famille :</span>
                <span style={styles.pill}>{acte.nom_enfant}</span>
              </div>

              {/* Ligne 3 */}
              <div style={styles.row}>
                <span style={styles.label}>Date de Naissance :</span>
                <span style={styles.pill}>{acte.date_naissance}</span>
              </div>
              <div style={styles.row}>
                <span style={styles.label}>Lieu de Naissance :</span>
                <span style={styles.pill}>{acte.lieu_naissance}</span>
              </div>

              {/* Ligne 4 */}
              <div style={styles.row}>
                <span style={styles.label}>Prénom du Père :</span>
                <span style={styles.pill}>{acte.prenom_pere || acte.nom_pere}</span>
              </div>
              <div style={styles.row}>
                <span style={styles.label}>Prénom de la Mère :</span>
                <span style={styles.pill}>{acte.prenom_mere || acte.nom_mere}</span>
              </div>
            </div>

            {soucheMsg && <div className={`alert ${soucheMsg.startsWith('⛔') ? 'alert-error' : 'alert-success'}`} style={{ marginBottom: 16 }}>{soucheMsg}</div>}

            {/* Les boutons du bas */}
            <div style={styles.actions}>
              {canPrint ? (
                <>
                  <button type="button" style={styles.btnGreen} onClick={() => handlePrint('extrait')}>
                    Imprimer Extrait
                  </button>

                  <button type="button" style={styles.btnNavy} onClick={() => handlePrint('copie')}>
                    Copie Littérale
                  </button>

                  <a
                    style={styles.btnGreen}
                    href={`${API_ORIGIN}/api/naissances/${id}/extrait`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Afficher Extrait
                  </a>
                </>
              ) : (
                <div className="alert alert-info" style={{ margin: 0 }}>
                  Cet acte doit être approuvé par un officier avant de pouvoir être imprimé.
                </div>
              )}

              <Link style={styles.btnNavy} to={`/naissances/${id}/modifier`}>
                ✏️ Modifier
              </Link>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}