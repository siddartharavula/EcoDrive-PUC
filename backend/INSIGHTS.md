# EcoDrive Insights

## Run the website and API together

Use Node 24. In a fresh checkout, run these PowerShell commands from the project root.

```powershell
npm.cmd ci --prefix backend
npm.cmd ci --prefix frontend
if (-not (Test-Path backend/.env)) {
    Copy-Item backend/.env.example backend/.env
}
```

Fill in `MONGODB_URI`, a private `JWT_SECRET` and your Cloudinary credentials in `backend/.env`. Keep that file local. The Groq key is optional.

Build the frontend and start Express from the project root.

```powershell
Set-Location frontend
npm.cmd run build
Set-Location ../backend
$env:SERVE_FRONTEND="true"
npm.cmd start
```

With the example port, open http://localhost:5050 on the computer running EcoDrive. The health check in this mode is /api/health. Development mode still supports the Vite proxy.

For phones outside your network, deploy the backend together with frontend/dist, set SERVE_FRONTEND=true and put the service behind HTTPS. Open the same HTTPS address on the phone. No model or app installation is needed on the phone. Use HTTPS for login, location and notification permissions. Browser notification support varies across phones.

## Assistant

EcoDrive answers vehicle counts, current certificate status, expiry dates and profile lookups directly. It counts every vehicle registered to the signed-in account. Status counts use only the latest test per vehicle. Ask “How many vehicles do I have?”, then “Just the number”, “How many are expired?” or “Which ones?”. The chat passes the last vehicle filters with the next question. The server reapplies them to the current account's records. Reloading the page clears the conversation.

For other questions the backend matches terms and registration numbers against a short PUC guide and the owner's records. Detailed report retrieval includes up to five vehicles and three tests each. Ask about a specific registration for a larger fleet. The assistant uses the [ministry summary of Rule 115](https://www.pib.gov.in/Pressreleaseshare.aspx?PRID=1737647&lang=2&reg=48) for general guidance. Check current requirements with the issuing authority.

### Groq

Create a key in the [Groq console](https://console.groq.com/keys) and set `GROQ_API_KEY=your_key_here` in `backend/.env`. Keep this secret on the server. Restart a normally launched backend after changing the file. Ask “What do CO and HC mean?” and look for the **Groq AI** label. A direct vehicle count uses no Groq request.

EcoDrive uses `openai/gpt-oss-120b` on Groq. Choose a Free Plan account to stay within the free allowance. The quota is shared across users of your organisation. Check [Groq’s limits](https://console.groq.com/docs/rate-limits) for current values. An invalid key, network error or exhausted quota falls back to local facts. A rate limit pauses Groq calls for the provider's retry interval. There is no automatic switch to another cloud provider.

For questions that need language understanding, Groq receives the question with common identifiers masked, the public guide and an optional guide topic. Avoid typing private information into chat. The backend keeps stored user profiles, certificate records and previous chat messages out of the Groq request. Groq can select a predefined lookup. EcoDrive calculates its answer using the signed-in owner's records.

### Optional local generation

Leave GROQ_API_KEY blank to use the existing [Ollama](https://docs.ollama.com/quickstart) integration on the backend host. The default local model is `llama3.2:3b` on loopback port 11434. Set OLLAMA_MODEL to off for local facts without a model. Ollama is optional when using Groq.

## Roles and data

- Owners see their vehicles, inbox and test history. Staff see aggregate counts. Admins and owners can view their personal records.
- Testing staff can correct CO and HC on their own uploads. Admins can correct any upload. Corrections record the actor, time, before and after values and reason on the same document. The original file stays unchanged. Older uploads may lack centre information.
- Verify matches a registration and certificate number against EcoDrive. It does not query a government registry.
- Reports use the latest test date, then upload time. Alerts use Indian calendar days. Results remain in the inbox for 30 days. Renewal stages start at 30, 14, 7, 1 and 0 days and after expiry. The app checks once a minute while open. Browser read and delivery flags are per account and browser.
- Seven public Hyderabad listings have source links in the locator. Admins can add listings with a government source and an authorisation end date. Verify the centre before publishing. The [Telangana PUCC portal](https://pucc.tgtransport.net/CorePUCC/) is the reference for state information.

## Tests

From backend, run `node --test tests/assistant.test.js tests/groq.test.js tests/insights.test.js`. Groq requests in the tests are simulated. Set ECO_TEST_MONGOD to the full path to mongod.exe to include the isolated API test. The test starts its own local MongoDB process using a temporary folder, mock Cloudinary storage and synthetic users. It does not use the application database.
