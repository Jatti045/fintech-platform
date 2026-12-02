import { useCallback } from "react";
import { Linking } from "react-native";
import { useAppDispatch, useAppSelector } from "@/hooks/useRedux";
import { requestPermission } from "@/utils/notifications/permissions";
import type { useThemedAlert } from "@/utils/themedAlert";
import {
  persistNotificationPreferences,
  setPurchaseRemindersEnabled,
  setBillRemindersEnabled,
  setNotificationPermissionStatus,
  selectNotificationTimezone,
  selectPurchaseRemindersEnabled,
  selectBillRemindersEnabled,
  selectNotificationPermissionStatus,
} from "@/store/slices/notificationSlice";

export function useProfileNotifications(showAlert: ReturnType<typeof useThemedAlert>["showAlert"]) {
  const dispatch = useAppDispatch();
  const purchaseRemindersEnabled = useAppSelector(
    selectPurchaseRemindersEnabled,
  );
  const billRemindersEnabled = useAppSelector(selectBillRemindersEnabled);
  const notificationTimezone = useAppSelector(selectNotificationTimezone);
  const permissionStatus = useAppSelector(selectNotificationPermissionStatus);
  const notificationPermissionDenied = permissionStatus === "denied";

  const handleTogglePurchaseReminders = useCallback(
    async (value: boolean) => {
      if (value) {
        // Enabling: ask for OS permission first (only when we still can), then
        // persist whatever the OS actually allows. Never claim notifications
        // are enabled when permission is denied.
        let permission = permissionStatus;
        if (permission === "undetermined") {
          permission = await requestPermission();
          dispatch(setNotificationPermissionStatus(permission));
        }
        if (permission === "granted") {
          dispatch(setPurchaseRemindersEnabled(true));
          await persistNotificationPreferences({
            purchaseRemindersEnabled: true,
            billRemindersEnabled,
            timezone: notificationTimezone,
          });
          return;
        }
        // Permission is denied or still undetermined (user cancelled): keep the
        // preference off and route to system settings when that's required.
        dispatch(setPurchaseRemindersEnabled(false));
        await persistNotificationPreferences({
          purchaseRemindersEnabled: false,
          billRemindersEnabled,
          timezone: notificationTimezone,
        });
        if (permission === "denied") {
          showAlert({
            title: "Notifications are off",
            message:
              "Fundleaf doesn't have notification permission. Enable it in your device settings to receive reminders.",
            buttons: [
              { text: "Cancel", style: "cancel" },
              { text: "Open Settings", onPress: () => Linking.openSettings() },
            ],
          });
        }
        return;
      }

      // Disabling: turn the preference off; the notification lifecycle hook
      // cancels any scheduled reminders.
      dispatch(setPurchaseRemindersEnabled(false));
      await persistNotificationPreferences({
        purchaseRemindersEnabled: false,
        billRemindersEnabled,
        timezone: notificationTimezone,
      });
    },
    [
      dispatch,
      permissionStatus,
      notificationTimezone,
      billRemindersEnabled,
      showAlert,
    ],
  );

  /**
   * Toggles upcoming-bill reminders. No OS permission dance needed here:
   * bill reminders ride the same permission grant as purchase reminders,
   * and the lifecycle hook applies the change on its next sync.
   */
  const handleToggleBillReminders = useCallback(
    async (value: boolean) => {
      dispatch(setBillRemindersEnabled(value));
      await persistNotificationPreferences({
        purchaseRemindersEnabled,
        billRemindersEnabled: value,
        timezone: notificationTimezone,
      });
    },
    [dispatch, purchaseRemindersEnabled, notificationTimezone],
  );

  /** Opens the OS settings screen where notification permission lives. */
  const openNotificationSettings = useCallback(() => {
    Linking.openSettings();
  }, []);

  return {
    purchaseRemindersEnabled,
    billRemindersEnabled,
    notificationPermissionDenied,
    handleTogglePurchaseReminders,
    handleToggleBillReminders,
    openNotificationSettings,
  };
}
