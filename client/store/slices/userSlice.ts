import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import { userAPI } from "@/api/user";
import { api } from "@/store/api/apiSlice";
import { clearRatesCache } from "@/utils/currencyConverter";
import { sessionGeneration } from "@/utils/session";
import { extractErrorMessage } from "@/utils/extractErrorMessage";
import type {
  AccountSetupInput,
  ILoginData,
  ISignupData,
  IUser,
  UserState,
} from "@/types/user/types";
import { logger } from "@/utils/logger";

export type { UserState };

// Initial state
const initialState: UserState = {
  user: null,
  token: null,
  isLoading: false,
  isAuthenticated: false,
  error: null,
  loginError: null,
  signupError: null,
};

// Async thunks for API calls
export const loginUser = createAsyncThunk(
  "user/login",
  async (credentials: ILoginData, { rejectWithValue }) => {
    try {
      const response = await userAPI.login(credentials);
      return response.data; // { user, token }
    } catch (error: unknown) {
      return rejectWithValue(extractErrorMessage(error, "Login failed"));
    }
  },
);

export const signupUser = createAsyncThunk(
  "user/signup",
  async (userData: ISignupData, { rejectWithValue }) => {
    try {
      const response = await userAPI.signup(userData);
      return response.data;
    } catch (error: unknown) {
      return rejectWithValue(extractErrorMessage(error, "Signup failed"));
    }
  },
);

export const logoutUser = createAsyncThunk(
  "user/logout",
  async (_, { rejectWithValue }) => {
    try {
      return await userAPI.logout();
    } catch (error: unknown) {
      return rejectWithValue(extractErrorMessage(error, "Logout failed"));
    }
  },
);

export const deleteUserAccount = createAsyncThunk(
  "user/deleteAccount",
  async (userId: string, { rejectWithValue }) => {
    try {
      return await userAPI.deleteAccount(userId);
    } catch (error: unknown) {
      return rejectWithValue(
        extractErrorMessage(error, "Account deletion failed"),
      );
    }
  },
);

export const loadUserFromStorage = createAsyncThunk(
  "user/loadFromStorage",
  async (_, { rejectWithValue }) => {
    try {
      const token = await userAPI.getStoredToken();
      const userData = await userAPI.getStoredUser();

      if (!token || !userData) {
        return rejectWithValue("No stored auth data");
      }

      return {
        token,
        user: userData,
      };
    } catch (error: unknown) {
      return rejectWithValue(
        extractErrorMessage(error, "Failed to load user data"),
      );
    }
  },
);

export const refreshAccountProfile = createAsyncThunk(
  "user/refreshAccountProfile",
  async () => userAPI.refreshAccountProfile(),
);

export const completeAccountSetup = createAsyncThunk(
  "user/completeAccountSetup",
  async (payload: AccountSetupInput, { dispatch, rejectWithValue }) => {
    const generation = sessionGeneration();
    try {
      const user = await userAPI.completeAccountSetup(payload, generation);
      if (generation !== sessionGeneration()) {
        return rejectWithValue("Your session changed. Please sign in again.");
      }

      clearRatesCache();
      dispatch(api.util.resetApiState());
      return user;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, "Could not save setup. Please try again."));
    }
  },
);

export const uploadProfilePicture = createAsyncThunk(
  "user/uploadProfilePicture",
  async (
    { userId, imageFile }: { userId: string; imageFile: any },
    { rejectWithValue },
  ) => {
    try {
      const response = await userAPI.uploadProfilePictureById(
        userId,
        imageFile,
      );

      return response.data;
    } catch (error: unknown) {
      return rejectWithValue(
        extractErrorMessage(error, "Failed to upload profile picture"),
      );
    }
  },
);

export const deleteProfilePicture = createAsyncThunk(
  "user/deleteProfilePicture",
  async (userId: string, { rejectWithValue }) => {
    try {
      const response = await userAPI.deleteProfilePictureById(userId);
      return response.data;
    } catch (error: unknown) {
      return rejectWithValue(
        extractErrorMessage(error, "Failed to delete profile picture"),
      );
    }
  },
);

export const changePassword = createAsyncThunk(
  "user/changePassword",
  async (
    payload: {
      currentPassword: string;
      newPassword: string;
      confirmPassword: string;
    },
    { rejectWithValue },
  ) => {
    try {
      return await userAPI.changePassword(payload);
    } catch (error: unknown) {
      return rejectWithValue(
        extractErrorMessage(error, "Change password failed"),
      );
    }
  },
);

export const updateUserCurrency = createAsyncThunk(
  "user/updateCurrency",
  async (currency: string, { rejectWithValue }) => {
    try {
      const response = await userAPI.updateCurrency(currency);
      return response.data;
    } catch (error: unknown) {
      return rejectWithValue(
        extractErrorMessage(error, "Failed to update currency"),
      );
    }
  },
);

