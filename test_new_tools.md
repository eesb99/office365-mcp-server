# Office 365 MCP - Quick Test Script

Run these commands after restarting Claude Code to verify all new tools work.

## Test 1: Email Folders (Your Original Use Case)
```javascript
// Step 1: List all folders
mcp__office365__list_mail_folders()

// Expected: Returns Inbox, Sent Items, Drafts, Archive, etc.
```

## Test 2: Access Sent Items
```javascript
// Step 2: Get Sent Items folder ID from above, then:
mcp__office365__get_folder_emails({
  folderId: "SENT_ITEMS_ID_HERE",
  maxResults: 10
})

// Expected: Shows your sent emails
```

## Test 3: Search Sent Items for Jeff
```javascript
// Step 3: Search for Jeff's emails in Sent Items
mcp__office365__search_in_folder({
  folderId: "SENT_ITEMS_ID_HERE",
  query: "jeff",
  maxResults: 20
})

// Expected: Finds emails to/from Jeff in Sent Items
```

## Test 4: Email with Attachments
```javascript
// Get email with attachment
const emails = await mcp__office365__get_recent_emails({ count: 50 });
const emailWithAttachment = emails.find(e => e.hasAttachments);

// List attachments
mcp__office365__get_email_attachments({
  emailId: emailWithAttachment.id
})

// Expected: Shows attachment names, sizes, types
```

## Test 5: Calendar Events
```javascript
// Create a test event
mcp__office365__create_calendar_event({
  subject: "MCP Test Event",
  start: "2025-10-30T14:00:00",
  end: "2025-10-30T15:00:00",
  location: "Test Room"
})

// Expected: Creates event, returns event ID
```

## Test 6: File Operations
```javascript
// List OneDrive files
mcp__office365__list_drive_items({ maxResults: 20 })

// Expected: Shows your OneDrive files and folders
```

## Test 7: Contacts
```javascript
// List contacts
mcp__office365__list_contacts({ maxResults: 10 })

// Expected: Shows your contacts
```

## Test 8: Teams
```javascript
// List teams
mcp__office365__list_teams()

// Expected: Shows teams you're a member of
```

## Test 9: Tasks
```javascript
// List task lists
mcp__office365__list_todo_lists()

// Expected: Shows your To-Do lists
```

---

## Expected Errors (Before Azure Permissions Setup)

Some tools may return **403 Forbidden** errors until you configure Azure permissions:

```
Error: Insufficient privileges to complete the operation
```

**Solution:** Follow `AZURE_PERMISSIONS_SETUP.md` to add required permissions.

---

## Tool Count Verification

After restart, verify all 45 tools are available:

```bash
# In Claude Code, list all Office 365 tools
# Should show 45 total tools
```

**Breakdown:**
- ✅ 4 original tools (email read, calendar read, basic send)
- ✅ 12 new email tools (folders, attachments, drafts, rules)
- ✅ 8 new calendar tools (create, update, delete, scheduling)
- ✅ 8 new file tools (OneDrive operations)
- ✅ 4 new contact tools
- ✅ 5 new Teams tools
- ✅ 4 new task tools

**Total: 45 tools**

---

## Success Criteria

✅ All tools appear in Claude Code MCP tools list
✅ Can access Sent Items folder
✅ Can search within specific folders
✅ Can download email attachments
✅ Can create calendar events
✅ Can list OneDrive files
✅ Can access Teams and Contacts
