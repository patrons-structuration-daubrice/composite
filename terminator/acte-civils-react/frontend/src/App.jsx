import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';

import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import ProtectedRoute from './components/ProtectedRoute';

import NaissanceList from './pages/naissance/NaissanceList';
import NaissanceAdd from './pages/naissance/NaissanceAdd';
import NaissanceDetail from './pages/naissance/NaissanceDetail';

import MariageList from './pages/mariage/MariageList';
import MariageAdd from './pages/mariage/MariageAdd';
import MariageDetail from './pages/mariage/MariageDetail';

import DecesList from './pages/deces/DecesList';
import DecesAdd from './pages/deces/DecesAdd';
import DecesDetail from './pages/deces/DecesDetail';

import DivorceList from './pages/divorce/DivorceList';
import DivorceAdd from './pages/divorce/DivorceAdd';
import DivorceDetail from './pages/divorce/DivorceDetail';

import OfficierList from './pages/officiers/OfficierList';
import OfficierForm from './pages/officiers/OfficierForm';
import SecretaireList from './pages/secretaires/SecretaireList';
import SecretaireForm from './pages/secretaires/SecretaireForm';
import SousCentreList from './pages/sousCentres/SousCentreList';
import SousCentreForm from './pages/sousCentres/SousCentreForm';
import JournalList from './pages/journal/JournalList';
import AdminProfile from './pages/profil/AdminProfile';
import Souche from './pages/Souche';

function PublicOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-box">Chargement…</div>;
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />

      <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />

      <Route path="/naissances" element={<ProtectedRoute><NaissanceList /></ProtectedRoute>} />
      <Route path="/naissances/nouveau" element={<ProtectedRoute><NaissanceAdd /></ProtectedRoute>} />
      <Route path="/naissances/:id" element={<ProtectedRoute><NaissanceDetail /></ProtectedRoute>} />
      <Route path="/naissances/:id/modifier" element={<ProtectedRoute><NaissanceAdd /></ProtectedRoute>} />

      <Route path="/mariages" element={<ProtectedRoute><MariageList /></ProtectedRoute>} />
      <Route path="/mariages/nouveau" element={<ProtectedRoute><MariageAdd /></ProtectedRoute>} />
      <Route path="/mariages/:id" element={<ProtectedRoute><MariageDetail /></ProtectedRoute>} />
      <Route path="/mariages/:id/modifier" element={<ProtectedRoute><MariageAdd /></ProtectedRoute>} />

      <Route path="/deces" element={<ProtectedRoute><DecesList /></ProtectedRoute>} />
      <Route path="/deces/nouveau" element={<ProtectedRoute><DecesAdd /></ProtectedRoute>} />
      <Route path="/deces/:id" element={<ProtectedRoute><DecesDetail /></ProtectedRoute>} />
      <Route path="/deces/:id/modifier" element={<ProtectedRoute><DecesAdd /></ProtectedRoute>} />

      <Route path="/divorces" element={<ProtectedRoute><DivorceList /></ProtectedRoute>} />
      <Route path="/divorces/nouveau" element={<ProtectedRoute><DivorceAdd /></ProtectedRoute>} />
      <Route path="/divorces/:id" element={<ProtectedRoute><DivorceDetail /></ProtectedRoute>} />
      <Route path="/divorces/:id/modifier" element={<ProtectedRoute><DivorceAdd /></ProtectedRoute>} />

      <Route path="/souche" element={<ProtectedRoute><Souche /></ProtectedRoute>} />
      <Route path="/journal" element={<ProtectedRoute roles={['administrateur', 'officier']}><JournalList /></ProtectedRoute>} />
      <Route path="/profil" element={<ProtectedRoute roles={['administrateur']}><AdminProfile /></ProtectedRoute>} />

      <Route path="/officiers" element={<ProtectedRoute roles={['administrateur']}><OfficierList /></ProtectedRoute>} />
      <Route path="/officiers/nouveau" element={<ProtectedRoute roles={['administrateur']}><OfficierForm /></ProtectedRoute>} />
      <Route path="/officiers/:id/modifier" element={<ProtectedRoute roles={['administrateur']}><OfficierForm /></ProtectedRoute>} />

      <Route path="/secretaires" element={<ProtectedRoute roles={['administrateur', 'officier']}><SecretaireList /></ProtectedRoute>} />
      <Route path="/secretaires/nouveau" element={<ProtectedRoute roles={['administrateur']}><SecretaireForm /></ProtectedRoute>} />
      <Route path="/secretaires/:id/modifier" element={<ProtectedRoute roles={['administrateur']}><SecretaireForm /></ProtectedRoute>} />

      <Route path="/sous-centres" element={<ProtectedRoute roles={['administrateur']}><SousCentreList /></ProtectedRoute>} />
      <Route path="/sous-centres/nouveau" element={<ProtectedRoute roles={['administrateur']}><SousCentreForm /></ProtectedRoute>} />
      <Route path="/sous-centres/:id/modifier" element={<ProtectedRoute roles={['administrateur']}><SousCentreForm /></ProtectedRoute>} />

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
