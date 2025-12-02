import type { Preview } from "@storybook/react";
import React, { useEffect } from "react";
import "../src/styles/globals.css";

const preview: Preview = {
  parameters: {
    actions: { argTypesRegex: "^on[A-Z].*" },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/,
      },
    },
    backgrounds: {
      options: {
        dark: {
          name: "dark",
          value: "#0a0c0e",
        },
        light: {
          name: "light",
          value: "#ffffff",
        },
      },
    },
    a11y: {
      config: {
        rules: [
          {
            id: "aria-valid-attr-value",
            selector: '[aria-controls][aria-haspopup="dialog"]',
            enabled: false,
          },
        ],
      },
    },
  },

  globalTypes: {
    theme: {
      description: "Global theme for components",
      defaultValue: "dark",
      toolbar: {
        title: "Theme",
        icon: "circlehollow",
        items: ["light", "dark"],
        dynamicTitle: true,
      },
    },
  },

  decorators: [
    (Story, context) => {
      const theme = context.globals.theme || "dark";

      useEffect(() => {
        const root = document.documentElement;
        root.classList.remove("light", "dark");
        root.classList.add(theme);
      }, [theme]);

      return <Story />;
    },
  ],

  initialGlobals: {
    backgrounds: {
      value: "dark",
    },
  },
};

export default preview;
