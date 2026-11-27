import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="container section">
      <span className="eyebrow">404</span>
      <h1 style={{ maxWidth: '18ch' }}>This page never made it to the studio.</h1>
      <p className="lede">
        The link may be old, or the track may have been withdrawn. Everything that is still live is one
        of these:
      </p>
      <div className="row mt-6">
        <Link to="/" className="btn btn-primary">
          Back to the adda
        </Link>
        <Link to="/discover" className="btn btn-secondary">
          Discover songs
        </Link>
      </div>
    </div>
  );
}
