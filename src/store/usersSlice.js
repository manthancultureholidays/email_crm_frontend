import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../services/authService';

export const fetchUsers = createAsyncThunk(
  'users/fetchUsers',
  async (filters = {}) => {
    const params = new URLSearchParams(filters);
    const response = await api.get(`/users?${params}`);
    return { list: response.data.data, totalcount: response.data.totalcount || 0 };
  }
);

export const fetchFilters = createAsyncThunk(
  'users/fetchFilters',
  async () => {
    const response = await api.get('/users/filters');
    return response.data.data;
  }
);

const usersSlice = createSlice({
  name: 'users',
  initialState: {
    list: [],
    totalcount: 0,
    filters: { segments: [], skinTones: [] },
    loading: false,
    error: null,
  },
  reducers: {
    clearUsers: (state) => { state.list = []; state.totalcount = 0; },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchUsers.pending, (state) => { state.loading = true; state.error = null; })
      .addCase(fetchUsers.fulfilled, (state, action) => {
        state.loading = false;
        state.list = action.payload.list;
        state.totalcount = action.payload.totalcount;
      })
      .addCase(fetchUsers.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      })
      .addCase(fetchFilters.fulfilled, (state, action) => {
        state.filters = action.payload;
      });
  },
});

export const { clearUsers } = usersSlice.actions;
export default usersSlice.reducer;
