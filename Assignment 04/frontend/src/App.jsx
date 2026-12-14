import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { GuestOnly, RequireAuth, RequireRole } from './components/RouteGuards.jsx';
import Categories from './pages/Categories.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Login from './pages/Login.jsx';
import NotFound from './pages/NotFound.jsx';
import Register from './pages/Register.jsx';
import RequestDetails from './pages/RequestDetails.jsx';
import { EditRequest, NewRequest } from './pages/RequestEditor.jsx';
import Requests from './pages/Requests.jsx';

export default function App() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>
      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="requests" element={<Requests />} />
          <Route path="requests/:id" element={<RequestDetails />} />
          <Route element={<RequireRole role="REQUESTER" />}>
            <Route path="requests/new" element={<NewRequest />} />
            <Route path="requests/:id/edit" element={<EditRequest />} />
          </Route>
          <Route element={<RequireRole role="DISPATCHER" />}>
            <Route path="categories" element={<Categories />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  );
}
