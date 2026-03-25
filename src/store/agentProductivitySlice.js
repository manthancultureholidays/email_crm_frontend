import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../services/authService';

export const fetchProductivitySummary    = createAsyncThunk('agentProductivity/summary',    () => api.get('/agent-productivity/summary').then(r => r.data.data));
export const fetchProductivityLeaderboard = createAsyncThunk('agentProductivity/leaderboard', () => api.get('/agent-productivity/leaderboard').then(r => r.data.data));
export const fetchAgentDetail            = createAsyncThunk('agentProductivity/agentDetail', (email) => api.get(`/agent-productivity/agent/${encodeURIComponent(email)}`).then(r => r.data.data));

const slice = createSlice({
  name: 'agentProductivity',
  initialState: {
    summary: null,
    leaderboard: [],
    agentDetail: null,
    loading: false,
    detailLoading: false,
    error: null,
  },
  reducers: {
    clearAgentDetail: (state) => { state.agentDetail = null; },
  },
  extraReducers: (builder) => {
    const pending  = (state) => { state.loading = true;  state.error = null; };
    const rejected = (state, a) => { state.loading = false; state.error = a.error.message; };

    builder
      .addCase(fetchProductivitySummary.pending,    pending)
      .addCase(fetchProductivitySummary.rejected,   rejected)
      .addCase(fetchProductivitySummary.fulfilled,  (state, a) => { state.loading = false; state.summary = a.payload; })

      .addCase(fetchProductivityLeaderboard.pending,   pending)
      .addCase(fetchProductivityLeaderboard.rejected,  rejected)
      .addCase(fetchProductivityLeaderboard.fulfilled, (state, a) => { state.loading = false; state.leaderboard = a.payload; })

      .addCase(fetchAgentDetail.pending,   (state) => { state.detailLoading = true; })
      .addCase(fetchAgentDetail.rejected,  (state) => { state.detailLoading = false; })
      .addCase(fetchAgentDetail.fulfilled, (state, a) => { state.detailLoading = false; state.agentDetail = a.payload; });
  },
});

export const { clearAgentDetail } = slice.actions;
export default slice.reducer;
