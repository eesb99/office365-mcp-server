# Azure AD Permissions Setup Guide

## Overview

This Office 365 MCP server requires additional Microsoft Graph API permissions to enable all 41 tools.

**Current Status (4 tools):**
- ✅ `Mail.Read`
- ✅ `Calendars.Read`
- ✅ `Files.Read.All`
- ✅ `User.Read.All`

**Required Upgrades (41 tools):**
- 🔄 Upgrade `Mail.Read` → `Mail.ReadWrite`
- ➕ Add `Mail.Send`
- ➕ Add `MailboxSettings.ReadWrite`
- 🔄 Upgrade `Calendars.Read` → `Calendars.ReadWrite`
- 🔄 Upgrade `Files.Read.All` → `Files.ReadWrite.All`
- ➕ Add `Contacts.ReadWrite`
- ➕ Add `Team.ReadBasic.All`
- ➕ Add `Channel.ReadBasic.All`
- ➕ Add `ChannelMessage.Send`
- ➕ Add `ChannelMessage.Read.All`
- ➕ Add `Chat.ReadWrite`
- ➕ Add `Tasks.ReadWrite`

---

## Step-by-Step Setup Instructions

### Step 1: Access Azure Portal

1. Go to https://portal.azure.com
2. Sign in with your Azure AD admin account
3. Navigate to **Azure Active Directory**

### Step 2: Find Your App Registration

1. Click **App registrations** in the left menu
2. Find your Office 365 MCP app (App ID: `2edeca47-cd81-42f1-bc60-ea6586920f28`)
3. Click on the app name to open it

### Step 3: Add API Permissions

1. Click **API permissions** in the left menu
2. Click **+ Add a permission**
3. Select **Microsoft Graph**
4. Select **Application permissions** (not Delegated)

5. **Search and add each permission:**

   **Email Permissions:**
   - `Mail.ReadWrite` - Read and write mail in all mailboxes
   - `Mail.Send` - Send mail as any user
   - `MailboxSettings.ReadWrite` - Read and write mailbox settings

   **Calendar Permissions:**
   - `Calendars.ReadWrite` - Read and write calendars in all mailboxes

   **Files Permissions:**
   - `Files.ReadWrite.All` - Have full access to all files

   **Contacts Permissions:**
   - `Contacts.ReadWrite` - Read and write contacts in all mailboxes

   **Teams Permissions:**
   - `Team.ReadBasic.All` - Read the names and descriptions of teams
   - `Channel.ReadBasic.All` - Read channel names and descriptions
   - `ChannelMessage.Send` - Send channel messages
   - `ChannelMessage.Read.All` - Read all channel messages
   - `Chat.ReadWrite` - Read and write chats

   **Tasks Permissions:**
   - `Tasks.ReadWrite` - Create, read, update and delete tasks and task lists

### Step 4: Grant Admin Consent

**CRITICAL:** After adding all permissions, you must grant admin consent.

1. Stay on the **API permissions** page
2. Click **✓ Grant admin consent for [Your Organization]**
3. Click **Yes** to confirm
4. Wait for the "Granted" status to appear for all permissions

### Step 5: Verify Permissions

Your final permissions list should look like this:

| Permission | Type | Status |
|-----------|------|--------|
| User.Read.All | Application | ✓ Granted |
| Mail.ReadWrite | Application | ✓ Granted |
| Mail.Send | Application | ✓ Granted |
| MailboxSettings.ReadWrite | Application | ✓ Granted |
| Calendars.ReadWrite | Application | ✓ Granted |
| Files.ReadWrite.All | Application | ✓ Granted |
| Contacts.ReadWrite | Application | ✓ Granted |
| Team.ReadBasic.All | Application | ✓ Granted |
| Channel.ReadBasic.All | Application | ✓ Granted |
| ChannelMessage.Send | Application | ✓ Granted |
| ChannelMessage.Read.All | Application | ✓ Granted |
| Chat.ReadWrite | Application | ✓ Granted |
| Tasks.ReadWrite | Application | ✓ Granted |

---

## No Configuration File Changes Required

The MCP server uses `.default` scope which automatically includes all permissions configured in Azure AD.