export const updateUserMonthlyIncome = createAsyncThunk(
  "user/updateMonthlyIncome",
  async ({ monthlyIncome, month, year }: { monthlyIncome: number; month: number; year: number }, { rejectWithValue }) => {
    try {
      const response = await userAPI.updateMonthlyIncome({ monthlyIncome, month, year });
      return response.data;
    } catch (error: unknown) {
      return rejectWithValue(
        extractErrorMessage(error, "Failed to update monthly income"),
      );
    }
  },
);

export const forgotPassword = createAsyncThunk(
  "user/forgotPassword",
  async (payload: { email: string }, { rejectWithValue }) => {
    try {
      return await userAPI.forgotPassword(payload);
    } catch (error: unknown) {
      return rejectWithValue(
        extractErrorMessage(error, "Forgot password failed"),
      );
    }
  },
);

export const resetPassword = createAsyncThunk(
  "user/resetPassword",
  async (
    payload: {
      email: string;
      otp: string;
      newPassword?: string;
      confirmPassword?: string;
      verifyOnly?: boolean;
    },
    { rejectWithValue },
  ) => {
    try {
      return await userAPI.resetPassword(payload);
    } catch (error: unknown) {
      return rejectWithValue(
        extractErrorMessage(error, "Reset password failed"),
      );
    }
  },
);

export const googleAuth  = createAsyncThunk(
    "user/googleAuth.ts",
    async (idToken: string, {rejectWithValue}) => {
      try {
        const response =  await userAPI.googleAuth(idToken);
        return response;
      } catch(error: unknown) {
        return rejectWithValue(
            extractErrorMessage(error, "Failed to load google auth"),
        )
      }
    }
)

