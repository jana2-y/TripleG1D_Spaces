import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import RequireAuth from './components/RequireAuth';
import { getToken } from './api/client';
import Login from './pages/LoginPage/login';
import Register from './pages/SignupPage/register';
import Home from './pages/EndUserPages/home';
import BookingsHistory from './pages/EndUserPages/history';
import Booking from './pages/EndUserPages/booking';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* first page: login, or straight to home if already signed in */}
        <Route path="/" element={<Navigate to={getToken() ? '/home' : '/login'} replace />} />

        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* only for signed-in users */}
        {/* <Route element={<RequireAuth />}> */}
        <Route path="/home" element={<Home />} />
        <Route path="/past-bookings" element={<BookingsHistory />} />
        <Route path="/booking" element={<Booking />} />
        {/* </Route> */}

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}