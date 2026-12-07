import { Link } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";

function Home() {
  const { user } = useAuth();

  return (
    <div>
      <h1 id="project-name">QueueLess</h1>
      <p>Online Queue Booking System</p>
      {user ? (
        <p>
          Welcome, {user.name}! You are logged in as a{" "}
          {user.role === "businessOwner" ? "business owner" : "customer"}.
        </p>
      ) : (
        <p>
          Book your place in line without waiting physically.{" "}
          <Link to="/register">Get started</Link>
        </p>
      )}
    </div>
  );
}

export default Home;
