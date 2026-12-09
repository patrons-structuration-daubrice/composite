import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Chart from 'chart.js/auto';
import api from '../api/axios';
import Layout from '../components/Layout';
import StatCard from '../components/StatCard';
import { useAuth } from '../context/AuthContext';

// Static demo data for the monthly stats chart.
// (In a real app this would come from an API call, keyed by year.)
const chartData = {
  2020: {
    labels: ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'],
    data: {
      naissances: [90, 110, 130, 125, 140, 135, 150, 160, 155, 145, 130, 180],
      mariages: [45, 55, 65, 30, 70, 80, 85, 90, 75, 65, 60, 100],
      divorces: [15, 20, 22, 10, 25, 20, 30, 35, 28, 20, 18, 40],
      deces: [25, 30, 35, 28, 22, 30, 40, 50, 45, 37, 30, 60],
    },
  },
  2021: {
    labels: ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'],
    data: {
      naissances: [100, 120, 150, 130, 160, 140, 170, 180, 160, 150, 140, 200],
      mariages: [50, 60, 70, 40, 80, 90, 100, 110, 95, 85, 75, 120],
      divorces: [20, 25, 30, 15, 28, 22, 35, 40, 30, 27, 25, 50],
      deces: [30, 20, 40, 35, 25, 30, 50, 60, 45, 38, 29, 70],
    },
  },
  2022: {
    labels: ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'],
    data: {
      naissances: [100, 120, 150, 130, 160, 140, 170, 180, 160, 150, 140, 200],
      mariages: [50, 60, 70, 40, 80, 90, 100, 110, 95, 85, 75, 120],
      divorces: [20, 25, 30, 15, 28, 22, 35, 40, 30, 27, 25, 50],
      deces: [30, 20, 40, 35, 25, 30, 50, 60, 45, 38, 29, 70],
    },
  },
  2023: {
    labels: ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'],
    data: {
      naissances: [110, 130, 160, 140, 170, 150, 180, 190, 170, 160, 150, 210],
      mariages: [55, 65, 75, 50, 90, 95, 105, 115, 100, 90, 80, 130],
      divorces: [22, 27, 33, 17, 35, 30, 40, 45, 33, 30, 28, 60],
      deces: [28, 19, 45, 32, 29, 25, 55, 65, 50, 40, 30, 80],
    },
  },
};

