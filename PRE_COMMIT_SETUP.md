# Pre-Commit Hooks Setup ✅

Automatic code quality checks are now enabled! Every commit will be validated before it's created.

---

## 🔒 What Gets Checked

When you run `git commit`, these checks run automatically:

### 1. **Lint-Staged** (File-specific)

- Formats code with Prettier
- Runs ESLint on changed files
- Only checks files you're committing

### 2. **Type Checking** (Full project)

```bash
pnpm check-types
```

- Verifies TypeScript types across all packages
- Ensures no type errors

### 3. **Tests** (Full project)

```bash
pnpm test
```

- Runs all unit and integration tests
- Ensures nothing is broken

---

## 🚀 How It Works

```bash
# Make your changes
git add .

# Try to commit
git commit -m "feat: add new feature"

# Husky runs automatically:
# 🔍 Running pre-commit checks...
# 📝 Type checking...
# 🧪 Running tests...
# ✅ All checks passed! Proceeding with commit...
```

---

## ❌ If Checks Fail

The commit will be **blocked** and you'll see which check failed:

```bash
❌ Type check failed. Fix errors before committing.
# or
❌ Tests failed. Fix tests before committing.
```

**Fix the issues and try again!**

---

## ⚡ Skip Checks (Emergency Only)

If you absolutely need to commit without checks (not recommended):

```bash
git commit -m "your message" --no-verify
```

**⚠️ Warning:** Only use this in emergencies. CI will still catch issues!

---

## 🛠️ Configuration Files

- **`.husky/pre-commit`** - Pre-commit hook script
- **`.lintstagedrc.json`** - Lint-staged configuration
- **`package.json`** - Husky setup in `prepare` script

---

## 📋 What Each Tool Does

### Husky

- Git hooks manager
- Runs scripts before commits
- Installed via `pnpm prepare`

### Lint-Staged

- Runs linters on staged files only
- Faster than checking entire codebase
- Auto-fixes formatting issues

### Pre-Commit Checks

1. **Format & Lint** - Prettier + ESLint on changed files
2. **Type Check** - TypeScript validation on all packages
3. **Tests** - All tests must pass

---

## 🎯 Benefits

✅ **Catch errors early** - Before they reach CI  
✅ **Consistent code** - Auto-formatting on every commit  
✅ **No broken commits** - Tests must pass  
✅ **Team quality** - Everyone follows same standards  
✅ **Faster CI** - Fewer failed builds

---

## 🔧 Troubleshooting

### Hook not running?

```bash
# Reinstall hooks
pnpm prepare
chmod +x .husky/pre-commit
```

### Checks too slow?

```bash
# Run only on changed files (already configured)
# Or temporarily skip:
git commit --no-verify
```

### Want to change what's checked?

Edit `.husky/pre-commit` to customize checks.

---

## ✅ You're Protected!

Every commit is now validated automatically. Write code with confidence! 🚀
