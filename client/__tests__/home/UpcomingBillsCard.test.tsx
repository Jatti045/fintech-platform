/**
 * UpcomingBillsCard component tests.
 *
 * Verifies the Home card's contract: hidden when there is nothing to show,
 * hedged estimate wording for the bills it does show, confidence surfacing,
 * expandable detail with evidence + dismiss, and that dismissals reach the
 * callback.
 */

/// <reference types="jest" />

import React from "react";
import renderer from "react-test-renderer";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import UpcomingBillsCard from "@/components/home/UpcomingBillsCard";
import themeReducer from "@/store/slices/themeSlice";
import { Text, TouchableOpacity } from "react-native";
import type { IRecurringPayment } from "@/types/recurring/types";

const textMock = Text as unknown as jest.Mock;
const touchableOpacityMock = TouchableOpacity as unknown as jest.Mock;

const store = configureStore({ reducer: { theme: themeReducer } });

const inDays = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString();

const makeBill = (
  overrides: Partial<IRecurringPayment> = {},
): IRecurringPayment => ({
  seriesKey: "NETFLIX",
  name: "Netflix",
  expectedAmount: 15.49,
  currency: "USD",
  cadence: "MONTHLY",
  intervalDays: 30,
  nextExpectedDate: inDays(2),
  lastOccurredDate: inDays(-28),
  occurrences: 8,
  confidence: "HIGH",
  usualDayOfMonth: 27,
  amountChange: null,
  matchedTransactions: [
    { id: "t-1", date: inDays(-28), amount: 15.49 },
    { id: "t-2", date: inDays(-58), amount: 15.49 },
  ],
  ...overrides,
});

function renderCard(bills: IRecurringPayment[], onDismiss = jest.fn()) {
  renderer.act(() => {
    renderer.create(
      <Provider store={store}>
        <UpcomingBillsCard
          bills={bills}
          currencyCode="USD"
          onDismiss={onDismiss}
        />
      </Provider>,
    );
  });
}

function renderedText(matches: string) {
  return textMock.mock.calls.some((call) => {
    const children = call[0]?.children;
    const text = Array.isArray(children)
      ? children.join("")
      : String(children ?? "");
    return text.includes(matches);
  });
}

beforeEach(() => {
  textMock.mockClear();
  touchableOpacityMock.mockClear();
});

describe("UpcomingBillsCard", () => {
  it("explains when no upcoming bills are detected", () => {
    renderCard([]);

    expect(renderedText("No upcoming bills detected")).toBe(true);
  });

  it("shows predicted bills with estimate wording", () => {
    renderCard([makeBill()]);

    expect(renderedText("Upcoming Bills")).toBe(true);
    expect(renderedText("Netflix")).toBe(true);
    expect(renderedText("~$15.49")).toBe(true);
    // Prediction evidence remains available in the expanded row.
    const row = touchableOpacityMock.mock.calls.find((call) =>
      String(call[0]?.accessibilityLabel).startsWith("Bill Netflix,"),
    )![0];
    renderer.act(() => row.onPress());
    expect(renderedText("Usually around the 27th")).toBe(true);
  });

  it("marks medium-confidence bills as lower confidence", () => {
    renderCard([makeBill({ confidence: "MEDIUM" })]);

    expect(renderedText("Lower confidence")).toBe(true);
  });

  it("does not mark high-confidence bills as lower confidence", () => {
    renderCard([makeBill()]);

    expect(renderedText("Lower confidence")).toBe(false);
  });

  it("surfaces an amount change instead of silently absorbing it", () => {
    renderCard([
      makeBill({
        expectedAmount: 17.99,
        amountChange: { previousAmount: 15.49, currentAmount: 17.99 },
      }),
    ]);

    expect(renderedText("~$17.99")).toBe(true);
    expect(renderedText("was $15.49")).toBe(true);
  });
});

it("offers immediate Undo and an accessible list of saved hidden bills", () => {
  const restore = jest.fn();
  let tree!: renderer.ReactTestRenderer;
  renderer.act(() => {
    tree = renderer.create(
      <Provider store={store}>
        <UpcomingBillsCard
          bills={[]}
          currencyCode="USD"
          onDismiss={jest.fn()}
          hiddenBillActions={{
            hiddenBills: [
              { key: "NETFLIX", name: "Netflix" },
              { key: "INTERNET", name: "INTERNET" },
            ],
            latestChange: { key: "NETFLIX", name: "Netflix", dismissed: true, status: "saved" },
            onRestore: restore,
          }}
        />
      </Provider>,
    );
  });

  expect(renderedText("No visible upcoming bills")).toBe(true);
  expect(textMock.mock.calls.map(([props]) => props)).toContainEqual(
    expect.objectContaining({
      accessibilityLiveRegion: "polite",
      accessibilityRole: "alert",
      children: "Netflix hidden.",
    }),
  );
  const control = (label: string) =>
    touchableOpacityMock.mock.calls.findLast(([props]) => props.accessibilityLabel === label)?.[0];

  renderer.act(() => control("Undo hiding Netflix").onPress());
  expect(restore).toHaveBeenLastCalledWith("NETFLIX");
  expect(control("Hidden bills, 2").accessibilityState).toEqual({ expanded: false });
  expect(control("Restore INTERNET")).toBeUndefined();

  renderer.act(() => control("Hidden bills, 2").onPress());
  expect(control("Hidden bills, 2").accessibilityState).toEqual({ expanded: true });
  renderer.act(() => control("Restore INTERNET").onPress());
  expect(restore).toHaveBeenLastCalledWith("INTERNET");
  renderer.act(() => tree.unmount());
});


it("announces when a restore applies locally and could not be saved", () => {
  let tree!: renderer.ReactTestRenderer;
  renderer.act(() => {
    tree = renderer.create(
      <Provider store={store}>
        <UpcomingBillsCard
          bills={[makeBill()]}
          currencyCode="USD"
          onDismiss={jest.fn()}
          hiddenBillActions={{
            hiddenBills: [],
            latestChange: { key: "NETFLIX", name: "Netflix", dismissed: false, status: "temporary" },
            onRestore: jest.fn(),
          }}
        />
      </Provider>,
    );
  });
  expect(textMock.mock.calls.map(([props]) => props)).toContainEqual(
    expect.objectContaining({
      accessibilityLiveRegion: "polite",
      accessibilityRole: "alert",
      children: "Netflix restored. This change applies for now and could not be saved.",
    }),
  );
  renderer.act(() => tree.unmount());
});
