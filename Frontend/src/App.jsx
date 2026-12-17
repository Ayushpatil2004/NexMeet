import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider } from './contexts/AuthContext';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const Authentication = lazy(() => import('./pages/Authentication'));
const HomeComponent = lazy(() => import('./pages/Home'));
const History = lazy(() => import('./pages/History'));
const VideoMeet = lazy(() => import('./pages/VideoMeet'));

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "unconfigured";

const RouteFallback = () => (
  <div
    style={{
      minHeight: "100dvh",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: "0.85rem",
      background: "#0b0f19",
      color: "#cbd5e1",
      fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
      fontSize: "0.92rem",
      fontWeight: 500
    }}
  >
    <div
      style={{
        width: "34px",
        height: "34px",
        borderRadius: "50%",
        border: "3px solid rgba(89, 120, 243, 0.25)",
        borderTopColor: "#5978f3",
        animation: "nexmeetSpin 0.75s linear infinite"
      }}
    />
    <style>{`@keyframes nexmeetSpin { to { transform: rotate(360deg); } }`}</style>
    <span>Loading NexMeet...</span>
  </div>
);

function App() {
  return (
    <GoogleOAuthProvider clientId={googleClientId}>
      <Router>
        <AuthProvider>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path='/' element={<LandingPage />} />
              <Route path='/auth' element={<Authentication />} />
              <Route path='/home' element={<HomeComponent />} />
              <Route path='/history' element={<History />} />
              <Route path='/:url' element={<VideoMeet />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </Router>
    </GoogleOAuthProvider>
  );
}

export default App;
