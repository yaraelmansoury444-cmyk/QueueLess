import { Navigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";

// Wrap pages that need a logged-in user, optionally of a given role:
// <ProtectedRoute role="businessOwner"><MyBusiness /></ProtectedRoute>
function ProtectedRoute({ role, children }) {
  const { user, loading } = useAuth();
  if (loading) return <p>Loading...</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

export default ProtectedRoute;
