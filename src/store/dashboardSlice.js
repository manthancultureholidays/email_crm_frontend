import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../services/authService';

export const fetchDashboardStats = createAsyncThunk(
  'dashboard/fetchStats',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/dashboard/stats');
      return {
        data: response.data.data,
        lastUpdated: response.data.lastUpdated || Date.now(),
      };
    } catch (err) {
      const message = err?.response?.data?.message || 'Mailchimp is temporarily unavailable.';
      return rejectWithValue(message);
    }
  }
);

export const fetchCampaignComparison = createAsyncThunk(
  'dashboard/fetchCampaignComparison',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/dashboard/campaigns/comparison');
      return response.data.data;
    } catch (err) {
      return rejectWithValue(err?.response?.data?.message || 'Failed to load campaigns.');
    }
  }
);

const dashboardSlice = createSlice({
  name: 'dashboard',
  initialState: {
    stats: null,
    lastUpdated: null,
    loading: false,
    error: null,
    campaigns: [],
    campaignsLoading: false,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchDashboardStats.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchDashboardStats.fulfilled, (state, action) => {
        state.loading = false;
        state.stats = action.payload.data;
        state.lastUpdated = action.payload.lastUpdated;
      })
      .addCase(fetchDashboardStats.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || action.error.message;
      })
      .addCase(fetchCampaignComparison.pending, (state) => {
        state.campaignsLoading = true;
      })
      .addCase(fetchCampaignComparison.fulfilled, (state, action) => {
        state.campaignsLoading = false;
        state.campaigns = action.payload;
      })
      .addCase(fetchCampaignComparison.rejected, (state) => {
        state.campaignsLoading = false;
      });
  },
});

export default dashboardSlice.reducer;
