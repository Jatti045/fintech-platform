import { shareLedger } from "@/utils/transaction/shareLedger";
import apiClient from "@/config/apiClient";
const mockWrite = jest.fn();
const mockDelete = jest.fn();
const mockShare = jest.fn();
jest.mock("@/config/apiClient", () => ({__esModule: true, default: {get: jest.fn()}}));
jest.mock("expo-sharing", () => ({
  isAvailableAsync: async () => true,
  shareAsync: (...args: unknown[]) => mockShare(...args),
}));
jest.mock("expo-file-system", () => ({
  Paths: {cache: "cache"},
  File: class {
    uri = "file:///cache/synthetic.csv";
    exists = true;
    write = mockWrite;
    delete = mockDelete;
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
  (apiClient.get as jest.Mock).mockResolvedValue({data: "id,date_utc,name\r\n"});
});

test("shares only the current session CSV and deletes the temporary file on failure", async () => {
  mockShare.mockRejectedValueOnce(new Error("cancelled"));
  await expect(shareLedger("2026-01-01","2026-02-01",7,() => true)).rejects.toThrow("cancelled");
  expect(apiClient.get).toHaveBeenCalledWith("/transactions/export", expect.objectContaining({
    expectedSessionGeneration:7, params:{from:"2026-01-01",through:"2026-02-01"},
  }));
  expect(mockWrite).toHaveBeenCalledTimes(1);
  expect(mockDelete).toHaveBeenCalledTimes(1);
});

test("drops a response after an account switch", async () => {
  const active = jest.fn().mockReturnValueOnce(true).mockReturnValue(false);
  await shareLedger("2026-01-01","2026-01-31",7,active);
  expect(mockWrite).not.toHaveBeenCalled();
  expect(mockShare).not.toHaveBeenCalled();
});
