import { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Navigate, Outlet } from 'react-router-dom';
import { refreshToken } from '../store/authSlice';

const PrivateRoute = () => {
  const dispatch = useDispatch();
  const { accessToken, authReady } = useSelector((state) => state.auth);

  useEffect(() => {
    if (!authReady) dispatch(refreshToken());
  }, [dispatch, authReady]);

  if (!authReady) return null;
  return accessToken ? <Outlet /> : <Navigate to="/login" replace />;
};

export default PrivateRoute;
