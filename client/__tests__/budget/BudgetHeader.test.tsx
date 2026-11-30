/**
 * BudgetHeader component tests.
 *
 * Pure presentation of the reporting month and budget actions.
 */

/// <reference types="jest" />

import { registerRendererCleanup } from "@/testUtils/rendererCleanup";
import React from "react";
import renderer from "react-test-renderer";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import BudgetHeader from "@/components/budget/BudgetHeader";
import themeReducer from "@/store/slices/themeSlice";
import { Text, TextInput, TouchableOpacity } from "react-native";

registerRendererCleanup();

const textMock = Text as unknown as jest.Mock;

const store = configureStore({ reducer: { theme: themeReducer } });

type Props = React.ComponentProps<typeof BudgetHeader>;

function renderHeader(overrides: Partial<Props> = {}) {
  const props: Props = {
    month: 1,
    year: 2026,
    ...overrides,
  };

  let tree!: renderer.ReactTestRenderer;
  renderer.act(() => {
    tree = renderer.create(
      <Provider store={store}>
        <BudgetHeader {...props} />
      </Provider>,
    );
  });

  return { props, tree };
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
});

describe("BudgetHeader", () => {
  it("renders the title and reporting month", () => {
    const { tree } = renderHeader({ month: 2 });
    expect(
      tree.root
        .findAllByType(TouchableOpacity)
        .find(
          (node) =>
            node.props.accessibilityLabel === "Select month, March 2026",
        )?.props.accessibilityState.expanded,
    ).toBe(false);

    expect(renderedText("Budgets")).toBe(true);
    expect(renderedText("Mar")).toBe(true);
  });

  it("keeps search out of the header and retains both explicit actions", () => {
    const setup = jest.fn();
    const { tree } = renderHeader({
      onSetup: setup,
      createAction: <Text>New Budget</Text>,
    });
    expect(tree.root.findAllByType(TextInput)).toHaveLength(0);
    expect(renderedText("New Budget")).toBe(true);
    renderer.act(() => {
      tree.root
        .findAllByType(TouchableOpacity)
        .find((node) => node.props.accessibilityLabel === "Smart Month Setup")
        ?.props.onPress();
    });
    expect(setup).toHaveBeenCalledTimes(1);
  });
});
