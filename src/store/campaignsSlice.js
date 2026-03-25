import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../services/authService';

export const fetchCampaignById = createAsyncThunk(
  'campaigns/fetchCampaignById',
  async (id) => {
    const response = await api.get(`/campaigns/${id}`);
    return response.data.data;
  }
);

export const fetchCampaigns = createAsyncThunk(
  'campaigns/fetchCampaigns',
  async () => {
    const response = await api.get('/campaigns');
    return response.data.data;
  }
);

export const createCampaign = createAsyncThunk(
  'campaigns/createCampaign',
  async (campaignData) => {
    const response = await api.post('/campaigns', campaignData);
    return response.data.data;
  }
);

export const sendCampaign = createAsyncThunk(
  'campaigns/sendCampaign',
  async (campaignId) => {
    const response = await api.post(`/campaigns/${campaignId}/send`);
    return response.data;
  }
);

export const deleteCampaign = createAsyncThunk(
  'campaigns/deleteCampaign',
  async (campaignId) => {
    await api.delete(`/campaigns/${campaignId}`);
    return campaignId;
  }
);

export const updateCampaign = createAsyncThunk(
  'campaigns/updateCampaign',
  async ({ id, data }) => {
    const response = await api.put(`/campaigns/${id}`, data);
    return response.data.data;
  }
);

const campaignsSlice = createSlice({
  name: 'campaigns',
  initialState: {
    list: [],
    loading: false,
    error: null,
    sendingId: null,
    selectedCampaign: null,
    detailLoading: false,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchCampaigns.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCampaigns.fulfilled, (state, action) => {
        state.loading = false;
        state.list = action.payload;
      })
      .addCase(fetchCampaigns.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      })
      .addCase(createCampaign.fulfilled, (state, action) => {
        state.list.unshift(action.payload);
      })
      .addCase(sendCampaign.pending, (state, action) => {
        state.sendingId = action.meta.arg;
      })
      .addCase(sendCampaign.fulfilled, (state) => {
        state.sendingId = null;
      })
      .addCase(sendCampaign.rejected, (state) => {
        state.sendingId = null;
      })
      .addCase(deleteCampaign.fulfilled, (state, action) => {
        state.list = state.list.filter(c => c.id !== action.payload);
      })
      .addCase(updateCampaign.fulfilled, (state, action) => {
        const idx = state.list.findIndex(c => c.id === action.payload.id);
        if (idx !== -1) state.list[idx] = action.payload;
      })
      .addCase(fetchCampaignById.pending, (state) => {
        state.detailLoading = true;
        state.selectedCampaign = null;
      })
      .addCase(fetchCampaignById.fulfilled, (state, action) => {
        state.detailLoading = false;
        state.selectedCampaign = action.payload;
      })
      .addCase(fetchCampaignById.rejected, (state) => {
        state.detailLoading = false;
      });
  },
});

export default campaignsSlice.reducer;
