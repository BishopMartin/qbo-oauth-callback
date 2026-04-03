const express = require('express');
const https = require('https');
const app = express();

const CLIENT_ID = process.env.QBO_CLIENT_ID;
const CLIENT_SECRET = process.env.QBO_CLIENT_SECRET;
const REDIRECT_URI = process.env.REDIRECT_URI;
const PORT = process.env.PORT || 3000;

const SCOPES = 'com.intuit.quickbooks.accounting';
const AUTH_URL = 'https://appcenter.intuit.com/connect/oauth2';
const TOKEN_URL = 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer';

// Step 1: Start OAuth flow
app.get('/', (req, res) => {
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    response_type: 'code',
    scope: SCOPES,
    state: 'qbo-auth'
  });
  res.redirect(`${AUTH_URL}?${params}`);
});

// Step 2: Handle callback and exchange code for tokens
app.get('/callback', async (req, res) => {
  const { code, realmId, error } = req.query;

  if (error) {
    return res.status(400).send(`<pre>OAuth error: ${error}</pre>`);
  }
  if (!code) {
    return res.status(400).send('<pre>No authorization code received.</pre>');
  }

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: REDIRECT_URI
  }).toString();

  const credentials = Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64');

  try {
    const response = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json',
        'Authorization': `Basic ${credentials}`
      },
      body
    });

    const tokens = await response.json();

    if (tokens.error) {
      return res.status(400).send(`<pre>Token exchange failed:\n${JSON.stringify(tokens, null, 2)}</pre>`);
    }

    res.send(`
<!DOCTYPE html>
<html>
<head><title>QBO Tokens</title>
<style>body{font-family:monospace;padding:2em;max-width:900px;margin:auto}
textarea{width:100%;height:80px;margin-bottom:1em;font-size:12px}
.label{font-weight:bold;margin-top:1em}</style>
</head>
<body>
<h2>QuickBooks Tokens</h2>
<p>Realm ID: <strong>${realmId}</strong></p>
<div class="label">Access Token (expires in 1 hour):</div>
<textarea onclick="this.select()">${tokens.accessToken}</textarea>
<div class="label">Refresh Token (expires in ~100 days):</div>
<textarea onclick="this.select()">${tokens.refreshToken}</textarea>
<hr>
<details><summary>Full response</summary><pre>${JSON.stringify(tokens, null, 2)}</pre></details>
</body>
</html>`);

  } catch (err) {
    res.status(500).send(`<pre>Error: ${err.message}</pre>`);
  }
});

app.listen(PORT, () => console.log(`Listening on port ${PORT}`));
