# Backend TypeScript migration (note)

The backend is currently CommonJS JavaScript (`"type": "commonjs"`).
Migrating to TypeScript adds ~3-5 days of one-time work and pays for
itself within phase 1-2.

## Do it now if

- You're planning to ship phases 1-3 in the next 6 weeks (TS will catch
  schema/route shape bugs before runtime)
- You have a TS-comfortable engineer

## Defer if

- You're a solo dev still learning TS
- You haven't shipped phase 1 yet

## Recommended approach

1. Add `typescript`, `tsx`, `@types/express`, `@types/node`,
   `@types/jsonwebtoken`, `@types/multer`, `@types/bcryptjs` to backend
   devDependencies
2. `tsconfig.json` with `"module": "CommonJS"`, `"target": "ES2022"`,
   `"strict": true`, `"allowJs": true` (so you can migrate incrementally)
3. Rename one file at a time: `controllers/authController.js` →
   `.ts`, fix the type errors, repeat
4. Mongoose models go last — they need careful interface design
   (separate `IUser` interface from the schema)
5. When done: flip `"allowJs": false`, run `tsc --noEmit` in CI

## Don't pair this with a phase

It's risky to mix structural refactors with feature work. Do TS migration
on its own branch, merge it standalone.