// Create the slice
const userSlice = createSlice({
  name: "user",
  initialState,
  reducers: {
    // Synchronous actions
    clearError: (state) => {
      state.error = null;
      state.loginError = null;
      state.signupError = null;
    },
    clearLoginError: (state) => {
      state.loginError = null;
    },
    clearSignupError: (state) => {
      state.signupError = null;
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.isLoading = action.payload;
    },
    resetUserState: (state) => {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
      state.error = null;
      state.loginError = null;
      state.signupError = null;
      state.isLoading = false;
    },
  },
  extraReducers: (builder) => {
    // Login cases
    builder
      .addCase(loginUser.pending, (state) => {
        state.isLoading = true;
        state.loginError = null;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.isLoading = false;
        state.isAuthenticated = true;
        state.user = action.payload.user;
        state.token = action.payload.token;
        state.loginError = null;
        state.error = null;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.isLoading = false;
        state.isAuthenticated = false;
        state.user = null;
        state.token = null;
        state.loginError = action.payload as string;
        state.error = action.payload as string;
      })

        .addCase(googleAuth.pending, (state) => {
          state.isLoading = true;
          state.loginError = null;
          state.error = null;
        })
        .addCase(googleAuth.fulfilled, (state, action) => {
          state.isLoading = false;
          state.isAuthenticated = true;
          state.user = action?.payload?.data?.user;
          state.token = action?.payload?.data?.token;
          state.loginError = null;
          state.error = null;
        })
        .addCase(googleAuth.rejected, (state, action) => {
          state.isLoading = false;
          state.isAuthenticated = false;
          state.user = null;
          state.token = null;
          state.loginError = action.payload as string;
          state.error = action.payload as string;
        })

      // Signup cases
      .addCase(signupUser.pending, (state) => {
        state.isLoading = true;
        state.signupError = null;
        state.error = null;
      })
      .addCase(signupUser.fulfilled, (state) => {
        state.isLoading = false;
        state.signupError = null;
        state.error = null;
        // Don't auto-login after signup, let user login manually
      })
      .addCase(signupUser.rejected, (state, action) => {
        state.isLoading = false;
        state.signupError = action.payload as string;
        state.error = action.payload as string;
      })

      // Load from storage cases
      .addCase(loadUserFromStorage.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(loadUserFromStorage.fulfilled, (state, action) => {
        state.isLoading = false;
        state.isAuthenticated = true;
        state.user = action.payload.user;
        state.token = action.payload.token;
        state.error = null;
      })
      .addCase(loadUserFromStorage.rejected, (state, action) => {
        state.isLoading = false;
        state.isAuthenticated = false;
        state.user = null;
        state.token = null;
        state.error = action.payload as string;
      })

      .addCase(refreshAccountProfile.fulfilled, (state, action) => {
        if (state.user?.id === action.payload.id) state.user = action.payload;
      })
      .addCase(completeAccountSetup.fulfilled, (state, action) => {
        if (state.user?.id === action.payload.id) state.user = action.payload;
      })
      .addCase(deleteUserAccount.pending, (state) => {
        state.isLoading = true;
      })
      // Session cleanup owns auth reset; a delayed completion must not reset a new login.
      .addCase(deleteUserAccount.fulfilled, () => {})
      .addCase(deleteUserAccount.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })

      // Logout cases
      .addCase(logoutUser.pending, (state) => {
        state.isLoading = true;
      })
      // Session cleanup owns auth reset; a delayed completion must not reset a new login.
      .addCase(logoutUser.fulfilled, () => {})
      .addCase(logoutUser.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })

      // Upload profile picture cases
      .addCase(uploadProfilePicture.pending, (state) => {
        state.isLoading = false; // Set to false to avoid spinner during upload
        state.error = null;
      })
      .addCase(uploadProfilePicture.fulfilled, (state, action) => {
        logger.debug("userSlice", "Profile picture uploaded");
        state.isLoading = false;
        state.user = {
          ...state.user,
          profilePic: action.payload.profilePic,
        } as IUser;
        state.error = null;
      })
      .addCase(uploadProfilePicture.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });

    // Delete profile picture cases - keep this local to UI (do not toggle global isLoading)
    builder
      .addCase(deleteProfilePicture.pending, (state) => {
        // handled by local component state (e.g., `deleting` in Profile screen)
        state.error = null;
      })
      .addCase(deleteProfilePicture.fulfilled, (state) => {
        if (state.user) state.user.profilePic = null;
        state.error = null;
      })
      .addCase(deleteProfilePicture.rejected, (state, action) => {
        state.error = action.payload as string;
      });

    builder
      .addCase(changePassword.pending, (state) => {
        state.isLoading = false; // Set to false to avoid spinner during password change
        state.error = null;
      })
      .addCase(changePassword.fulfilled, (state) => {
        state.isLoading = false;
        state.error = null;
      })
      .addCase(changePassword.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });

    // updateUserCurrency cases
    builder
      .addCase(updateUserCurrency.pending, (state) => {
        state.error = null;
      })
      .addCase(updateUserCurrency.fulfilled, (state, action) => {
        if (state.user && action.payload) {
          state.user = {
            ...state.user,
            currency: (action.payload as any).currency,
          };
        }
        state.error = null;
      })
      .addCase(updateUserCurrency.rejected, (state, action) => {
        state.error = action.payload as string;
      });

    // updateUserMonthlyIncome cases
    builder
      .addCase(updateUserMonthlyIncome.pending, (state) => {
        state.error = null;
      })
      .addCase(updateUserMonthlyIncome.fulfilled, (state, action) => {
        if (state.user && action.payload) {
          const payloadAny = action.payload as any;
          const resolvedMonthlyIncome = Number(
            payloadAny?.monthlyIncome ?? payloadAny?.data?.monthlyIncome ?? 0,
          );
          const resolvedActualMonthlyIncome = Number(
            payloadAny?.actualMonthlyIncome ??
              payloadAny?.data?.actualMonthlyIncome ??
              0,
          );
          state.user = {
            ...state.user,
            monthlyIncome: resolvedMonthlyIncome,
            actualMonthlyIncome: resolvedActualMonthlyIncome,
          };
        }
        state.error = null;
      })
      .addCase(updateUserMonthlyIncome.rejected, (state, action) => {
        state.error = action.payload as string;
      });

    // forgotPassword cases
    builder
      .addCase(forgotPassword.pending, (state) => {
        state.isLoading = false; // Set to false to avoid spinner during password reset request
        state.error = null;
      })
      .addCase(forgotPassword.fulfilled, (state) => {
        state.isLoading = false;
        state.error = null;
      })
      .addCase(forgotPassword.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });

    // resetPassword cases
    builder
      .addCase(resetPassword.pending, (state) => {
        state.isLoading = false; // Set to false to avoid spinner during password reset
        state.error = null;
      })
      .addCase(resetPassword.fulfilled, (state) => {
        state.isLoading = false;
        state.error = null;
      })
      .addCase(resetPassword.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });
  },
});

// Export actions
export const {
  clearError,
  clearLoginError,
  clearSignupError,
  setLoading,
  resetUserState,
} = userSlice.actions;

// Export reducer
export default userSlice.reducer;

// Selectors for easy state access
export const selectUser = (state: { user: UserState }) => state.user.user;
export const selectIsAuthenticated = (state: { user: UserState }) =>
  state.user.isAuthenticated;
export const selectIsLoading = (state: { user: UserState }) =>
  state.user.isLoading;
export const selectError = (state: { user: UserState }) => state.user.error;
export const selectLoginError = (state: { user: UserState }) =>
  state.user.loginError;
export const selectSignupError = (state: { user: UserState }) =>
  state.user.signupError;
export const selectToken = (state: { user: UserState }) => state.user.token;
