import { revokeBuddyForSessionEnd } from "@/features/buddy/credentials";
import AsyncStorage from "@react-native-async-storage/async-storage";
import apiClient, { type SessionRequestConfig } from "../config/apiClient";
import BaseAPI from "./base";
import type { IApiResponse } from "@/types/api/types";
import {
  AUTH_TOKEN_STORAGE_KEY,
} from "@/constants/storageKeys";
import {
  getAuthToken,
  setAuthToken,
} from "@/utils/secureStorage";
import { establishSession, invalidateSession, getSessionIdentity, sessionGeneration, persistSessionUser, restoreSessionUser, type SessionIdentity } from "@/utils/session";
import { readEncryptedCache, migrateLegacyFinancialCache } from "@/utils/encryptedStorage";
import { logger } from "@/utils/logger";
import {
  type AccountSetupInput,
  type ILoginData,
  type ISignupData,
  type IUser,
  type IAuthResponse,
} from "@/types/user/types";

export type { ILoginData, ISignupData, IUser, IAuthResponse };

class UserAPI extends BaseAPI {
  async hasAnyTransactions(): Promise<boolean> {
    const response = await this.makeRequest<any>("/transaction", {
      method: "GET",
      params: { page: 1, limit: 1 },
    });

    const totalCount = Number(response?.data?.pagination?.totalCount ?? 0);
    return totalCount > 0;
  }

  async login(
    credentials: ILoginData,
  ): Promise<IApiResponse<{ user: IUser; token: string }>> {
    const response = await this.makeRequest<{ user: IUser; token: string }>(
      "/auth/login",
      { method: "POST", data: credentials },
    );

    await establishSession(response.data.token, response.data.user);

    return response;
  }

  async signup(userData: ISignupData): Promise<IApiResponse<any>> {
    return this.makeRequest<any>("/auth/register", {
      method: "POST",
      data: userData,
    });
  }

  private async finishSession(identity: SessionIdentity | null) {
    const revoked = !identity?.userId
      || await revokeBuddyForSessionEnd(identity.userId, identity.generation);
    await invalidateSession(identity ?? undefined);
    return { buddyRevocationUnconfirmed: !revoked };
  }

  async logout() {
    return this.finishSession(await getSessionIdentity().catch(() => null));
  }

  async deleteAccount(userId: string): Promise<IApiResponse<IUser> & { buddyRevocationUnconfirmed?: boolean }> {
    const identity = await getSessionIdentity();
    const config: SessionRequestConfig = {
      method: "DELETE", expectedSessionGeneration: identity?.generation,
    };
    const response = await this.makeRequest<IUser>(`/users/${userId}`, config);
    if (!response.success || !identity || (identity.userId && identity.userId !== userId)) return response;
    return { ...response, ...await this.finishSession(identity) };
  }

  async uploadProfilePictureById(
    userId: string,
    imageFile: any,
  ): Promise<IApiResponse<IUser>> {
    const generation = sessionGeneration();
    const formData = new FormData();
    formData.append("profilePicture", imageFile);

    const response = await apiClient.post(
      `/users/${userId}/profile-picture`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
      },
    );

    if (response?.data?.data) {
      await persistSessionUser(response.data.data, generation);
    }

