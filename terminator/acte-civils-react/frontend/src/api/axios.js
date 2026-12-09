import axios from 'axios';

// Remplace les appels PHP par une API Node.js/Express — le cookie httpOnly gère la session
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  withCredentials: true,
});

export default api;
