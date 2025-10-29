# Security Policy

## Reporting Security Vulnerabilities

We take security seriously. If you discover a security vulnerability in this Office 365 MCP server, please report it responsibly.

### How to Report

**DO NOT** create a public GitHub issue for security vulnerabilities.

Instead, please:

1. **Email:** Send details to the repository maintainer
2. **Include:**
   - Description of the vulnerability
   - Steps to reproduce
   - Potential impact
   - Suggested fix (if available)

### What to Expect

- **Initial Response:** Within 48 hours
- **Status Update:** Within 7 days
- **Fix Timeline:** Depends on severity (Critical: 7 days, High: 30 days, Medium: 90 days)
- **Credit:** Security researchers will be credited (if desired) after fix is released

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 2.0.x   | ✅ Yes             |
| 1.0.x   | ⚠️ Security updates only |
| < 1.0   | ❌ No              |

## Security Best Practices

### For Users

1. **Environment Variables:**
   - ✅ ALWAYS use environment variables for credentials
   - ❌ NEVER hardcode credentials in code
   - ❌ NEVER commit `.env` files to Git

2. **Azure Configuration:**
   - 🔄 Rotate client secrets every 90 days
   - 🔒 Use minimum required permissions
   - 📝 Enable Azure AD audit logging
   - 👥 Limit admin consent to necessary accounts

3. **Credential Storage:**
   - Use `.env` files (local development)
   - Use environment variables (production)
   - Use secret management tools (e.g., Azure Key Vault, AWS Secrets Manager)
   - Never store credentials in version control

4. **Network Security:**
   - Use HTTPS for all API calls (enforced by Microsoft Graph)
   - Keep dependencies updated
   - Monitor for security advisories

### For Developers

1. **Code Review:**
   - Review all PRs for credential exposure
   - Use automated secret scanning tools
   - Validate environment variable usage

2. **Testing:**
   - Use separate test Azure applications
   - Never use production credentials in tests
   - Mock external API calls where possible

3. **Dependencies:**
   - Keep all npm packages updated
   - Monitor security advisories
   - Use `npm audit` regularly

## Known Security Considerations

### Application Permissions

This MCP server uses **Application permissions** (not Delegated):
- Grants broad access to all users in the organization
- Does not require user sign-in
- Requires admin consent
- Should be carefully scoped

**Risk Mitigation:**
- Only grant to trusted Azure applications
- Review Azure AD audit logs regularly
- Use principle of least privilege
- Consider Delegated permissions for user-specific scenarios

### Client Credentials Flow

**Advantages:**
- No user interaction required
- Consistent access
- Suitable for background services

**Risks:**
- If compromised, attacker has full application access
- No per-user access control
- Requires secure credential storage

**Mitigation:**
- Rotate secrets frequently (every 90 days)
- Use Azure Key Vault in production
- Enable Azure AD audit logging
- Monitor for unauthorized access

## Security Checklist for Deployment

Before deploying to production:

- [ ] All credentials in environment variables
- [ ] `.env` files in `.gitignore`
- [ ] No hardcoded secrets in code
- [ ] Client secret rotated from development version
- [ ] Azure AD audit logging enabled
- [ ] Minimum required permissions granted
- [ ] Dependencies updated to latest secure versions
- [ ] `npm audit` shows no vulnerabilities
- [ ] Secret scanning tool configured (e.g., git-secrets, truffleHog)
- [ ] Security documentation reviewed by team

## Incident Response

If you suspect your credentials have been compromised:

1. **Immediate Actions:**
   - Rotate Azure client secret in Azure Portal immediately
   - Review Azure AD audit logs for unauthorized access
   - Check for unexpected API calls or data access

2. **Investigation:**
   - Determine scope of exposure
   - Identify affected systems and data
   - Document timeline of events

3. **Recovery:**
   - Generate new client secret
   - Update all production systems with new secret
   - Monitor for continued unauthorized access

4. **Prevention:**
   - Review how credentials were exposed
   - Implement additional controls
   - Update security practices and documentation

## Resources

- [Microsoft Graph Security Best Practices](https://learn.microsoft.com/en-us/graph/security-authorization)
- [Azure AD Security Best Practices](https://learn.microsoft.com/en-us/azure/active-directory/fundamentals/security-operations-introduction)
- [OWASP Secrets Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html)
- [GitHub Secret Scanning](https://docs.github.com/en/code-security/secret-scanning/about-secret-scanning)

## Disclosure Policy

- Security vulnerabilities will be disclosed after a fix is available
- Disclosure timeline depends on severity (typically 90 days)
- We will coordinate with affected parties before public disclosure
- Security researchers will be credited (if desired) in release notes

---

**Last Updated:** 2025-10-29
**Version:** 2.0
