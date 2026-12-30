## Summary

<!-- Describe what this PR changes and why. -->

## Verification Checklist

- [ ] `npx tsc --noEmit` passed (0 errors)
- [ ] `npm run lint` passed (0 errors, 0 warnings)
- [ ] `npm run build` passed (static prerendering & lazy worker isolation intact)
- [ ] Tested on **desktop** viewport (including `Ctrl+V` paste and `Escape` modal close where applicable)
- [ ] Tested on **mobile** viewport (single-row header, `touch-none` drag areas, no horizontal overflow)
- [ ] Verified **Send To...** chaining and `SessionHistory` keep `blob:` URLs alive across routes
- [ ] Any new dependencies or AI models checked for license compatibility and added to `THIRD_PARTY_NOTICES.md`
- [ ] No user uploads, backend storage, or external hotlinked assets introduced
