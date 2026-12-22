# SEPM demonstration

Run `node --env-file=.env.local tests/fixture.mjs` once with local Supabase running. Use the generated accounts in the ignored .local-fixture.json file. The fixture creates Flat 302 as Ved, redeems invitations for Varad, Dev and Tanvi, and keeps Outsider separate. Use separate browser profiles for Ved and Varad.

1. Sign in as Ved. Open Flat 302, check the four-member roster and copy the Home address.
2. Add an expense called Groceries for 1200, paid by Ved. Keep all four participants and Equal selected. Check the four ₹300 shares in Expenses. Ved should see ₹900 incoming.
3. As Varad, check the ₹300 debt. Under Expenses record a payment of 100 to Ved. Check the confirmation text before submitting. Varad now owes ₹200 and Ved is owed ₹800.
4. As Ved, assign Clean kitchen to Varad for today. As Varad, check it off. Review Completed for the actor and timestamp.
5. Add milk, quantity 1 L, with Ved as planned buyer. Mark it purchased as Varad. Both users should see Varad in purchase history. Refresh and verify balances remain unchanged.
6. Open the copied Home address while signed in as Outsider. Check the unavailable-space message and absence of household data.
