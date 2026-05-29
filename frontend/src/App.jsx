import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Dashboard from './components/Dashboard';
import ReportForm from './components/ReportForm';
import ReportDetail from './components/ReportDetail';
import AdminPanel from './components/AdminPanel';
import Login from './components/Login';

function AppContent() {
  useLocation();
  const isAuth = !!localStorage.getItem('access_token');
  const isStaff = localStorage.getItem('is_staff') === 'true';

  return (
    <Routes>
      <Route path="/login" element={isAuth ? <Navigate to="/dashboard" replace /> : <Login />} />
      <Route path="/dashboard" element={isAuth ? <Dashboard /> : <Navigate to="/login" replace />} />
      <Route path="/report/create" element={isAuth ? <ReportForm /> : <Navigate to="/login" replace />} />
      <Route path="/report/:id/edit" element={isAuth ? <ReportForm /> : <Navigate to="/login" replace />} />
      <Route path="/report/:id" element={isAuth ? <ReportDetail /> : <Navigate to="/login" replace />} />
      <Route path="/admin" element={isAuth && isStaff ? <AdminPanel /> : <Navigate to={isAuth ? '/dashboard' : '/login'} replace />} />
      <Route path="/admin/report/:id" element={isAuth && isStaff ? <ReportDetail admin /> : <Navigate to={isAuth ? '/dashboard' : '/login'} replace />} />
      <Route path="/" element={<Navigate to={isAuth ? "/dashboard" : "/login"} replace />} />
      <Route path="*" element={<Navigate to={isAuth ? "/dashboard" : "/login"} replace />} />
    </Routes>
  );
}

function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}

export default App;
