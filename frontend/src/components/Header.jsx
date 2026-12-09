import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";

function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <header className="site-header">
      <Link to="/" className="brand">QueueLess</Link>
      <nav>
        {user ? (
          <>
            {user.role === "customer" && <Link to="/book">Book</Link>}
            {user.role === "customer" && <Link to="/my-bookings">My bookings</Link>}
            {user.role === "businessOwner" && <Link to="/my-businesses">My businesses</Link>}
            {user.role === "businessOwner" && <Link to="/queue">Queue</Link>}
            <span className="user-name">{user.name}</span>
            <button onClick={handleLogout}>Log out</button>
          </>
        ) : (
          <>
            <Link to="/login">Log in</Link>
            <Link to="/register">Register</Link>
          </>
        )}
      </nav>
    </header>
  );
}

export default Header;
