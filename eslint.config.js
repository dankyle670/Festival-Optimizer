// Configuration ESLint (flat config).
// - regles JS recommandees + typescript-eslint (type-checked)
// - eslint-config-prettier en dernier pour desactiver les regles de mise en
//   forme qui entreraient en conflit avec Prettier.
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import prettier from "eslint-config-prettier";

export default tseslint.config(
  {
    ignores: ["node_modules/**", "dist/**", "coverage/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  // Les fichiers de config JS ne font pas partie du projet TypeScript :
  // on desactive pour eux les regles qui exigent le type-checking.
  {
    files: ["**/*.js"],
    ...tseslint.configs.disableTypeChecked,
  },
  prettier,
);
