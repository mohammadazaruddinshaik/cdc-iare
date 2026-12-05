import React, { useState, useEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Outlet } from 'react-router-dom';

// --- Context & Core Components ---
import { AuthProvider, useAuth } from './context/AuthContext';
import { StudentSectorProvider } from './context/StudentSectorContext';
import StudentSectorNav from './components/StudentSectorNav';
import { FacultySectorProvider } from './context/FacultySectorContext';
import FacultySectorNav from './components/FacultySectorNav';
import ProtectedRoute from './components/ProtectedRoute';
import ErrorPage from './components/ErrorPage'; 
import Loader from './components/Loader'; 

// --- Eager Load (Load immediately) ---
import LoginPage from './pages/CommonPages/LoginPage';

// --- Lazy Load (Load only when needed) ---
// 1. Common Pages
const LeaderboardPage = lazy(() => import('./pages/CommonPages/LeaderBoardPage'));
const TimeTablePage = lazy(() => import('./pages/StudentPages/TimeTablePage'));
const ViewAttendance = lazy(() => import('./pages/CommonPages/ViewAttendancePage'));
const PostAttendance = lazy(() => import('./pages/CommonPages/PostAttendancePage'));
const MultiBatchAttendancePage = lazy(() => import('./pages/CommonPages/MultiBatchAttendancePage'));
const FacultyActionPage = lazy(() => import('./pages/CommonPages/FacultyActionPage'));
const BatchWiseReport = lazy(() => import('./pages/CommonPages/BatchWiseReportPage'));

// 2. Admin Pages
const AdminDashboard = lazy(() => import('./pages/AdminPages/AdminDashboard'));
const SuperAdminDashboard = lazy(() => import('./pages/SuperAdminPages/SuperAdminDashboard'));
const SectorManagementPage = lazy(() => import('./pages/SuperAdminPages/SectorManagementPage'));
const AdminManagementPage = lazy(() => import('./pages/SuperAdminPages/AdminManagementPage'));
const SuperAdminManageFacultyPage = lazy(() => import('./pages/SuperAdminPages/ManageFacultyPage'));
const ManageStudentsPage = lazy(() => import('./pages/SuperAdminPages/ManageStudentsPage'));
const SuperAdminSystemAdministrationPage = lazy(() => import('./pages/SuperAdminPages/SystemAdministrationPage'));
const AdminProfilePage = lazy(() => import('./pages/AdminPages/AdminProfilePage'));
const AdminTimetablePage = lazy(() => import('./pages/AdminPages/AdminTimeTablePage'));
const ManageStudentPage = lazy(() => import('./pages/AdminPages/ManageStudentPage'));
const ManageFacultyPage = lazy(() => import('./pages/AdminPages/ManageFacultyPage'));
const ManageAttendancePage = lazy(() => import('./pages/AdminPages/ManageAttendancePage'));
const AdminAnnouncementsPage = lazy(() => import('./pages/AdminPages/AdminAnnouncementsPage'));
const CreateTimetablePage = lazy(() => import('./pages/AdminPages/CreateTimeTable'));
const SystemAdministrationPage = lazy(() => import('./pages/AdminPages/SystemAdministration'));
const SessionWiseReportPage = lazy(() => import('./pages/AdminPages/SessionWiseReportPage'));
const MonthlyReport = lazy(() => import('./pages/AdminPages/MonthlyReportPage'));
const CombinedAttendanceReportPage = lazy(() => import('./pages/AdminPages/CombinedAttendanceReportPage'));
const ModifyTimetablePage = lazy(() => import('./pages/AdminPages/ModifyTimetablePage'));
const AttendanceBackupsPage = lazy(() => import('./pages/AdminPages/AttendanceBackupsPage'));
const DebuggingPage = lazy(() => import('./pages/AdminPages/DebuggingPage'));

// 3. Faculty Pages
const FacultyDashboard = lazy(() => import('./pages/FacultyPages/FacultyDashboard'));
const FacultyProfilePage = lazy(() => import('./pages/FacultyPages/FacultyProfilePage'));
const FacultyMarkAttendancePage = lazy(() => import('./pages/FacultyPages/FacultyMarkAttendancePage'));
const UpdateStudentPage = lazy(() => import('./pages/FacultyPages/UpdateStudentPage'));
const FacultyTimetablePage = lazy(() => import('./pages/FacultyPages/FacultyTimeTablePage'));
const FacultyAnnouncementsPage = lazy(() => import('./pages/FacultyPages/FacultyAnnouncementsPage'));

// 4. Student Pages
const StudentDashboard = lazy(() => import('./pages/StudentPages/StudentDashboard'));
const StudentProfilePage = lazy(() => import('./pages/StudentPages/ProfilePage'));
const LogsPage = lazy(() => import('./pages/StudentPages/LogsPage'));
const InboxPage = lazy(() => import('./pages/StudentPages/AnnouncementsPage'));

// 5. Guest Pages 
const GuestDashboard = lazy(() => import('./pages/GuestPages/GuestDashboard'));
const GuestSessionWiseReportPage = lazy(() => import('./pages/GuestPages/GuestSessionWiseReportPage'));


/**
 * --- NetworkGuard ---
 * Wraps ONLY the specific routes that must fail when offline.
 */
const NetworkGuard = ({ children }) => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOnline) {
    return <ErrorPage type="network" onRetry={() => window.location.reload()} />;
  }

  return children;
};

/**
 * --- SessionGuard ---
 * Wraps all protected routes.
 */
const SessionGuard = () => {
  const { loading } = useAuth();

  if (loading) return <Loader />;
  
  return (
    <Suspense fallback={<Loader />}>
      <Outlet />
    </Suspense>
  );
};

