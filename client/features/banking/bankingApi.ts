import type { IApiResponse } from "@/types/api/types";
import type {
  IDisconnectItemResponse,
  ILinkTokenResponse,
  IManualSyncResponse,
  IPlaidExchangeResponse,
  IPlaidItemsResponse,
  IReauthCompleteResponse,
} from "@/types/plaid/types";

export interface BankingApi {
  fetchConnectionCapability(): Promise<{ canConnectBank: boolean }>;
  createLinkToken(): Promise<IApiResponse<ILinkTokenResponse>>;
  exchangePublicToken(token: string): Promise<IApiResponse<IPlaidExchangeResponse>>;
  fetchItems(): Promise<IApiResponse<IPlaidItemsResponse>>;
  disconnectItem(id: string): Promise<IApiResponse<IDisconnectItemResponse>>;
  createUpdateLinkToken(id: string): Promise<IApiResponse<ILinkTokenResponse>>;
  reauthComplete(id: string): Promise<IApiResponse<IReauthCompleteResponse>>;
  triggerManualSync(id: string): Promise<IApiResponse<IManualSyncResponse>>;
}
