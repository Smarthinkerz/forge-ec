// ESLint flat config (Next 15.5 deprecates `next lint`; run `npm run lint`).
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

const config = [
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts", "public/**"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      // Adapter code parses untyped third party JSON; keep `any` visible but non blocking.
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
];

export default config;
