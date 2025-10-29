# Office 365 MCP Tools - Complete Reference

**Version:** 2.0 (Complete Suite)
**Total Tools:** 41 tools
**Last Updated:** 2025-10-29

## Overview

Complete Office 365 automation suite providing comprehensive access to:
- **Email Management** (16 tools)
- **Calendar Management** (9 tools)
- **File Operations** (8 tools)
- **Contacts Management** (4 tools)
- **Teams Integration** (5 tools)
- **Tasks & To-Do** (4 tools)

---

## 📧 EMAIL MANAGEMENT TOOLS (16 tools)

### Basic Email Operations

**`get_recent_emails`** - Get recent emails from inbox
- **Parameters:**
  - `count` (optional): Number of emails (default: 10)
- **Returns:** Email list with id, subject, from, preview, received, isRead, hasAttachments

**`search_emails`** - Search emails with query filtering
- **Parameters:**
  - `query` (optional): Search text
  - `maxResults` (optional): Max results (default: 50)
- **Returns:** Filtered email list
- **Note:** Only searches Inbox folder

**`get_email_details`** - Get complete email with full metadata
- **Parameters:**
  - `emailId` (required): Email message ID
- **Returns:** Full email including body content, recipients, importance, categories

**`send_email`** - Send basic text email
- **Parameters:**
  - `to` (required): Recipient email
  - `subject` (required): Email subject
  - `body` (required): Email body (plain text)
- **Returns:** Success confirmation

### Attachment Operations

**`get_email_attachments`** - List all attachments for an email
- **Parameters:**
  - `emailId` (required): Email message ID
- **Returns:** Attachment metadata (id, name, size, contentType)

**`download_attachment`** - Download specific attachment
- **Parameters:**
  - `emailId` (required): Email message ID
  - `attachmentId` (required): Attachment ID
- **Safety:** 10MB maximum file size
- **Returns:** Attachment content in base64 encoding

**`send_email_with_attachments`** - Send email with file attachments
- **Parameters:**
  - `to` (required): Recipient email
  - `subject` (required): Email subject
  - `body` (required): Email body (HTML supported)
  - `attachments` (optional): Array of attachment objects
    ```json
    [
      {
        "name": "document.pdf",
        "contentType": "application/pdf",
        "contentBytes": "base64-encoded-content"
      }
    ]
    ```
- **Returns:** Success confirmation with attachment count

### Folder Operations

**`list_mail_folders`** - Get all mail folders
- **Parameters:** None
- **Returns:** All folders (Inbox, Sent Items, Archive, custom folders) with counts

**`get_folder_emails`** - List emails from specific folder
- **Parameters:**
  - `folderId` (required): Mail folder ID
  - `maxResults` (optional): Max results (default: 50)
- **Use Cases:** Access Sent Items, Archive, custom folders
- **Returns:** Email list from specified folder

**`search_in_folder`** - Search within specific folder
- **Parameters:**
  - `folderId` (required): Mail folder ID
  - `query` (optional): Search text
  - `maxResults` (optional): Max results (default: 50)
- **Returns:** Filtered emails from folder

### Email Organization

**`move_email`** - Move email to different folder
- **Parameters:**
  - `emailId` (required): Email message ID
  - `destinationFolderId` (required): Target folder ID
- **Returns:** Success confirmation with new email ID

**`delete_email`** - Delete an email
- **Parameters:**
  - `emailId` (required): Email message ID
- **Returns:** Success confirmation

**`mark_as_read`** - Update read/unread status
- **Parameters:**
  - `emailId` (required): Email message ID
  - `isRead` (optional): true/false (default: true)
- **Returns:** Success confirmation

**`create_draft`** - Create email draft
- **Parameters:**
  - `to` (required): Recipient email
  - `subject` (required): Email subject
  - `body` (required): Email body (HTML supported)
  - `attachments` (optional): Array of attachments
- **Returns:** Draft ID and success confirmation

### Email Automation

**`create_inbox_rule`** - Create automated inbox rule
- **Parameters:**
  - `ruleName` (required): Rule name
  - `conditions` (required): Rule conditions object
  - `actions` (required): Rule actions object
- **Example:**
  ```json
  {
    "ruleName": "Move John's emails",
    "conditions": {
      "fromAddresses": [{
        "emailAddress": {"address": "john@example.com"}
      }]
    },
    "actions": {
      "moveToFolder": "folder-id-here"
    }
  }
  ```
