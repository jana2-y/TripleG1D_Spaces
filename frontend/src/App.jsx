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
import Settings from './pages/EndUserPages/settings';
import Wallet from './pages/EndUserPages/wallet';
import Rewards from './pages/EndUserPages/rewards';
import Training from './pages/EndUserPages/training';
import MyPrograms from './pages/EndUserPages/myprogams';
import Events from './pages/EndUserPages/events';
import CoachHome from './pages/CoachPages/coachHome';
import AddProgram from './pages/CoachPages/addProgram';
import AdminHome from './pages/AdminPages/adminhome';
import AdminRewards from './pages/AdminPages/reward';
import FacilityHome from './pages/FacilityStaffPages/facilityhome';

// where a signed-in user should land
const homeFor = () => {
  const role = getStoredUser()?.role;
  if (role === 'COACH') return '/coach/home';
  if (role === 'ADMIN') return '/admin/home';
  if (role === 'FACILITY_STAFF') return '/facility/home';
  return '/home';
};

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
          <Route path="/settings" element={<Settings />} />
          <Route path="/wallet" element={<Wallet />} />
          <Route path="/rewards" element={<Rewards />} />
          <Route path="/training" element={<Training />} />
          <Route path="/my-programs" element={<MyPrograms />} />
          <Route path="/myprogams" element={<MyPrograms />} />
          <Route path="/events" element={<Events />} />

          {/* Coach routes */}
          <Route element={<RequireCoach />}>
            <Route path="/coach/home" element={<CoachHome />} />
            <Route path="/coachhome" element={<CoachHome />} />
            <Route path="/coach/programs/new" element={<AddProgram />} />
          </Route>

          {/* Admin & Facility Staff routes */}
          <Route path="/admin/home" element={<AdminHome />} />
          <Route path="/adminhome" element={<AdminHome />} />
          <Route path="/admin/rewards" element={<AdminRewards />} />
          <Route path="/reward" element={<AdminRewards />} />
          <Route path="/facility/home" element={<FacilityHome />} />
          <Route path="/facilityhome" element={<FacilityHome />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
