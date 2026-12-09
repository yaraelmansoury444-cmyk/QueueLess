import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./AuthContext.jsx";
import Header from "./components/Header.jsx";
import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import QueueManagement from "./pages/QueueManagement.jsx";
import MyBookings from "./pages/MyBookings.jsx";
import MyBusinesses from "./pages/MyBusinesses.jsx";
import BookQueue from "./pages/BookQueue.jsx";

// Each use case adds its pages as routes here.
// Use <ProtectedRoute> (components/ProtectedRoute.jsx) for pages that need login.
function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Header />
        <main>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route
              path="/book"
              element={<ProtectedRoute role="customer"><BookQueue /></ProtectedRoute>}
            />
            <Route
              path="/my-businesses"
              element={<ProtectedRoute role="businessOwner"><MyBusinesses /></ProtectedRoute>}
            />
            <Route
              path="/my-bookings"
              element={<ProtectedRoute role="customer"><MyBookings /></ProtectedRoute>}
            />
            <Route
              path="/queue"
              element={<ProtectedRoute role="businessOwner"><QueueManagement /></ProtectedRoute>}
            />
          </Routes>
        </main>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