// --- Route Definitions ---
const AppRoutes = () => {
  return (
    <Routes>
      {/* Public Route */}
      <Route path="/" element={<LoginPage />} />

      {/* Protected Area */}
      <Route element={<SessionGuard />}>
        
        {/* --- Common Routes --- */}
        <Route path="/leaderboard" element={
          <NetworkGuard>
            <LeaderboardPage />
          </NetworkGuard>
        } />
        
        <Route path="/timetable" element={<TimeTablePage />} />

        {/* --- Shared Admin, Faculty & Guest Routes --- */}
        <Route element={<ProtectedRoute allowedRoles={['SECTOR_ADMIN', 'faculty', 'guest_faculty']} />}>
          <Route path="/post-attendance" element={<PostAttendance />} />
          <Route path="/post-attendance-multiple" element={<MultiBatchAttendancePage />} />
          <Route path="/mark-attendance" element={<FacultyMarkAttendancePage />} />
          <Route path="/batch-report" element={<BatchWiseReport />} />
          <Route path="/faculty/action" element={<FacultyActionPage />} />
        </Route>

        {/* --- Admin Only Routes --- */}
        <Route element={<ProtectedRoute requiredRole="SECTOR_ADMIN" />}>
          <Route path="/admin/dashboard" element={
            <NetworkGuard>
              <AdminDashboard />
            </NetworkGuard>
          } />
          
          <Route path="/admin/manage-students" element={<ManageStudentPage />} />
          <Route path="/admin/manage-faculty" element={<ManageFacultyPage />} />
          <Route path="/admin/manage-attendance" element={<ManageAttendancePage />} />
          <Route path="/admin/create-timetable" element={<CreateTimetablePage />} />
          <Route path="/modify-timetable" element={<ModifyTimetablePage />} />

          <Route path="/admin/profile" element={<AdminProfilePage />} />
          <Route path="/admin/timetable" element={<AdminTimetablePage />} />
          <Route path="/admin/attendance" element={<ViewAttendance />} />
          <Route path="/admin/announcements" element={<AdminAnnouncementsPage />} />
          <Route path="/admin/system-admin" element={<SystemAdministrationPage />} />
          <Route path="/admin/attendance-backups" element={<AttendanceBackupsPage />} />
          <Route path="/admin/debugging" element={<DebuggingPage />} />
          <Route path="/session-report" element={<SessionWiseReportPage />} />
          <Route path="/monthly-report" element={<MonthlyReport />} />
          <Route path="/admin/combined-attendance-report" element={<CombinedAttendanceReportPage />} />
        </Route>

        {/* --- Super Admin Only Routes --- */}
        <Route element={<ProtectedRoute requiredRole="SUPER_ADMIN" />}>
          <Route path="/super-admin/dashboard" element={<SuperAdminDashboard />} />
          <Route path="/super-admin/sectors" element={<SectorManagementPage />} />
          <Route path="/super-admin/admins" element={<AdminManagementPage />} />
          <Route path="/super-admin/faculty" element={<SuperAdminManageFacultyPage />} />
          <Route path="/super-admin/students" element={<ManageStudentsPage />} />
          <Route path="/super-admin/system-administration" element={<SuperAdminSystemAdministrationPage />} />
        </Route>

        {/* --- Faculty Only Routes --- */}
        <Route element={<ProtectedRoute requiredRole="faculty" />}>
          <Route path="/faculty/dashboard" element={
            <NetworkGuard>
              <FacultyDashboard />
            </NetworkGuard>
          } />
          <Route path="/faculty/profile" element={<FacultyProfilePage />} />
          <Route path="/faculty/update-student" element={<UpdateStudentPage />} />
          <Route path="/faculty/students" element={<ViewAttendance />} />
          <Route path="/faculty/timetable" element={<FacultyTimetablePage />} />
          <Route path="/faculty/announcements" element={<FacultyAnnouncementsPage />} />
        </Route>

        {/* --- Student Only Routes --- */}
        <Route element={<ProtectedRoute requiredRole="student" />}>
          <Route path="/student/dashboard" element={
            <NetworkGuard>
              <StudentDashboard />
            </NetworkGuard>
          } />
          <Route path="/student/profile" element={<StudentProfilePage />} />
          <Route path="/logs" element={<LogsPage />} />
          <Route path="/inbox" element={<InboxPage />} />
        </Route>

        {/* --- Guest Only Routes --- */}
        <Route element={<ProtectedRoute requiredRole="guest_faculty" />}>
          <Route path="/guest/dashboard" element={
            <NetworkGuard>
              <GuestDashboard />
            </NetworkGuard>
          } />
          <Route path="/guest/session-report" element={<GuestSessionWiseReportPage />} />
        </Route>

        <Route path="*" element={<ErrorPage type="notfound" />} />
      </Route>
    </Routes>
  );
};

// --- MAIN APPLICATION ENTRY ---
function App() {
  const [errorType, setErrorType] = useState(null);

  useEffect(() => {
    const handleNetworkError = () => setErrorType('network'); 
    const handleServerError = () => setErrorType('server');   

    window.addEventListener('app-network-error', handleNetworkError);
    window.addEventListener('app-server-error', handleServerError);

    return () => {
      window.removeEventListener('app-network-error', handleNetworkError);
      window.removeEventListener('app-server-error', handleServerError);
    };
  }, []);

  const handleRetry = () => {
    setErrorType(null);
    window.location.reload();
  };

  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        {errorType ? (
          <ErrorPage type={errorType} onRetry={handleRetry} />
        ) : (
          <StudentSectorProvider>
            <FacultySectorProvider>
              <AppRoutes />
              <StudentSectorNav />
              <FacultySectorNav />
            </FacultySectorProvider>
          </StudentSectorProvider>
        )}
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;