- **Returns:** Rule ID and confirmation

---

## 📅 CALENDAR MANAGEMENT TOOLS (9 tools)

### Basic Calendar Operations

**`get_calendar_events`** - Get upcoming events
- **Parameters:**
  - `days` (optional): Days ahead to look (default: 7)
- **Returns:** Events with subject, start, end, location, attendees

**`get_event_details`** - Get complete event information
- **Parameters:**
  - `eventId` (required): Calendar event ID
- **Returns:** Full event details including recurrence, body, organizer

**`list_calendars`** - Get all user calendars
- **Parameters:** None
- **Returns:** All calendars (primary, shared, group calendars)

**`get_calendar_view`** - Get events in specific date range
- **Parameters:**
  - `startDateTime` (required): Start time (ISO 8601)
  - `endDateTime` (required): End time (ISO 8601)
- **Returns:** Events in range with recurrence expansion

### Event CRUD Operations

**`create_calendar_event`** - Create new calendar event
- **Parameters:**
  - `subject` (required): Event title
  - `start` (required): Start datetime (ISO 8601: "2025-10-30T14:00:00")
  - `end` (required): End datetime (ISO 8601)
  - `attendees` (optional): Array of email addresses
  - `location` (optional): Location string
  - `body` (optional): Event description (HTML)
- **Returns:** Event ID and confirmation

**`update_calendar_event`** - Modify existing event
- **Parameters:**
  - `eventId` (required): Calendar event ID
  - `updates` (required): Object with fields to update
    ```json
    {
      "subject": "Updated Title",
      "start": "2025-10-30T15:00:00",
      "location": "Conference Room B",
      "attendees": ["user@example.com"]
    }
    ```
- **Returns:** Updated event confirmation

**`delete_calendar_event`** - Remove calendar event
- **Parameters:**
  - `eventId` (required): Calendar event ID
- **Returns:** Success confirmation

### Smart Scheduling

**`find_meeting_times`** - Find optimal meeting times
- **Parameters:**
  - `attendees` (required): Array of email addresses
  - `duration` (optional): Duration in minutes (default: 60)
  - `startTime` (required): Search window start (ISO 8601)
  - `endTime` (required): Search window end (ISO 8601)
- **Returns:** Suggested time slots with confidence levels and availability

**`get_free_busy_schedule`** - Check attendee availability
- **Parameters:**
  - `attendees` (required): Array of email addresses
  - `startTime` (required): Schedule start (ISO 8601)
  - `endTime` (required): Schedule end (ISO 8601)
- **Returns:** Free/busy timeline for all attendees

---

## 📁 FILE OPERATIONS TOOLS (8 tools)

### File Discovery

**`list_drive_items`** - List files and folders
- **Parameters:**
  - `path` (optional): Folder path (empty for root)
  - `orderBy` (optional): Sort field (name/size/lastModifiedDateTime)
  - `maxResults` (optional): Max results (default: 100)
- **Returns:** Files and folders with metadata

**`search_files`** - Search across OneDrive
- **Parameters:**
  - `query` (required): Search keywords
- **Returns:** Matching files with paths and metadata

**`get_file_metadata`** - Get file details without downloading
- **Parameters:**
  - `fileId` (required): File ID
- **Returns:** Complete metadata (size, dates, created by, modified by)

### File Content Operations

**`get_file_content`** - Download file content
- **Parameters:**
  - `fileId` (required): File ID
- **Safety:** 10MB maximum file size
- **Returns:** File content in base64 encoding with download URL

**`upload_file`** - Upload file to OneDrive
- **Parameters:**
  - `path` (required): Destination folder path
  - `fileName` (required): File name
  - `contentBytes` (required): File content (base64 encoded)
- **Limit:** 4MB maximum (larger files require upload session)
- **Returns:** File ID, size, webUrl

### File Organization

**`create_folder`** - Create new folder
- **Parameters:**
  - `path` (optional): Parent folder path (empty for root)
  - `folderName` (required): New folder name
- **Returns:** Folder ID and webUrl

**`move_file`** - Relocate file or folder
- **Parameters:**
  - `itemId` (required): File or folder ID
  - `destinationPath` (required): Target folder path
