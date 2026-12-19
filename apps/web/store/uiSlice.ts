import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

type UiState = {
  adminSidebarCollapsed: boolean;
  mobileNavOpen: boolean;
};

const initialState: UiState = {
  adminSidebarCollapsed: false,
  mobileNavOpen: false,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleAdminSidebar(state) {
      state.adminSidebarCollapsed = !state.adminSidebarCollapsed;
    },
    setAdminSidebarCollapsed(state, action: PayloadAction<boolean>) {
      state.adminSidebarCollapsed = action.payload;
    },
    setMobileNavOpen(state, action: PayloadAction<boolean>) {
      state.mobileNavOpen = action.payload;
    },
  },
});

export const { toggleAdminSidebar, setAdminSidebarCollapsed, setMobileNavOpen } = uiSlice.actions;
export default uiSlice.reducer;
