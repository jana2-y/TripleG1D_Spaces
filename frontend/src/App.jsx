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
import StudentProgramDetails from './pages/EndUserPages/programDetailss';
import MyPrograms from './pages/EndUserPages/myprogams';
import Events from './pages/EndUserPages/events';
import CoachHome from './pages/CoachPages/coachHome';
import AddProgram from './pages/CoachPages/addProgram';
import CoachMyPrograms from './pages/CoachPages/myPrograms';
import ProgramDetails from './pages/CoachPages/programDetails';
import ProgramStudents from './pages/CoachPages/programStudents';
import Schedule from './pages/CoachPages/schedule';
import CoachProfile from './pages/CoachPages/coachProfile';
import AdminHome from './pages/AdminPages/adminhome';
import AdminRewards from './pages/AdminPages/reward';
import AdminFacilities from './pages/AdminPages/adminFacilities';
import AddFacility from './pages/AdminPages/addFacility';
import AddEvent from './pages/AdminPages/addEvent';
import AddOffer from './pages/AdminPages/addOffer';
import AdminUsers from './pages/AdminPages/adminUsers';
import ManageEvents from './pages/AdminPages/manageEvents';
import AdminReports from './pages/AdminPages/adminReports';


// where a signed-in user should land
const homeFor = () => {
  const role = getStoredUser()?.role;
  if (role === 'COACH') return '/coach/home';
  if (role === 'ADMIN') return '/admin/home';
  if (role === 'FACILITY_STAFF') return '/facility/home';
  return '/home';
};

// coaches get their own profile page, everyone else keeps the normal one
const ProfileRoute = () => (String(getStoredUser()?.role).toUpperCase() === 'COACH' ? <CoachProfile /> : <Profile />);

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
          <Route path="/profile" element={<ProfileRoute />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/wallet" element={<Wallet />} />
          <Route path="/rewards" element={<Rewards />} />
          <Route path="/training" element={<Training />} />
          <Route path="/programs/:id" element={<StudentProgramDetails />} />
          <Route path="/my-programs" element={<MyPrograms />} />
          <Route path="/myprogams" element={<MyPrograms />} />
          <Route path="/events" element={<Events />} />

          {/* Coach routes */}
          <Route element={<RequireCoach />}>
            <Route path="/coach/home" element={<CoachHome />} />
            <Route path="/coachhome" element={<CoachHome />} />
            <Route path="/coach/programs" element={<CoachMyPrograms />} />
            <Route path="/coach/programs/new" element={<AddProgram />} />
            <Route path="/coach/programs/:id" element={<ProgramDetails />} />
            <Route path="/coach/programs/:id/students" element={<ProgramStudents />} />
            <Route path="/coach/schedule" element={<Schedule />} />
            <Route path="/coach/profile" element={<CoachProfile />} />
          </Route>

          {/* Admin routes */}
          <Route path="/admin/home" element={<AdminHome />} />
          <Route path="/adminhome" element={<AdminHome />} />
          <Route path="/admin/facilities" element={<AdminFacilities />} />
          <Route path="/admin/facilities/new" element={<AddFacility />} />
          <Route path="/admin/events/new" element={<AddEvent kind="EVENT" />} />
          <Route path="/admin/tournaments/new" element={<AddEvent kind="TOURNAMENT" />} />
          <Route path="/admin/offers/new" element={<AddOffer />} />
          <Route path="/admin/users" element={<AdminUsers />} />
          <Route path="/admin/rewards" element={<AdminRewards />} />
          <Route path="/reward" element={<AdminRewards />} />
          <Route path="/admin/reports" element={<AdminReports />} />
          <Route path="/admin/events" element={<ManageEvents kind="EVENT" />} />
          <Route path="/admin/tournaments" element={<ManageEvents kind="TOURNAMENT" />} />

        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}