function MonthlyStatsCard() {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);
  const [yearInput, setYearInput] = useState(2020);
  const [activeYear, setActiveYear] = useState(2020);

  // Create the chart once on mount, destroy it on unmount.
  useEffect(() => {
    chartRef.current = new Chart(canvasRef.current.getContext('2d'), {
      type: 'bar',
      data: {
        labels: chartData[activeYear].labels,
        datasets: [
          {
            label: 'Naissances',
            data: chartData[activeYear].data.naissances,
            backgroundColor: 'rgba(75, 192, 192, 0.2)',
            borderColor: 'rgba(75, 192, 192, 1)',
            borderWidth: 1,
          },
          {
            label: 'Mariages',
            data: chartData[activeYear].data.mariages,
            backgroundColor: 'rgba(153, 102, 255, 0.2)',
            borderColor: 'rgba(153, 102, 255, 1)',
            borderWidth: 1,
          },
          {
            label: 'Divorces',
            data: chartData[activeYear].data.divorces,
            backgroundColor: 'rgba(255, 159, 64, 0.2)',
            borderColor: 'rgba(255, 159, 64, 1)',
            borderWidth: 1,
          },
          {
            label: 'Décès',
            data: chartData[activeYear].data.deces,
            backgroundColor: 'rgba(255, 99, 132, 0.2)',
            borderColor: 'rgba(255, 99, 132, 1)',
            borderWidth: 1,
          },
        ],
      },
      options: {
        scales: {
          x: { title: { display: true, text: 'Mois' } },
          y: { beginAtZero: true, title: { display: true, text: "Nombre d'Actes" } },
        },
      },
    });

    return () => chartRef.current?.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update the chart whenever activeYear changes.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const yearData = chartData[activeYear];
    chart.data.labels = yearData.labels;
    chart.data.datasets[0].data = yearData.data.naissances;
    chart.data.datasets[1].data = yearData.data.mariages;
    chart.data.datasets[2].data = yearData.data.divorces;
    chart.data.datasets[3].data = yearData.data.deces;
    chart.update();
  }, [activeYear]);

  const handleLoadData = () => {
    const year = parseInt(yearInput, 10);
    if (chartData[year]) {
      setActiveYear(year);
    } else {
      alert("Données non disponibles pour l'année saisie.");
    }
  };

  const rows = chartData[activeYear];

  return (
    <div className="container" style={{ marginTop: 40, width: '100%' }}>
      <div className="card">
        <div className="card-header">
          <h4>Statistiques Mensuelles des Actes Civils</h4>
        </div>
        <div className="card-body">
          <div className="mb-3">
            <label htmlFor="yearInput" className="form-label">Entrez l'année :</label>
            <input
              type="number"
              id="yearInput"
              className="form-control"
              value={yearInput}
              min={2000}
              max={2100}
              onChange={(e) => setYearInput(e.target.value)}
            />
            <button id="loadData" className="btn btn-primary mt-2 " onClick={handleLoadData}  >
              Charger les données
            </button>
          </div>

          <canvas ref={canvasRef} id="myChart" />

        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/dashboard/stats')
      .then(({ data }) => setStats(data.data))
      .catch(() => setError('Impossible de charger les statistiques.'));
  }, []);

  return (
    <Layout title="Tableau de bord">
      <h2>Bonjour, {user?.prenom} 👋</h2>
      <p className="text-muted mb-16">Voici un aperçu des actes enregistrés à la mairie.</p>

      {error && <div className="alert alert-error">{error}</div>}

      {!stats ? (
        <div className="loading-box">Chargement des statistiques…</div>
      ) : (
        <>
          <div className="stats-grid">
            <StatCard label="Actes de naissance" value={stats.totals.naissances} icon="👶" />
            <StatCard label="Actes de mariage" value={stats.totals.mariages} icon="💍" className="mariage" />
            <StatCard label="Actes de décès" value={stats.totals.deces} icon="🕊️" className="deces" />
            <StatCard label="Actes de divorce" value={stats.totals.divorces} icon="📄" className="divorce" />
            {user?.role === 'administrateur' && (
              <StatCard label="Officiers d'état civil" value={stats.totals.officiers} icon="🧑‍💼" className="officiers" />
            )}
            {(user?.role === 'officier' || user?.role === 'secretaire') && (
              <StatCard label="Actes en attente de validation" value={stats.totals.enAttente} icon="⏳" className="officiers" />
            )}
          </div>      

          <MonthlyStatsCard />

              <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr', alignItems: 'start' }}>
            <div className="card">
              <div className="card-header"><h3>Dernières naissances déclarées</h3></div>
              <div className="card-body">
                {stats.dernieresNaissances.length === 0 && <p className="text-muted">Aucune déclaration.</p>}
                {stats.dernieresNaissances.map((n) => (
                  <div key={n.id} className="flex-between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                    <span>{n.prenom_enfant} {n.nom_enfant}</span>
                    <span className="text-muted" style={{ fontSize: '0.82rem' }}>{n.date_naissance}</span>
                  </div>
                ))}
                <Link to="/naissances" className="btn btn-outline btn-sm mt-16">Voir le registre complet</Link>
              </div>
            </div>

            <div className="card">
              <div className="card-header"><h3>Derniers mariages célébrés</h3></div>
              <div className="card-body">
                {stats.derniersMariages.length === 0 && <p className="text-muted">Aucune déclaration.</p>}
                {stats.derniersMariages.map((m) => (
                  <div key={m.id} className="flex-between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                    <span>{m.nom_epoux} &amp; {m.nom_epouse}</span>
                    <span className="text-muted" style={{ fontSize: '0.82rem' }}>{m.date_mariage}</span>
                  </div>
                ))}
                <Link to="/mariages" className="btn btn-outline btn-sm mt-16">Voir le registre complet</Link>
              </div>
            </div>
          </div>
          
        </>
      )}
    </Layout>
  );
}