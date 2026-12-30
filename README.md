# Lead Desk — dental enquiry reply and drop-off analyst

A single-page analyser for a multi-branch dental group. It answers four questions from the practice's conversation export, in the browser, with no server and no login:

1. Which expensive enquiries waited more than 2 hours for a reply, and at which branch?
2. How much booked value is sitting in a callback that never happened?
3. Which inbox loses the most enquiries?
4. How fast does each branch answer, and who is still waiting for any reply?

It also runs the auto-reply bot's triage rules on a message you type, so the tagging logic can be inspected: treatment tag, estimated value, medical aid, branch team, and when it hands the message to a person instead of guessing.

## Input

`conversations.csv` — conversation_id, inbox, branch, contact_name, created_at, first_reply_at, status, treatment_interest, medical_aid, booking_status, estimated_value_zar, assigned_agent

Load your own file with "Load your own export". It is read with the browser's FileReader and never uploaded anywhere.

## Calculation rules

- Reply time = first reply time minus enquiry time. No first reply time means unanswered, never a fast reply.
- A first reply earlier than the enquiry is a data-entry error: excluded from every reply-time figure and counted in Data checks.
- "Over 2 hours" = a first reply later than 120 minutes, or no reply at all. The threshold is printed on the page.
- Expensive enquiries are the ones tagged Aligners or Implants in the export.
- Value is the treatment tag value, not a quote given to a patient.
- Waiting time runs to the last date in the export, not to today.
- Conversations with no branch are kept and shown as their own line, because an enquiry nobody owns is the finding.

## What this does not do

The desk itself — Chatwoot, the WhatsApp connection, the auto-reply bot — needs a server (Docker, Postgres, Redis, a small webhook service). That cannot run on free static hosting, so it is not faked here: this page is the reporting half and starts from the conversation export. The triage panel runs the bot's real rule set in the browser so the logic is inspectable, but the process that sends replies is a server.

## Deployment

Static HTML, one file. `index.html` is the whole app. Served from GitHub Pages; no build step, no dependencies.

Built by NahaLabs from the Chatwoot + Evolution API dental build spec. The sample data is fictional.
