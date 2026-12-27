# CROWNED-ANTHILL

- Goal: build me a dashboard

context:

No single GitHub repo will cleanly monitor Obsidian + Gmail + marketing + website analytics + product sales + uptime + business operations by itself. The best setup is:

Homepage shell → Appsmith cockpit → n8n automation/data collector → Postgres/NocoDB/Baserow data store → Metabase business dashboard → Obsidian/Gmail/marketing/website tools feeding into it

Dashboard pages:
1. Today - emails, sales, traffic, automations, launches, appointments
2. Shop One - product sales, conversions, email list, pipeline, website health
3. Shop Two - leads, appointments, pipeline, traffic, follow-ups
4. Marketing - campaigns, newsletter, content, conversions, lead sources
5. Ops - uptime, expiring services, webhooks, backups, GitHub status

Tech stack: gethomepage/homepage, appsmithorg/appsmith, n8n-io/n8n, metabase/metabase, nocodb/nocodb, obsidian-dataview, obsidian-local-rest-api, listmonk, plausible/analytics, uptime-kuma

Data flow: Gmail/SureCart/Gumroad/WordPress/CloudflareR2/Plausible/PostHog/Obsidian/GoogleCalendar/Sheets → via n8n → Postgres/NocoDB → Metabase (charts) + Appsmith (actions) + Homepage (launchpad)
- Sealed at: 2026-05-04T15:04:25Z
- Completed phases: 5
