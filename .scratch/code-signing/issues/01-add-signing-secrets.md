# 01: Add the signing secrets

**What to build:** The GitHub and local setup that the other code-signing tickets need, done by hand. It reuses the Developer ID certificate and the App Store Connect API key created for Rinse M8 (its code-signing ticket 01). Both belong to the Apple team, not to one app.

macOS builds are ad-hoc signed today. An ad-hoc signature's identity is a hash of the code, so it changes with every build. The keychain recognises the app that wrote an entry by that identity, which is why each new build asks for the keychain password for the Bandcamp entry. A Developer ID signature's identity is the bundle id plus the team ID. It stays the same across builds, so release, local and dev builds that all use one Developer ID certificate and the bundle id `com.idleberg.band-m8` share the keychain entry without a prompt. Notarizing release builds also removes Gatekeeper's "unverified developer" warning.

Steps:

1. Add the repository secrets, with the same values as Rinse M8's:

   ```sh
   gh secret set APPLE_CERTIFICATE < cert-base64.txt
   gh secret set APPLE_CERTIFICATE_PASSWORD          # the .p12 password
   gh secret set APPLE_SIGNING_IDENTITY              # "Developer ID Application: <Name> (<TEAMID>)"
   gh secret set APPLE_API_ISSUER                    # Issuer ID
   gh secret set APPLE_API_KEY                       # Key ID
   gh secret set APPLE_API_PRIVATE_KEY < AuthKey_<KEYID>.p8
   ```

   If the `.p12` was already deleted, export it again from Keychain Access (login → My Certificates) and encode it with `openssl base64 -A -in DeveloperID.p12 -out cert-base64.txt`.
2. Add `APPLE_SIGNING_IDENTITY = "Developer ID Application: <Name> (<TEAMID>)"` to the `[env]` of the gitignored `mise.local.toml`.
3. Delete the `.p12` and `cert-base64.txt` again.

**Blocked by:** Rinse M8's code-signing 01 (Set up the Developer ID certificate and notary key)

**Status:** ready-for-human

- [x] The six `APPLE_*` secrets are set on the repository
- [x] `mise.local.toml` sets `APPLE_SIGNING_IDENTITY`
- [x] The exported `.p12` and its base64 file are deleted