    return response.data;
  }

  async deleteProfilePictureById(userId: string): Promise<IApiResponse<IUser>> {
    const generation = sessionGeneration();
    const response = await this.makeRequest<IUser>(
      `/users/${userId}/profile-picture`,
      { method: "DELETE" },
    );

    if (response?.data) {
      try {
        await persistSessionUser(response.data, generation);
      } catch (error) {
        logger.warn(
          "UserAPI",
          "Failed to persist profile picture deletion",
        );
      }
    }

    return response;
  }

  async changePassword(payload: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<IApiResponse<any>> {
    const identity = await getSessionIdentity();
    const response = await this.makeRequest<any>("/users/me/password", {
      method: "PATCH",
      data: payload,
    });
    if (response.success) await invalidateSession(identity);
    return response;
  }

  async forgotPassword(email: { email: string }): Promise<IApiResponse<any>> {
    return this.makeRequest<any>("/auth/forgot-password", {
      method: "POST",
      data: email,
    });
  }

  async resetPassword(payload: {
    email: string;
    otp: string;
    newPassword?: string;
    confirmPassword?: string;
    verifyOnly?: boolean;
  }): Promise<IApiResponse<any>> {
    const identity = await getSessionIdentity();
    const profile = identity?.userId ? await readEncryptedCache<IUser>(identity.userId, "profile") : null;
    const response = await this.makeRequest<any>("/auth/reset-password", {
      method: "POST",
      data: payload,
    });
    if (response.success && !payload.verifyOnly && profile?.email?.toLowerCase() === payload.email.toLowerCase()) {
      await invalidateSession(identity);
    }
    return response;
  }

  async updateCurrency(currency: string): Promise<IApiResponse<IUser>> {
    const generation = sessionGeneration();
    const response = await this.makeRequest<IUser>("/users/me/currency", {
      method: "PATCH",
      data: { currency },
    });

    if (response?.data) {
      try {
        await persistSessionUser(response.data, generation);
      } catch (error) {
        logger.warn("UserAPI", "Failed to persist updated currency");
      }
    }

    return response;
  }

  async updateMonthlyIncome(
    {
      monthlyIncome,
      month,
      year,
    }: {
      monthlyIncome: number;
      month: number;
      year: number;
    },
  ): Promise<IApiResponse<IUser>> {
    const generation = sessionGeneration();
    const response = await this.makeRequest<IUser>("/users/me/monthly-income", {
      method: "PATCH",
      data: { monthlyIncome, month, year },
    });

    if (response?.data) {
      try {
        await persistSessionUser(response.data, generation);
      } catch (error) {
        logger.warn("UserAPI", "Failed to persist monthly income");
      }
    }

    return response;
  }

  async completeAccountSetup(payload: AccountSetupInput, generation: number): Promise<IUser> {
    const config: SessionRequestConfig = { expectedSessionGeneration: generation };
    const response = await apiClient.patch<IApiResponse<IUser>>("/users/me/setup", payload, config);
    const user = response.data.data;
    if (!response.data.success || user?.setupComplete !== true) {
      throw new Error("Account setup could not be confirmed.");
    }
    await persistSessionUser(user, generation);
    return user;
  }

  async refreshAccountProfile(expected?: SessionIdentity): Promise<IUser> {
    const identity = expected ?? await getSessionIdentity();
    if (!identity) throw new Error("Your session expired. Please sign in again.");

    const config: SessionRequestConfig = { expectedSessionGeneration: identity.generation };
    const { data: response } = await apiClient.get<IApiResponse<IUser>>("/auth/me", config);
    if (typeof response.data?.setupComplete !== "boolean") {
      throw new Error("Your account setup status is unavailable.");
    }
    if (!await restoreSessionUser(identity, response.data)) {
      throw new Error("Your session changed. Please sign in again.");
    }
    return response.data;
  }

  async getMonthlyIncome({
    month,
    year,
  }: {
    month: number;
    year: number;
  }): Promise<IApiResponse<IUser>> {
    return this.makeRequest<IUser>("/users/me/monthly-income", {
      method: "GET",
      params: { month, year },
    });
  }

  // Utility Methods
  async getStoredToken(): Promise<string | null> {
    try {
      const token = await getAuthToken();
      if (token) {
        await AsyncStorage.removeItem(AUTH_TOKEN_STORAGE_KEY).catch(() => {
          logger.warn("UserAPI", "Legacy token cleanup will be retried");
        });
        return token;
      }

      // Legacy fallback path: migrate old AsyncStorage token into secure storage.
      const legacyToken = await AsyncStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
      if (legacyToken) {
        await setAuthToken(legacyToken);
        await AsyncStorage.removeItem(AUTH_TOKEN_STORAGE_KEY).catch(() => {
          logger.warn("UserAPI", "Legacy token cleanup will be retried");
        });
        return legacyToken;
      }

      return null;
    } catch (error) {
      logger.warn("UserAPI", "Failed to read token from storage");
      return null;
    }
  }

  async getStoredUser(): Promise<IUser | null> {
    try {
      try { await migrateLegacyFinancialCache(); } catch { /* Retry on the next cache operation. */ }
      const identity = await getSessionIdentity();
      if (!identity) return null;
      if (identity.userId) {
        const cached = await readEncryptedCache<IUser>(identity.userId, "profile");
        if (cached?.id === identity.userId && identity.generation === sessionGeneration()) {
          if (cached.setupComplete !== false) return cached;
          // Another device may have finished since this profile was cached.
          try {
            return await this.refreshAccountProfile(identity);
          } catch {
            // An offline pending profile can still reach setup and retry when online.
            return identity.generation === sessionGeneration() ? cached : null;
          }
        }
      }
      const response = await this.makeRequest<IUser>("/auth/me", { method: "GET" });
      return await restoreSessionUser(identity, response.data) ? response.data : null;
    } catch (error) {
      logger.warn("UserAPI", "Failed to read user profile from storage");
      return null;
    }
  }

  async googleAuth(idToken: string): Promise<IApiResponse<{user: IUser, token: string}>> {
    const response =  await this.makeRequest<{user: IUser, token: string}>(
        '/auth/google',
        {
          method: "POST",
          data: {idToken},
        }
    )

    await establishSession(response.data.token, response.data.user);

    return response
  }
}

// Export singleton instance
export const userAPI = new UserAPI();
