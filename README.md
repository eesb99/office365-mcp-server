# Office 365 MCP Server

Microsoft Graph integration for Claude Code providing email, calendar, and file access.

## 🎯 Purpose
Enables Claude Code to directly access your Office 365 account for:
- 📧 Email management (45 tools available)
- 📅 Calendar access
- 📁 OneDrive file operations
- 👥 Contacts management
- 💬 Teams integration
- ✅ Tasks and To-Do lists

## 📋 Setup Status
- ✅ Azure App Registration: `MCP Server Integration`
- ✅ API Permissions: User.Read.All, Mail.Read, Calendars.Read, Files.Read.All
- ✅ Admin Consent: Granted for UNO Nutrition Sdn Bhd
- ✅ Authentication: Working with client credentials flow
- ✅ Claude Code Integration: Configured in ~/.claude/mcp-config.json

## 🔧 Configuration

**SECURITY NOTICE:** Never commit credentials to Git! See [SECURITY_SCAN_REPORT.md](SECURITY_SCAN_REPORT.md) for security guidelines.

**Setup Instructions:**
1. Copy `.env.example` to `.env`
2. Fill in your Azure credentials in `.env`
3. Configure Claude Code MCP settings (see [AZURE_PERMISSIONS_SETUP.md](AZURE_PERMISSIONS_SETUP.md))

**Required Environment Variables:**
- `AZURE_CLIENT_ID` - Your Azure Application (Client) ID
- `AZURE_AUTHORITY` - Azure authority URL with your tenant ID
- `AZURE_CLIENT_SECRET` - Your Azure client secret value
- `OFFICE365_USER_EMAIL` - Target Office 365 user email

## 🚀 Available Tools
- `get_recent_emails(count)` - Retrieve recent emails
- `get_calendar_events(days)` - Get upcoming calendar events
- `get_recent_files(count)` - Browse OneDrive files
- `send_email(to, subject, body)` - Send emails

## 📁 Files
- `office365-mcp-server.js` - Main MCP server implementation
- `ms-graph-test.js` - Full API testing suite
- `simple-test.js` - Basic authentication test
- `test-sythian.js` - Account-specific testing
- `package.json` - Dependencies

## 🔄 Testing
```bash
# Test basic connectivity
node simple-test.js

# Test your account access
node test-sythian.js

# Test full API suite
node ms-graph-test.js
```

## 📊 Performance
- Authentication: ✅ Working
- Email Access: ✅ Working (5 recent emails retrieved)
- Calendar Access: ✅ Working (7 upcoming events found)
- File Access: ✅ Working (4 OneDrive items accessible)
- Send Email: ✅ Ready (not tested)

## 🔐 Security

**✅ Secure Configuration (v2.0):**
- ✅ Credentials via environment variables only
- ✅ No hardcoded secrets in code
- ✅ `.gitignore` prevents credential commits
- ✅ `.env.example` template provided
- ✅ Startup validation for required variables

**Permission Model:**
- Application permissions (no user interaction required)
- Admin consent required for organizational use
- Access scoped to configured user account

**See [SECURITY_SCAN_REPORT.md](SECURITY_SCAN_REPORT.md) for detailed security analysis**

## 📈 Usage Statistics
**Created:** 2025-08-22  
**Status:** Production Ready  
**Last Tested:** 2025-08-22 12:45 PM  
**Integration:** Active in Claude Code