import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// Layouts & Routing
import DashboardLayout from './components/layout/DashboardLayout';
import ProtectedRoute from './components/common/ProtectedRoute';

// Pages
import Login from './pages/Login';
import Unauthorized from './pages/Unauthorized';
import Dashboard from './pages/Dashboard';
import Attendance from './pages/Attendance';
import Leave from './pages/Leave';
import Fees from './pages/Fees';
import Results from './pages/Results';
import ExamsPortal from './pages/ExamsPortal';

// Admin Pages
import AttendanceManagement from './pages/admin/AttendanceManagement';
import LeaveApprovals from './pages/admin/LeaveApprovals';
import ExamManagement from './pages/admin/ExamManagement';
import ResultsManagement from './pages/admin/ResultsManagement';

// Super Admin Pages
import UserManagement from './pages/admin/UserManagement';
import SystemLeaves from './pages/admin/SystemLeaves';
import FeeGeneration from './pages/admin/FeeGeneration';
import Announcements from './pages/admin/Announcements';
import TimetableManagement from './pages/admin/TimetableManagement';

// Finance Pages
import FinanceDashboard from './pages/finance/FinanceDashboard';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/unauthorized" element={<Unauthorized />} />

          {/* Protected Routes (Require any logged-in user) */}
          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/attendance" element={<Attendance />} />
              <Route path="/leave" element={<Leave />} />
              <Route path="/fees" element={<Fees />} />
              <Route path="/results" element={<Results />} />
              <Route path="/exams" element={<ExamsPortal />} />

              {/* Admin Routes */}
              <Route path="/admin/attendance" element={<AttendanceManagement />} />
              <Route path="/admin/leaves" element={<LeaveApprovals />} />
              <Route path="/admin/exams" element={<ExamManagement />} />
              <Route path="/admin/results" element={<ResultsManagement />} />

              {/* Finance / Super Admin Shared Routes */}
              <Route element={<ProtectedRoute allowedRoles={['FINANCE', 'SUPER_ADMIN']} />}>
                <Route path="/finance/fees" element={<FinanceDashboard />} />
              </Route>

              {/* Super Admin Only Routes */}
              <Route element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']} />}>
                <Route path="/superadmin/users" element={<UserManagement />} />
                <Route path="/superadmin/leaves" element={<SystemLeaves />} />
                <Route path="/superadmin/fees" element={<FeeGeneration />} />
                <Route path="/superadmin/announcements" element={<Announcements />} />
                <Route path="/superadmin/timetables" element={<TimetableManagement />} />
              </Route>
            </Route>
          </Route>

          {/* Fallback to login/404 */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
      {/* Global toast notification container */}
      <ToastContainer position="top-right" autoClose={3000} />
    </AuthProvider>
  );
}

export default App;
