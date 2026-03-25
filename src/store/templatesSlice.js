import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../services/authService';

export const fetchTemplates = createAsyncThunk('templates/fetchTemplates', async () => {
  const response = await api.get('/templates');
  return response.data.data;
});

export const createTemplate = createAsyncThunk('templates/createTemplate', async (templateData) => {
  const response = await api.post('/templates', templateData);
  return response.data.data;
});

export const updateTemplate = createAsyncThunk('templates/updateTemplate', async ({ id, data }) => {
  const response = await api.put(`/templates/${id}`, data);
  return response.data.data;
});

export const deleteTemplate = createAsyncThunk('templates/deleteTemplate', async (id) => {
  await api.delete(`/templates/${id}`);
  return id;
});

const templatesSlice = createSlice({
  name: 'templates',
  initialState: { list: [], loading: false, error: null },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchTemplates.pending,   (state) => { state.loading = true; state.error = null; })
      .addCase(fetchTemplates.fulfilled, (state, action) => { state.loading = false; state.list = action.payload; })
      .addCase(fetchTemplates.rejected,  (state, action) => { state.loading = false; state.error = action.error.message; })
      .addCase(createTemplate.fulfilled, (state, action) => { state.list.unshift(action.payload); })
      .addCase(updateTemplate.fulfilled, (state, action) => {
        const i = state.list.findIndex(t => t.id === action.payload.id);
        if (i !== -1) state.list[i] = action.payload;
      })
      .addCase(deleteTemplate.fulfilled, (state, action) => {
        state.list = state.list.filter(t => t.id !== action.payload);
      });
  },
});

export default templatesSlice.reducer;