- **Returns:** New location and confirmation

### File Sharing

**`share_file`** - Create sharing link
- **Parameters:**
  - `itemId` (required): File or folder ID
  - `type` (optional): "view" or "edit" (default: view)
  - `scope` (optional): "anonymous" or "organization" (default: anonymous)
- **Returns:** Sharing link URL, type, scope, expiration

---

## 👥 CONTACTS MANAGEMENT TOOLS (4 tools)

**`list_contacts`** - Get all contacts
- **Parameters:**
  - `maxResults` (optional): Max results (default: 100)
- **Returns:** Contacts with name, emails, phone, company, job title

**`search_contacts`** - Search by name, email, or company
- **Parameters:**
  - `query` (required): Search text
- **Returns:** Matching contacts

**`create_contact`** - Add new contact
- **Parameters:**
  - `displayName` (required): Contact name
  - `emailAddress` (required): Email address
  - `mobilePhone` (optional): Mobile number
  - `companyName` (optional): Company
  - `jobTitle` (optional): Job title
- **Returns:** Contact ID and confirmation

**`update_contact`** - Modify contact details
- **Parameters:**
  - `contactId` (required): Contact ID
  - `updates` (required): Fields to update
    ```json
    {
      "displayName": "John Smith",
      "emailAddress": "john.smith@example.com",
      "mobilePhone": "+1234567890",
      "companyName": "Example Corp",
      "jobTitle": "Senior Manager"
    }
    ```
- **Returns:** Updated contact confirmation

---

## 👥 TEAMS INTEGRATION TOOLS (5 tools)

**`list_teams`** - Get all user's teams
- **Parameters:** None
- **Returns:** Teams with id, name, description

**`list_team_channels`** - Get channels in a team
- **Parameters:**
  - `teamId` (required): Team ID
- **Returns:** Channels with id, name, description, membership type

**`send_channel_message`** - Post to Teams channel
- **Parameters:**
  - `teamId` (required): Team ID
  - `channelId` (required): Channel ID
  - `message` (required): Message content
- **Returns:** Message ID and timestamp

**`get_channel_messages`** - Read channel messages
- **Parameters:**
  - `teamId` (required): Team ID
  - `channelId` (required): Channel ID
  - `maxResults` (optional): Max results (default: 50, max: 50)
- **Returns:** Recent messages with author, content, timestamp

**`send_chat_message`** - Send direct chat message
- **Parameters:**
  - `chatId` (required): Chat ID
  - `message` (required): Message content
- **Returns:** Message ID and timestamp

---

## ✅ TASKS & TO-DO TOOLS (4 tools)

**`list_todo_lists`** - Get all task lists
- **Parameters:** None
- **Returns:** Task lists with id, name, ownership, shared status

**`list_tasks`** - Get tasks from a list
- **Parameters:**
  - `listId` (required): Task list ID
  - `maxResults` (optional): Max results (default: 100)
- **Returns:** Tasks with title, status, importance, dates

**`create_task`** - Add new task
- **Parameters:**
  - `listId` (required): Task list ID
  - `title` (required): Task title
  - `dueDateTime` (optional): Due date (ISO 8601)
  - `importance` (optional): low/normal/high (default: normal)
- **Returns:** Task ID and confirmation

**`update_task`** - Modify task
- **Parameters:**
  - `listId` (required): Task list ID
  - `taskId` (required): Task ID
  - `updates` (required): Fields to update
    ```json
    {
      "title": "Updated Task",
      "status": "completed",
      "importance": "high",
      "dueDateTime": "2025-11-01T12:00:00"
    }
    ```
  - Status options: notStarted, inProgress, completed, waitingOnOthers, deferred
- **Returns:** Updated task confirmation

---

## 🔐 REQUIRED AZURE PERMISSIONS

To use all tools, configure these Microsoft Graph API permissions:

### Email & Folders
- `Mail.Read` → `Mail.ReadWrite`
- `Mail.Send`
- `MailboxSettings.ReadWrite`

### Calendar
- `Calendars.Read` → `Calendars.ReadWrite`

### Files (OneDrive/SharePoint)
- `Files.Read.All` → `Files.ReadWrite.All`

### Contacts
- `Contacts.ReadWrite`

