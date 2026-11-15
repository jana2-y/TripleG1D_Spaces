import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import RequireAuth from './components/RequireAuth';
import RequireCoach from './components/RequireCoach';
import { getToken, getStoredUser } from './api/client';
import Login from './pages/LoginPage/login';
import Register from './pages/SignupPage/register';
import Home from './pages/EndUserPages/home';
import BookingsHistory from './pages/EndUserPages/history';
import Booking from './pages/EndUserPages/booking';
import Profile from './pages/EndUserPages/profile';
import Wallet from './pages/EndUserPages/wallet';
import Rewards from './pages/EndUserPages/rewards';
import CoachHome from './pages/CoachPages/coachHome';
import AddProgram from './pages/CoachPages/addProgram';

// where a signed-in user should land
const homeFor = () => (getStoredUser()?.role === 'COACH' ? '/coach/home' : '/home');

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* first page: login, or straight to the right home if already signed in */}
        <Route path="/" element={<Navigate to={getToken() ? homeFor() : '/login'} replace />} />

        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* only for signed-in users */}
        <Route element={<RequireAuth />}>
          <Route path="/home" element={<Home />} />
          <Route path="/past-bookings" element={<BookingsHistory />} />
          <Route path="/booking" element={<Booking />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/wallet" element={<Wallet />} />
          <Route path="/rewards" element={<Rewards />} />

          {/* only for coaches */}
          <Route element={<RequireCoach />}>
            <Route path="/coach/home" element={<CoachHome />} />
            <Route path="/coach/programs/new" element={<AddProgram />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}