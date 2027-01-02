# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

## Category suggestions

`ingest-payment` asks Gemini to suggest the category of a payment from a new merchant. It sends the merchant name, the expense category names and up to 20 remembered merchants, never amounts, accounts or cards. Without `GEMINI_API_KEY` it saves the payment with no suggestion.

Set the key as a secret of the project, never in a committed file:

```bash
supabase secrets set GEMINI_API_KEY=... GEMINI_MODEL=gemini-3.5-flash-lite
```

`GEMINI_MODEL` is optional.

Run `supabase --help` to see what the CLI can do, or read the [local development guide](https://supabase.com/docs/guides/local-development).

[Supabase](https://supabase.com) is an open source Postgres development platform.
