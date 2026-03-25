import { configureStore } from '@reduxjs/toolkit';
import authReducer from './authSlice';
import dashboardReducer from './dashboardSlice';
import usersReducer from './usersSlice';
import campaignsReducer from './campaignsSlice';
import templatesReducer from './templatesSlice';
import agentProductivityReducer from './agentProductivitySlice';

const store = configureStore({
  reducer: {
    auth: authReducer,
    dashboard: dashboardReducer,
    users: usersReducer,
    campaigns: campaignsReducer,
    templates: templatesReducer,
    agentProductivity: agentProductivityReducer,
  },
});

export default store;
