import React, { useState } from "react";
import { Feather } from "@expo/vector-icons";
import { Text, TouchableOpacity, View } from "react-native";
import { useTheme } from "@/hooks/useRedux";
import { BRAND, TYPE } from "@/constants/ThemePalettes";
import { formatCurrency } from "@/utils/helper";
import type { IRecurringPayment } from "@/types/recurring/types";
import ActivityIcon from "./ActivityIcon";
import DashboardSection from "./DashboardSection";
import DashboardState from "./DashboardState";
import HiddenBillActions, { type HiddenBillActionsProps } from "./HiddenBillActions";

export interface UpcomingBillsCardProps {
  bills: IRecurringPayment[];
  currencyCode: string;
  onDismiss: (seriesKey: string) => void;
  onSeeAll?: () => void;
  compact?: boolean;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  hiddenBillActions?: HiddenBillActionsProps;
}
function ordinal(n: number) {
  const r = n % 100;
  return `${n}${r >= 11 && r <= 13 ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th"}`;
}
function shortDate(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "Date unavailable"
    : d.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      });
}
export default function UpcomingBillsCard({
  bills,
  currencyCode,
  onDismiss,
  onSeeAll,
  compact = false,
  loading,
  error,
  onRetry,
  hiddenBillActions,
}: UpcomingBillsCardProps) {
  const { THEME } = useTheme();
  const [showAll, setShowAll] = useState(false);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const visibleBills = showAll ? bills : bills.slice(0, 2);
  const next = bills[0];

  if (compact && !showAll && next && !error && !hiddenBillActions) {
    const date = shortDate(next.nextExpectedDate);
    const estimate = formatCurrency(
      next.expectedAmount,
      next.currency || currencyCode,
    );
    return (
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: BRAND.spacing.xs,
          marginBottom: BRAND.spacing.md,
          padding: BRAND.spacing.sm,
          borderRadius: BRAND.radius.input,
          backgroundColor: THEME.surface,
        }}
      >
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Next estimated bill, ${next.name}, ${date}, ${estimate}`}
          onPress={() => {
            setExpandedKey(next.seriesKey);
            setShowAll(true);
          }}
          style={{
            flex: 1,
            minHeight: BRAND.touchTarget,
            justifyContent: "center",
            gap: BRAND.spacing.xs,
          }}
        >
          <Text style={[TYPE.caption, { color: THEME.textSecondary }]}>
            Next estimated bill
          </Text>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "baseline",
              justifyContent: "space-between",
              gap: BRAND.spacing.xs,
            }}
          >
            <Text
              style={[TYPE.label, { color: THEME.textPrimary, flexShrink: 1 }]}
            >
              {next.name} · {date}
            </Text>
            <Text style={[TYPE.amount, { color: THEME.textPrimary }]}>
              ~{estimate}
            </Text>
          </View>
        </TouchableOpacity>
        {bills.length > 1 && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="See all upcoming bills"
            onPress={onSeeAll ?? (() => setShowAll(true))}
            style={{
              width: BRAND.touchTarget,
              minHeight: BRAND.touchTarget,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Feather name="chevron-right" size={18} color={THEME.primary} />
          </TouchableOpacity>
        )}
      </View>
    );
  }

  return (
    <DashboardSection
      title="Upcoming Bills"
      action="See all upcoming bills"
      onPress={
        onSeeAll ||
        (bills.length > 2 && !showAll ? () => setShowAll(true) : undefined)
      }
    >
      <View>
        {error && (
          <DashboardState
            error
            message="Upcoming bills could not be refreshed."
            onRetry={onRetry}
          />
        )}
        {!bills.length && !error && (
          <DashboardState
            loading={loading}
            message={
              loading
                ? "Loading upcoming bills…"
                : hiddenBillActions?.hiddenBills.length
                ? "No visible upcoming bills."
                : "No upcoming bills detected. Estimates appear when there is enough recurring activity."
            }
          />
        )}
        {visibleBills.map((bill, i) => {
          const expanded = expandedKey === bill.seriesKey;
          const currency = bill.currency || currencyCode;
          const estimate = `~${formatCurrency(bill.expectedAmount, currency)}`;
          const hint =
            bill.cadence === "MONTHLY" &&
            typeof bill.usualDayOfMonth === "number"
              ? `Usually around the ${ordinal(bill.usualDayOfMonth)}`
              : `Around ${shortDate(bill.nextExpectedDate)}`;
          return (
            <View
              key={bill.seriesKey}
              style={{
                paddingVertical: 8,
              }}
            >
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                accessibilityLabel={`Bill ${bill.name}, ${estimate}`}
                onPress={() => setExpandedKey(expanded ? null : bill.seriesKey)}
                style={{ minHeight: BRAND.touchTarget }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: BRAND.spacing.sm,
                  }}
                >
                  <ActivityIcon category={bill.name} />
                  <View style={{ flex: 1 }}>
                    <Text
                      numberOfLines={2}
                      style={{
                        color: THEME.textPrimary,
                        fontSize: 15,
                        fontWeight: "600",
                      }}
                    >
                      {bill.name}
                    </Text>
                    <Text
                      style={{
                        color: THEME.textSecondary,
                        fontSize: 12,
                        marginTop: 2,
                      }}
                    >
                      {shortDate(bill.nextExpectedDate)}
                    </Text>
                  </View>
                  <Text
                    style={{
                      color: THEME.textPrimary,
                      fontSize: 15,
                      fontWeight: "700",
                      fontVariant: ["tabular-nums"],
                      flexShrink: 1,
                    }}
                  >
                    {estimate}
                  </Text>
                </View>
                {bill.confidence === "MEDIUM" && (
                  <Text
                    style={{ color: THEME.warning, fontSize: 11, marginTop: 4 }}
                  >
                    Lower confidence
                  </Text>
                )}
                {bill.amountChange && (
                  <Text
                    style={{
                      color: THEME.warning,
                      fontSize: 12,
                      lineHeight: 19,
                    }}
                  >
                    Amount changed · was{" "}
                    {formatCurrency(bill.amountChange.previousAmount, currency)}
                  </Text>
                )}
              </TouchableOpacity>
              {expanded && (
                <View
                  style={{
                    backgroundColor: THEME.subtleSurface,
                    borderRadius: BRAND.radius.input,
                    padding: BRAND.spacing.md,
                    marginTop: BRAND.spacing.sm,
                  }}
                >
                  <Text
                    style={{
                      color: THEME.textSecondary,
                      fontSize: 12,
                      lineHeight: 19,
                    }}
                  >
                    {hint} · {bill.cadence.toLowerCase()}
                  </Text>
                  <Text
                    style={{
                      color: THEME.textSecondary,
                      fontSize: 13,
                      lineHeight: 21,
                    }}
                  >
                    Based on {bill.occurrences} occurrences. Last seen{" "}
                    {shortDate(bill.lastOccurredDate)}. Dates and amounts are
                    estimates.
                  </Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Close bill details"
                    onPress={() => setExpandedKey(null)}
                    style={{
                      minHeight: BRAND.touchTarget,
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ color: THEME.primary, fontWeight: "600" }}>
                      Close details
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`Dismiss ${bill.name}`}
                    onPress={() => {
                      setExpandedKey(null);
                      onDismiss(bill.seriesKey);
                    }}
                    style={{
                      minHeight: BRAND.touchTarget,
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ color: THEME.textSecondary, fontSize: 13 }}>
                      Not a recurring bill
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
              {i < visibleBills.length - 1 && (
                <View
                  style={{
                    height: 1,
                    backgroundColor: THEME.border,
                    opacity: 0.5,
                    marginLeft: 48,
                    marginTop: 8,
                  }}
                />
              )}
            </View>
          );
        })}
        {hiddenBillActions && <HiddenBillActions {...hiddenBillActions} />}
        {bills.length > 0 && (
          <Text
            style={{
              color: THEME.textSecondary,
              fontSize: 11,
              lineHeight: 16,
              marginTop: 6,
              marginBottom: 4,
            }}
          >
            Dates and amounts are estimates based on recurring activity.
          </Text>
        )}
        {showAll && !onSeeAll && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Show fewer upcoming bills"
            onPress={() => {
              setExpandedKey(null);
              setShowAll(false);
            }}
            style={{ minHeight: 48, justifyContent: "center" }}
          >
            <Text style={{ color: THEME.primary, fontSize: 12 }}>
              Show fewer bills
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </DashboardSection>
  );
}
