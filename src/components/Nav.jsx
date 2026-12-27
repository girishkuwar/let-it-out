import { Link } from 'react-router-dom';
import './Nav.css';

function Nav() {
  return (
    <nav className="nav">
      <div className="container nav-container">
        <Link to="/" className="logo">LetItOut</Link>

        <div className="nav-links">
          <Link to="/write" className="btn-link">Write</Link>
          {/* <Link to="/random" className="btn-link">Random</Link> */}
        </div>
      </div>
    </nav>
  );
}

export default Nav;
