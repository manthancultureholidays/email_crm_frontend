import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { loginAPI, refreshAPI, logoutAPI, setAccessToken } from '../services/authService';

export const loginUser = createAsyncThunk('auth/loginUser', async (credentials, { rejectWithValue }) => {
  try {
    return await loginAPI(credentials);
  } catch (error) {
    return rejectWithValue(error.response?.data?.message || 'Login failed. Please try again.');
  }
});

export const refreshToken = createAsyncThunk('auth/refreshToken', async (_, { rejectWithValue }) => {
  try {
    return await refreshAPI();
  } catch {
    return rejectWithValue(null);
  }
});

export const logoutUser = createAsyncThunk('auth/logoutUser', async () => {
  await logoutAPI();
});

const storedToken = localStorage.getItem('liveApiToken');

const initialState = {
  accessToken: storedToken || null,
  user: null,
  loading: false,
  error: null,
  authReady: !!storedToken, // if token exists, skip refresh wait
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearError(state) { state.error = null; },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUser.pending, (state) => { state.loading = true; state.error = null; })
      .addCase(loginUser.fulfilled, (state, action) => {
        const { accessToken, user } = action.payload;
        state.loading = false;
        state.accessToken = accessToken;
        state.user = user;
        state.authReady = true;
        setAccessToken(accessToken);
        localStorage.setItem('liveApiToken', accessToken);
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(refreshToken.fulfilled, (state, action) => {
        state.accessToken = action.payload.accessToken;
        state.authReady = true;
        setAccessToken(action.payload.accessToken);
      })
      .addCase(refreshToken.rejected, (state) => {
        state.accessToken = null;
        state.staff = null;
        state.authReady = true;
        setAccessToken(null);
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.accessToken = null;
        state.user = null;
        state.authReady = true;
        setAccessToken(null);
        localStorage.removeItem('liveApiToken');
      });
  },
});

export const { clearError } = authSlice.actions;
export default authSlice.reducer;
