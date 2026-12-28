# labelanchor.com

The LabelAnchor website. Every page in `labelwell/` is a plain HTML file, so it can be edited directly.

## How it is served

`server.js` is a small Express app that:

- serves `labelwell/` at the root of labelanchor.com, with clean URLs (`/pricing` serves `labelwell/pricing.html`)
- redirects `*.html` to the clean URL, `www.` to the bare domain, and old `/labelwell/...` paths to their clean paths
- shows `labelwell/404.html` for unknown pages
- handles the contact and free-trial forms: `POST /contact` emails the submission to contact@labelanchor.com through Brevo

## Pages

| URL | File |
| --- | --- |
| / | labelwell/index.html |
| /services | labelwell/services.html |
| /free-trial | labelwell/free-trial.html |
| /pricing | labelwell/pricing.html |
| /quality | labelwell/quality.html |
| /security | labelwell/security.html |
| /solutions | labelwell/solutions.html |
| /industries | labelwell/industries.html |
| /how-it-works | labelwell/how-it-works.html |
| /about | labelwell/about.html |
| /faq | labelwell/faq.html |
| /contact | labelwell/contact.html |
| /careers | labelwell/careers.html |
| /blog/ | labelwell/blog/index.html |
| /blog/<post> | labelwell/blog/<post>.html |

Images and video are in `labelwell/img/`. `robots.txt`, `sitemap.xml` and `llms.txt` are at the site root.

## Deploying

Hosted on Render (free plan) as a web service built from this repo: `npm install`, then `node server.js`. A push to `main` deploys automatically.

Environment variables: `BREVO_API_KEY` (sends the contact form), `ALERT_FROM` (sender address), `LABELWELL_TO` (inbox that receives submissions, defaults to contact@labelanchor.com).
