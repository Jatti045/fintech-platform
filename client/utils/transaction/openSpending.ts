import { router } from "expo-router";
import { store } from "@/store/store";
import { showSpending } from "@/store/slices/calendarSlice";

export function openSpending(month: number, year: number, label: string, budgetId?: string) {
  store.dispatch(showSpending({ month, year, spending: { label, budgetId } }));
  router.navigate("/(tabs)/transaction");
}