**Configure your `~/.claude.json`:**
```json
"office365": {
  "type": "stdio",
  "command": "node",
  "args": ["/path/to/your/office365-sdk.js"],
  "env": {
    "AZURE_CLIENT_ID": "your-azure-client-id-here",
    "AZURE_CLIENT_SECRET": "your-azure-client-secret-here",
    "AZURE_AUTHORITY": "https://login.microsoftonline.com/your-tenant-id-here",
    "OFFICE365_USER_EMAIL": "your-email@yourdomain.com"
  }
}
```

**SECURITY WARNING:**
- Replace placeholders with your actual Azure AD credentials
- Never commit these credentials to version control
- Rotate the client secret every 90 days
- Keep credentials secure and private

---

## Testing After Setup

### Test Basic Functionality

```javascript
// Test email folder access (new capability)
mcp__office365__list_mail_folders()

// Test calendar creation (new capability)
mcp__office365__create_calendar_event({
  subject: "Test Event",
  start: "2025-10-30T14:00:00",
  end: "2025-10-30T15:00:00"
})

// Test file upload (new capability)
mcp__office365__list_drive_items()

// Test contacts (new capability)
mcp__office365__list_contacts()

// Test Teams (new capability)
mcp__office365__list_teams()

// Test Tasks (new capability)
mcp__office365__list_todo_lists()
```

### Expected Behavior

- ✅ **Success:** Tools return data without errors
- ❌ **Permission Error:** Returns 403 Forbidden → Check admin consent was granted
- ❌ **Authentication Error:** Returns 401 Unauthorized → Verify client secret is correct

---

## Troubleshooting

### Error: "Insufficient privileges to complete the operation"

**Cause:** Admin consent not granted

**Solution:**
1. Go back to Azure Portal → App registrations → Your app
2. Click "API permissions"
3. Click "Grant admin consent" again
4. Wait 5-10 minutes for changes to propagate

### Error: "Application '{appId}' is not configured as a multi-tenant application"

**Cause:** App is configured for single tenant but trying to access another tenant

**Solution:**
1. Azure Portal → App registrations → Your app → Authentication
2. Supported account types: Should be "Accounts in this organizational directory only"
3. Verify AZURE_AUTHORITY URL matches your tenant ID

### Error: "The requested resource does not exist"

**Cause:** API endpoint not available in your organization (e.g., Teams not enabled)

**Solution:**
1. Verify feature is enabled in Microsoft 365 admin center
2. Some organizations disable Teams/To-Do - check with admin
3. Test with different endpoints to isolate the issue

---

## Permission Scope Reference

### Why Application Permissions?

This MCP server uses **Application permissions** (not Delegated) because:
- **Service-to-service access:** MCP server acts on behalf of the application, not a specific user
- **Background operations:** Can access data without user sign-in
- **Consistent access:** Works across all users in the organization

### Permission Hierarchy

**Mail Permissions:**
- `Mail.Read` < `Mail.ReadWrite` (includes Read)
- `Mail.Send` (separate permission)

**Calendar Permissions:**
- `Calendars.Read` < `Calendars.ReadWrite` (includes Read)

**Files Permissions:**
- `Files.Read.All` < `Files.ReadWrite.All` (includes Read)

---

## Security Considerations

### Principle of Least Privilege

This setup grants **broad permissions**. Consider:
- Application can access **all users'** emails, calendars, files
- Only grant if your organization approves this level of access
- Review Azure AD audit logs regularly

### Alternative: Delegated Permissions

If application permissions are too broad:
1. Switch to **Delegated permissions** in Azure AD
2. Modify MCP server to use Authorization Code flow (requires user login)
3. Access limited to signed-in user's data only

### Permission Audit

**Review quarterly:**
- Who has access to Azure AD admin panel?
- Is the client secret still secure?
- Are all permissions still needed?

---

## Rollback Instructions

If you need to remove these permissions:

1. Azure Portal → App registrations → Your app → API permissions
2. Click "..." next to each permission
3. Select "Remove permission"
4. Confirm removal

**Note:** Removing permissions will break tools that depend on them.

---

## Reference Links

- [Microsoft Graph Permissions Reference](https://learn.microsoft.com/en-us/graph/permissions-reference)
- [Application vs Delegated Permissions](https://learn.microsoft.com/en-us/graph/auth/auth-concepts#microsoft-graph-permissions)
- [Admin Consent Process](https://learn.microsoft.com/en-us/graph/auth-v2-service#4-get-administrator-consent)

---

**Last Updated:** 2025-10-29
**MCP Server Version:** 2.0 (41 tools)