### Teams
- `Team.ReadBasic.All`
- `Channel.ReadBasic.All`
- `ChannelMessage.Send`
- `ChannelMessage.Read.All`
- `Chat.ReadWrite`

### Tasks
- `Tasks.ReadWrite`

### How to Update Permissions

1. **Azure Portal:**
   - Go to Azure Active Directory → App Registrations
   - Select your Office 365 MCP app
   - Navigate to "API permissions"
   - Add the permissions listed above
   - Grant admin consent

2. **MCP Configuration:**
   - Permissions are granted via Azure AD app configuration
   - No changes needed to `~/.claude.json`
   - Authentication uses `.default` scope which includes all configured permissions

---

## 🚀 USAGE EXAMPLES

### Example 1: Email Workflow - Search Sent Items
```javascript
// Step 1: Get all folders
const folders = await list_mail_folders();

// Step 2: Find "Sent Items" folder
const sentFolder = folders.find(f => f.name === "Sent Items");

// Step 3: Search in Sent Items
const sentEmails = await search_in_folder({
  folderId: sentFolder.id,
  query: "proposal",
  maxResults: 20
});
```

### Example 2: Calendar - Smart Scheduling
```javascript
// Find meeting time for 3 people
const suggestions = await find_meeting_times({
  attendees: ["alice@example.com", "bob@example.com", "charlie@example.com"],
  duration: 60,
  startTime: "2025-10-30T09:00:00",
  endTime: "2025-10-30T17:00:00"
});

// Create event at suggested time
const event = await create_calendar_event({
  subject: "Team Meeting",
  start: suggestions.suggestions[0].start.dateTime,
  end: suggestions.suggestions[0].end.dateTime,
  attendees: ["alice@example.com", "bob@example.com", "charlie@example.com"],
  location: "Conference Room A"
});
```

### Example 3: OneDrive - Upload and Share
```javascript
// Upload file
const upload = await upload_file({
  path: "Projects/Marketing",
  fileName: "campaign-plan.pdf",
  contentBytes: "base64-content-here"
});

// Share the uploaded file
const shareLink = await share_file({
  itemId: upload.fileId,
  type: "view",
  scope: "organization"
});
```

### Example 4: Teams - Post Notification
```javascript
// Get teams
const teams = await list_teams();

// Get channels for first team
const channels = await list_team_channels({ teamId: teams[0].id });

// Post message
await send_channel_message({
  teamId: teams[0].id,
  channelId: channels[0].id,
  message: "📊 Q4 Report is ready for review!"
});
```

---

## 📊 TOOL SUMMARY

| Category | Tools | Key Features |
|----------|-------|--------------|
| **Email** | 16 | Attachments, folders, drafts, rules, search |
| **Calendar** | 9 | CRUD operations, smart scheduling, free/busy |
| **Files** | 8 | Upload/download, search, share, organize |
| **Contacts** | 4 | Create, search, update contact directory |
| **Teams** | 5 | Channel messages, chat, team discovery |
| **Tasks** | 4 | Task lists, create/update tasks, status tracking |
| **TOTAL** | **41** | **Complete Office 365 automation suite** |

---

## 🛡️ SAFETY FEATURES

- **File Size Limits:**
  - Attachments download: 10MB max
  - File download: 10MB max
  - File upload: 4MB max (simple upload)

- **Error Handling:**
  - All tools wrapped with try-catch
  - Meaningful error messages returned
  - Graceful failure handling

- **Rate Limiting:**
  - Microsoft Graph: 10,000 requests per 10 minutes
  - Automatic retry recommended for 429 responses

---

## 📝 NOTES

- **Folder Access:** Email searches now work with any folder (Sent Items, Archive, etc.) via `get_folder_emails` and `search_in_folder`
- **ISO 8601 Dates:** All datetime parameters use ISO 8601 format (e.g., "2025-10-30T14:00:00")
- **Base64 Encoding:** File uploads and attachment sends require base64-encoded content
- **Teams Limitations:** Channel message retrieval limited to 50 messages per request
- **Task Status Values:** notStarted, inProgress, completed, waitingOnOthers, deferred

---

**Implementation Complete:** 2025-10-29
**Total Lines of Code:** ~2,400 lines
**SDK:** @modelcontextprotocol/sdk v1.20.2
**Graph Client:** @microsoft/microsoft-graph-client
