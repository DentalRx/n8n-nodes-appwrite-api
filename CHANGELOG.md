### Changelog

All notable changes to this project will be documented in this file. Dates are displayed in UTC.

#### [0.1.5](https://github.com/DentalRx/n8n-nodes-appwrite-api/compare/0.1.4...0.1.5)

> 23 December 2026

- Appwrite spec update: 2.7.2 → 2.8.1 [`#23`](https://github.com/DentalRx/n8n-nodes-appwrite-api/pull/23)
- Account → Create Session and Complete Password Recovery (method Code) take a Token ID, which Appwrite 2.8 uses, or a User, for older versions. Saved workflows send the same request as before.
- On Appwrite 2.8, magic URL and OAuth2 redirects carry `tokenId`: a workflow that reads `userId` from the redirect should read `tokenId` into Token ID instead.
- Add 15 OAuth2 sign-in providers, the Bird email and SMS providers, password challenges in firewall rules, and Mutable Content for push messages.
- Remove the connection pooler's CPU and memory overrides, which Appwrite 2.8 dropped.

#### [0.1.4](https://github.com/DentalRx/n8n-nodes-appwrite-api/compare/0.1.3...0.1.4)

> 22 December 2026

- Fix the single-credential error from n8n's 0.1.3 review [`#24`](https://github.com/DentalRx/n8n-nodes-appwrite-api/pull/24)

#### [0.1.3](https://github.com/DentalRx/n8n-nodes-appwrite-api/compare/0.1.2...0.1.3)

> 18 December 2026

- Appwrite spec update: 2.7.0 → 2.7.2 [`#22`](https://github.com/DentalRx/n8n-nodes-appwrite-api/pull/22)
- Appwrite spec update: 2.6.2 → 2.7.0 [`#21`](https://github.com/DentalRx/n8n-nodes-appwrite-api/pull/21)
- Appwrite spec update: 2.3.0 → 2.6.2 [`#20`](https://github.com/DentalRx/n8n-nodes-appwrite-api/pull/20)
- Update the API fixture to Appwrite 2.7.2 and follow its additions [`af4cc40`](https://github.com/DentalRx/n8n-nodes-appwrite-api/commit/af4cc4089e9874dd1e8e9344b3e0ad69980c668e)
- Add description, interval and email settings to compute and project resources, and tests for index, topic and bucket [`a56c264`](https://github.com/DentalRx/n8n-nodes-appwrite-api/commit/a56c264de96ff7f8d283579e8ded02311232109a)
- Update the API fixture to Appwrite 2.7.0 and add the Deny Realtime Guests policy [`cda47e7`](https://github.com/DentalRx/n8n-nodes-appwrite-api/commit/cda47e71d4a79410e888a055ea2836cfd15d6b4f)

#### 0.1.2

> 10 October 2026

- Fully-qualified codex node ID; repo moved to n8n-nodes-appwrite-api [`#19`](https://github.com/DentalRx/n8n-nodes-appwrite-api/pull/19)
- Keep TypeScript 5 and ESLint 9 so lint and install work again [`#16`](https://github.com/DentalRx/n8n-nodes-appwrite-api/pull/16)
- Bump the dev-dependencies group across 1 directory with 7 updates [`#15`](https://github.com/DentalRx/n8n-nodes-appwrite-api/pull/15)
- Bump actions/setup-node from 4 to 7 [`#10`](https://github.com/DentalRx/n8n-nodes-appwrite-api/pull/10)
- Submission sweep: full Appwrite 2.3 coverage, resource locators, API contract test [`#14`](https://github.com/DentalRx/n8n-nodes-appwrite-api/pull/14)
- Fix all defects from the verification-readiness review [`#7`](https://github.com/DentalRx/n8n-nodes-appwrite-api/pull/7)
- Fix config-destroying updates, query/pagination bugs, and silent enum failures [`#6`](https://github.com/DentalRx/n8n-nodes-appwrite-api/pull/6)
- Meet n8n node UI design standards and verification guidelines [`#5`](https://github.com/DentalRx/n8n-nodes-appwrite-api/pull/5)
- Fix 17 defects found by adversarial review [`#4`](https://github.com/DentalRx/n8n-nodes-appwrite-api/pull/4)
- Complete the Appwrite node: all 18 resources, green build and lint [`#3`](https://github.com/DentalRx/n8n-nodes-appwrite-api/pull/3)
- Complete the Appwrite node: remaining resources, security fix, green build [`#2`](https://github.com/DentalRx/n8n-nodes-appwrite-api/pull/2)
- Appwrite n8n community node built on the TablesDB API [`#1`](https://github.com/DentalRx/n8n-nodes-appwrite-api/pull/1)
- Check every request against Appwrite's published API; fix the drift it found [`dca1de2`](https://github.com/DentalRx/n8n-nodes-appwrite-api/commit/dca1de28cf94bb15059951bdb6662585d195a35d)
- Meet n8n verification guidelines: drop the runtime dependency [`4f7dbcb`](https://github.com/DentalRx/n8n-nodes-appwrite-api/commit/4f7dbcbd3e55065a27bc0ffb7a2eb84b8e37afd4)
- Scaffold Appwrite n8n node with TablesDB core (databases, tables, columns, indexes, rows, transactions) [`76f376f`](https://github.com/DentalRx/n8n-nodes-appwrite-api/commit/76f376fb0ceee5541885cad1d5a32d9ca8b3908d)
