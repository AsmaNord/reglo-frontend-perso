# REGLO

REGLO is a web platfom for regulatory monitoring (veille réglementaire)
focused on digital compliance (data protection & cybersecurity)
in the Algerian context.

Status: MVP in progress.

## Email Sending

Local development defaults to Django's console email backend, so invitation and password reset emails are printed in the backend terminal.

For real SMTP delivery, set:

```env
EMAIL_HOST=smtp.example.com
EMAIL_PORT=587
EMAIL_HOST_USER=...
EMAIL_HOST_PASSWORD=...
EMAIL_USE_TLS=true
DEFAULT_FROM_EMAIL=noreply@reglo.local
FRONTEND_URL=http://localhost:5173
```

Invitation links use `FRONTEND_URL/accept-invitation/<token>` and are single-use.
