# Reviewer access — finish before submitting for public review

29 October 2026: A dedicated isolated demo account now exists and regular password sign-in is implemented and verified against production in the actual app's browser test. See `docs/STORE-REVIEW-ACCESS.md`. Its private credentials are in the ignored workstation file `.tmp/store-review-access/REVIEW-LOGIN-PRIVATE.txt`; do not add them here. The 385-character English console instruction is in `store/review-access-instructions.txt`. Use the new Android139/iOS141 builds after artifact verification, not the earlier OTP-only builds. Physical device testing remains separate.

Huslyg uses its own email-based account flow. Reviewers must not need their
own MitID, Eloverblik authorization, heating contract or actual home address
to review the relevant app features.

Provide a dedicated least-privilege review account and a synthetic household.
Verify the exact production-signed Android/iOS build, then enter the sign-in
instructions privately in each store console. Account credentials do not belong
in this repository. The new production review account and its isolated synthetic
data are documented in the release note above; existing customers were not changed.

Review instructions to complete and verify:

1. Sign in through Log ind → Log ind med adgangskode using the private review credentials. No email code or link is needed.
2. Which screens use clearly labelled synthetic consumption/home data.
3. How to inspect electricity prices and distinguish estimates from published prices.
4. Profile route to data export, disconnection and account deletion.
5. Any unavailable integration and why it is not needed to assess the app.

Do not mark reviewerAccessVerified in release-status.json until these steps work
on the exact final artifacts. Do not put a real household into the review account.
