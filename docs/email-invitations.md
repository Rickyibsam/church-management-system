# Staff account onboarding

The active Team Management workflow is username/password-based and does not require staff email addresses.

- A Church Admin or authorized Branch Admin creates the staff account in **Team Management**.
- The `create-church-user` Edge Function creates an internal Supabase Auth identity using a non-deliverable `login.church360.invalid` alias and stores the church-scoped username mapping.
- Staff receive their Church ID, username and initial password through the church's chosen secure channel.
- Users sign in with **Church ID + username + password**.
- Password reset is handled by the authenticated `reset-church-user-password` Edge Function. Existing passwords are never retrieved or displayed.
- One official church email is required during church registration; individual staff email addresses are not required.

The older `invite-church-member` email invitation endpoint is not part of the active UI workflow and has been disabled. SMTP configuration is therefore not required for normal staff account creation. If email invitations are deliberately reintroduced in a future release, configure a verified SMTP sender and redirect URLs first. Never commit SMTP credentials or service-role keys.
