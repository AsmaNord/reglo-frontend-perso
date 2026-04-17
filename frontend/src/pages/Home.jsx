import { Link } from "react-router-dom";

function Home() {
  return (
    <>
      <h1>Landing Page</h1>

      <Link to="/login">
        <button>Login</button>
      </Link>
    </>
  )
}

export default Home;