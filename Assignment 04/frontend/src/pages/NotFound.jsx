import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="text-center py-5">
      <h1 className="display-5">404</h1>
      <p>This page does not exist.</p>
      <Link className="btn btn-brand" to="/">Back to dashboard</Link>
    </div>
  );
}
