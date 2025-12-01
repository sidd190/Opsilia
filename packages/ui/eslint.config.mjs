import { config } from "@repo/eslint-config/react-internal";

/** @type {import("eslint").Linter.Config} */
export default [
  ...config,
  {
    rules: {
      // Disable prop-types since we're using TypeScript
      "react/prop-types": "off",
    },
  },
];
