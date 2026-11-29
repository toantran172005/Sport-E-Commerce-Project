import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import { purgeDeprecatedStorage, cleanMultiUserStorage } from './utils/storageCleanup.js';

purgeDeprecatedStorage();
cleanMultiUserStorage();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
