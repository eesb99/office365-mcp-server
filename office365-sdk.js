#!/usr/bin/env node

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { ConfidentialClientApplication } from '@azure/msal-node';
import { Client } from '@microsoft/microsoft-graph-client';

// Azure AD configuration from environment variables
// SECURITY: Never hardcode credentials - always use environment variables
const clientConfig = {
    auth: {
        clientId: process.env.AZURE_CLIENT_ID,
        authority: process.env.AZURE_AUTHORITY,
        clientSecret: process.env.AZURE_CLIENT_SECRET
    }
};

// Validate required environment variables
if (!clientConfig.auth.clientId) {
    throw new Error('AZURE_CLIENT_ID environment variable is required');
}
if (!clientConfig.auth.authority) {
    throw new Error('AZURE_AUTHORITY environment variable is required');
}
if (!clientConfig.auth.clientSecret) {
    throw new Error('AZURE_CLIENT_SECRET environment variable is required');
}

// Office 365 Client wrapper
class Office365Client {
    constructor() {
        this.cca = new ConfidentialClientApplication(clientConfig);
        this.graphClient = null;
        this.userId = process.env.OFFICE365_USER_EMAIL;

        // Validate user email
        if (!this.userId) {
            throw new Error('OFFICE365_USER_EMAIL environment variable is required');
        }
    }

    async initialize() {
        if (this.graphClient) return;

        const clientCredentialRequest = {
            scopes: ['https://graph.microsoft.com/.default'],
        };

        const response = await this.cca.acquireTokenByClientCredential(clientCredentialRequest);

        const authProvider = {
            getAccessToken: async () => response.accessToken
        };

        this.graphClient = Client.initWithMiddleware({ authProvider });
    }

    async getRecentEmails(count = 10) {
        await this.initialize();

        const messages = await this.graphClient
            .api(`/users/${this.userId}/messages`)
            .top(count)
            .select('id,subject,from,receivedDateTime,bodyPreview,isRead,hasAttachments')
            .get();

        return messages.value.map(msg => ({
            id: msg.id,
            subject: msg.subject,
            from: msg.from?.emailAddress?.address,
            preview: msg.bodyPreview,
            received: msg.receivedDateTime,
            isRead: msg.isRead,
            hasAttachments: msg.hasAttachments
        }));
    }

    async searchEmails(query, maxResults = 50) {
        await this.initialize();

        let request = this.graphClient
            .api(`/users/${this.userId}/messages`)
            .top(Math.min(maxResults, 1000))
            .select('id,subject,from,receivedDateTime,bodyPreview,isRead,hasAttachments');

        if (query && query.trim()) {
            request = request.search(`"${query.replace(/"/g, '\\"')}"`);
        } else {
            request = request.orderby('receivedDateTime desc');
        }

        const results = await request.get();

        return results.value.map(email => ({
            id: email.id,
            subject: email.subject,
            from: email.from?.emailAddress?.address,
            fromName: email.from?.emailAddress?.name,
            received: email.receivedDateTime,
            preview: email.bodyPreview?.substring(0, 500),
            isRead: email.isRead,
            hasAttachments: email.hasAttachments
        }));
    }

    async getCalendarEvents(days = 7) {
        await this.initialize();

        const startTime = new Date().toISOString();
        const endTime = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

        const events = await this.graphClient
            .api(`/users/${this.userId}/calendar/events`)
            .filter(`start/dateTime ge '${startTime}' and end/dateTime le '${endTime}'`)
            .select('subject,start,end,location,attendees')
            .get();

        return events.value.map(event => ({
            subject: event.subject,
            start: event.start?.dateTime,
            end: event.end?.dateTime,
            location: event.location?.displayName,
            attendees: event.attendees?.map(a => a.emailAddress?.address)
        }));
    }

    async sendEmail(to, subject, body) {
        await this.initialize();

        const message = {
            message: {
                subject: subject,
                body: {
                    contentType: 'Text',
                    content: body
                },
                toRecipients: [{
                    emailAddress: {
                        address: to
                    }
                }]
            }
        };

        await this.graphClient
            .api(`/users/${this.userId}/sendMail`)
            .post(message);

        return { success: true, message: 'Email sent successfully' };
    }

    // PHASE 1: EMAIL MANAGEMENT TOOLS

    async getEmailDetails(emailId) {
        await this.initialize();

        const email = await this.graphClient
            .api(`/users/${this.userId}/messages/${emailId}`)
            .select('id,subject,from,toRecipients,ccRecipients,receivedDateTime,sentDateTime,body,bodyPreview,importance,isRead,hasAttachments,categories,conversationId')
            .get();

        return {
            id: email.id,
            subject: email.subject,
            from: {
                address: email.from?.emailAddress?.address,
                name: email.from?.emailAddress?.name
            },
            to: email.toRecipients?.map(r => ({
                address: r.emailAddress?.address,
                name: r.emailAddress?.name
            })),
            cc: email.ccRecipients?.map(r => ({
                address: r.emailAddress?.address,
                name: r.emailAddress?.name
            })),
            received: email.receivedDateTime,
            sent: email.sentDateTime,
            bodyPreview: email.bodyPreview,
            bodyContent: email.body?.content,
            bodyType: email.body?.contentType,
            importance: email.importance,
            isRead: email.isRead,
            hasAttachments: email.hasAttachments,
            categories: email.categories,
            conversationId: email.conversationId
        };
    }

    async getEmailAttachments(emailId) {
        await this.initialize();

        const attachments = await this.graphClient
            .api(`/users/${this.userId}/messages/${emailId}/attachments`)
            .select('id,name,contentType,size,isInline,lastModifiedDateTime')
            .get();

        return attachments.value.map(att => ({
            id: att.id,
            name: att.name,
            contentType: att.contentType,
            size: att.size,
            sizeFormatted: `${(att.size / 1024).toFixed(2)} KB`,
            isInline: att.isInline,
            lastModified: att.lastModifiedDateTime
        }));
    }

    async downloadAttachment(emailId, attachmentId) {
        await this.initialize();

        const attachment = await this.graphClient
            .api(`/users/${this.userId}/messages/${emailId}/attachments/${attachmentId}`)
            .get();

        // Safety limit: 10MB
        const maxSize = 10 * 1024 * 1024;
        if (attachment.size > maxSize) {
            throw new Error(`Attachment size (${(attachment.size / 1024 / 1024).toFixed(2)} MB) exceeds 10MB limit`);
        }

        return {
            id: attachment.id,
            name: attachment.name,
            contentType: attachment.contentType,
            size: attachment.size,
            contentBytes: attachment.contentBytes,
            content: Buffer.from(attachment.contentBytes, 'base64').toString('utf-8')
        };
    }

    async sendEmailWithAttachments(to, subject, body, attachments = []) {
        await this.initialize();

        const message = {
            message: {
                subject: subject,
                body: {
                    contentType: 'HTML',
                    content: body
                },
                toRecipients: [{
                    emailAddress: {
                        address: to
                    }
                }],
                attachments: attachments.map(att => ({
                    '@odata.type': '#microsoft.graph.fileAttachment',
                    name: att.name,
                    contentType: att.contentType || 'application/octet-stream',
                    contentBytes: att.contentBytes
                }))
            }
        };

        await this.graphClient
            .api(`/users/${this.userId}/sendMail`)
            .post(message);

        return { success: true, message: `Email sent successfully with ${attachments.length} attachment(s)` };
    }

    async listMailFolders() {
        await this.initialize();

        const folders = await this.graphClient
            .api(`/users/${this.userId}/mailFolders`)
            .select('id,displayName,totalItemCount,unreadItemCount,childFolderCount')
            .get();

        return folders.value.map(folder => ({
            id: folder.id,
            name: folder.displayName,
            totalItems: folder.totalItemCount,
            unreadItems: folder.unreadItemCount,
            childFolders: folder.childFolderCount
        }));
    }

    async getFolderEmails(folderId, maxResults = 50) {
        await this.initialize();

        const messages = await this.graphClient
            .api(`/users/${this.userId}/mailFolders/${folderId}/messages`)
            .top(Math.min(maxResults, 1000))
            .select('id,subject,from,receivedDateTime,bodyPreview,isRead,hasAttachments')
            .orderby('receivedDateTime desc')
            .get();

        return messages.value.map(email => ({
            id: email.id,
            subject: email.subject,
            from: email.from?.emailAddress?.address,
            fromName: email.from?.emailAddress?.name,
            received: email.receivedDateTime,
            preview: email.bodyPreview?.substring(0, 500),
            isRead: email.isRead,
            hasAttachments: email.hasAttachments
        }));
    }

    async searchInFolder(folderId, query, maxResults = 50) {
        await this.initialize();

        let request = this.graphClient
            .api(`/users/${this.userId}/mailFolders/${folderId}/messages`)
            .top(Math.min(maxResults, 1000))
            .select('id,subject,from,receivedDateTime,bodyPreview,isRead,hasAttachments');

        if (query && query.trim()) {
            request = request.search(`"${query.replace(/"/g, '\\"')}"`);
        } else {
            request = request.orderby('receivedDateTime desc');
        }

        const results = await request.get();

        return results.value.map(email => ({
            id: email.id,
            subject: email.subject,
            from: email.from?.emailAddress?.address,
            fromName: email.from?.emailAddress?.name,
            received: email.receivedDateTime,
            preview: email.bodyPreview?.substring(0, 500),
            isRead: email.isRead,
            hasAttachments: email.hasAttachments
        }));
    }

    async moveEmail(emailId, destinationFolderId) {
        await this.initialize();

        const result = await this.graphClient
            .api(`/users/${this.userId}/messages/${emailId}/move`)
            .post({ destinationId: destinationFolderId });

        return {
            success: true,
            message: 'Email moved successfully',
            newEmailId: result.id
        };
    }

    async deleteEmail(emailId) {
        await this.initialize();

        await this.graphClient
            .api(`/users/${this.userId}/messages/${emailId}`)
            .delete();

        return { success: true, message: 'Email deleted successfully' };
    }

    async markAsRead(emailId, isRead = true) {
        await this.initialize();

        await this.graphClient
            .api(`/users/${this.userId}/messages/${emailId}`)
            .patch({ isRead: isRead });

        return { success: true, message: `Email marked as ${isRead ? 'read' : 'unread'}` };
    }

    async createDraft(to, subject, body, attachments = []) {
        await this.initialize();

        const draft = {
            subject: subject,
            body: {
                contentType: 'HTML',
                content: body
            },
            toRecipients: [{
                emailAddress: {
                    address: to
                }
            }]
        };

        if (attachments.length > 0) {
            draft.attachments = attachments.map(att => ({
                '@odata.type': '#microsoft.graph.fileAttachment',
                name: att.name,
                contentType: att.contentType || 'application/octet-stream',
                contentBytes: att.contentBytes
            }));
        }

        const result = await this.graphClient
            .api(`/users/${this.userId}/messages`)
            .post(draft);

        return {
            success: true,
            message: 'Draft created successfully',
            draftId: result.id
        };
    }

    async createInboxRule(ruleName, conditions, actions) {
        await this.initialize();

        const rule = {
            displayName: ruleName,
            sequence: 1,
            isEnabled: true,
            conditions: conditions,
            actions: actions
        };

        const result = await this.graphClient
            .api(`/users/${this.userId}/mailFolders/inbox/messageRules`)
            .post(rule);

        return {
            success: true,
            message: 'Inbox rule created successfully',
            ruleId: result.id,
            ruleName: result.displayName
        };
    }

    // PHASE 2: CALENDAR MANAGEMENT TOOLS

    async createCalendarEvent(subject, start, end, attendees = [], location = '', body = '') {
        await this.initialize();

        const event = {
            subject: subject,
            start: {
                dateTime: start,
                timeZone: 'UTC'
            },
            end: {
                dateTime: end,
                timeZone: 'UTC'
            },
            location: {
                displayName: location
            },
            body: {
                contentType: 'HTML',
                content: body
            },
            attendees: attendees.map(email => ({
                emailAddress: {
                    address: email
                },
                type: 'required'
            }))
        };

        const result = await this.graphClient
            .api(`/users/${this.userId}/calendar/events`)
            .post(event);

        return {
            success: true,
            message: 'Calendar event created successfully',
            eventId: result.id,
            subject: result.subject,
            start: result.start?.dateTime,
            end: result.end?.dateTime
        };
    }

    async updateCalendarEvent(eventId, updates) {
        await this.initialize();

        const event = {};

        if (updates.subject) event.subject = updates.subject;
        if (updates.start) event.start = { dateTime: updates.start, timeZone: 'UTC' };
        if (updates.end) event.end = { dateTime: updates.end, timeZone: 'UTC' };
        if (updates.location) event.location = { displayName: updates.location };
        if (updates.body) event.body = { contentType: 'HTML', content: updates.body };
        if (updates.attendees) {
            event.attendees = updates.attendees.map(email => ({
                emailAddress: { address: email },
                type: 'required'
            }));
        }

        const result = await this.graphClient
            .api(`/users/${this.userId}/calendar/events/${eventId}`)
            .patch(event);

        return {
            success: true,
            message: 'Calendar event updated successfully',
            eventId: result.id,
            subject: result.subject
        };
    }

    async deleteCalendarEvent(eventId) {
        await this.initialize();

        await this.graphClient
            .api(`/users/${this.userId}/calendar/events/${eventId}`)
            .delete();

        return { success: true, message: 'Calendar event deleted successfully' };
    }

    async getEventDetails(eventId) {
        await this.initialize();

        const event = await this.graphClient
            .api(`/users/${this.userId}/calendar/events/${eventId}`)
            .select('id,subject,start,end,location,attendees,body,bodyPreview,organizer,isAllDay,recurrence,categories')
            .get();

        return {
            id: event.id,
            subject: event.subject,
            start: event.start,
            end: event.end,
            location: event.location?.displayName,
            attendees: event.attendees?.map(a => ({
                name: a.emailAddress?.name,
                email: a.emailAddress?.address,
                response: a.status?.response
            })),
            organizer: {
                name: event.organizer?.emailAddress?.name,
                email: event.organizer?.emailAddress?.address
            },
            body: event.body?.content,
            bodyPreview: event.bodyPreview,
            isAllDay: event.isAllDay,
            recurrence: event.recurrence,
            categories: event.categories
        };
    }

    async findMeetingTimes(attendees, duration = 60, startTime, endTime) {
        await this.initialize();

        const request = {
            attendees: attendees.map(email => ({
                emailAddress: { address: email },
                type: 'required'
            })),
            timeConstraint: {
                timeslots: [{
                    start: { dateTime: startTime, timeZone: 'UTC' },
                    end: { dateTime: endTime, timeZone: 'UTC' }
                }]
            },
            meetingDuration: `PT${duration}M`,
            returnSuggestionReasons: true
        };

        const result = await this.graphClient
            .api(`/users/${this.userId}/findMeetingTimes`)
            .post(request);

        return {
            suggestions: result.meetingTimeSuggestions?.map(s => ({
                start: s.meetingTimeSlot?.start,
                end: s.meetingTimeSlot?.end,
                confidence: s.confidence,
                organizerAvailability: s.organizerAvailability,
                attendeeAvailability: s.attendeeAvailability
            })),
            emptySuggestionsReason: result.emptySuggestionsReason
        };
    }

    async getFreeBusySchedule(attendees, startTime, endTime) {
        await this.initialize();

        const request = {
            schedules: attendees,
            startTime: { dateTime: startTime, timeZone: 'UTC' },
            endTime: { dateTime: endTime, timeZone: 'UTC' },
            availabilityViewInterval: 30
        };

        const result = await this.graphClient
            .api(`/users/${this.userId}/calendar/getSchedule`)
            .post(request);

        return result.value?.map(schedule => ({
            email: schedule.scheduleId,
            availability: schedule.availabilityView,
            scheduleItems: schedule.scheduleItems?.map(item => ({
                subject: item.subject,
                start: item.start,
                end: item.end,
                status: item.status
            }))
        }));
    }

    async getCalendarView(startDateTime, endDateTime) {
        await this.initialize();

        const events = await this.graphClient
            .api(`/users/${this.userId}/calendar/calendarView`)
            .query({
                startDateTime: startDateTime,
                endDateTime: endDateTime
            })
            .select('id,subject,start,end,location,attendees,organizer')
            .get();

        return events.value.map(event => ({
            id: event.id,
            subject: event.subject,
            start: event.start?.dateTime,
            end: event.end?.dateTime,
            location: event.location?.displayName,
            attendees: event.attendees?.map(a => a.emailAddress?.address),
            organizer: event.organizer?.emailAddress?.address
        }));
    }

    async listCalendars() {
        await this.initialize();

        const calendars = await this.graphClient
            .api(`/users/${this.userId}/calendars`)
            .select('id,name,color,isDefaultCalendar,canEdit,canShare,owner')
            .get();

        return calendars.value.map(cal => ({
            id: cal.id,
            name: cal.name,
            color: cal.color,
            isDefault: cal.isDefaultCalendar,
            canEdit: cal.canEdit,
            canShare: cal.canShare,
            owner: cal.owner?.name
        }));
    }

    // PHASE 3: FILE OPERATIONS TOOLS

    async listDriveItems(path = '', orderBy = 'name', maxResults = 100) {
        await this.initialize();

        const endpoint = path
            ? `/users/${this.userId}/drive/root:/${path}:/children`
            : `/users/${this.userId}/drive/root/children`;

        const items = await this.graphClient
            .api(endpoint)
            .top(Math.min(maxResults, 1000))
            .orderby(orderBy)
            .select('id,name,size,createdDateTime,lastModifiedDateTime,folder,file,webUrl')
            .get();

        return items.value.map(item => ({
            id: item.id,
            name: item.name,
            size: item.size,
            sizeFormatted: item.size ? `${(item.size / 1024).toFixed(2)} KB` : 'N/A',
            created: item.createdDateTime,
            modified: item.lastModifiedDateTime,
            isFolder: !!item.folder,
            mimeType: item.file?.mimeType,
            webUrl: item.webUrl
        }));
    }

    async searchFiles(query) {
        await this.initialize();

        const results = await this.graphClient
            .api(`/users/${this.userId}/drive/root/search(q='${query.replace(/'/g, "''")}')`)
            .select('id,name,size,createdDateTime,lastModifiedDateTime,folder,file,webUrl,parentReference')
            .top(100)
            .get();

        return results.value.map(item => ({
            id: item.id,
            name: item.name,
            size: item.size,
            sizeFormatted: item.size ? `${(item.size / 1024).toFixed(2)} KB` : 'N/A',
            path: item.parentReference?.path,
            created: item.createdDateTime,
            modified: item.lastModifiedDateTime,
            isFolder: !!item.folder,
            mimeType: item.file?.mimeType,
            webUrl: item.webUrl
        }));
    }

    async getFileContent(fileId) {
        await this.initialize();

        // Get file metadata first to check size
        const metadata = await this.graphClient
            .api(`/users/${this.userId}/drive/items/${fileId}`)
            .get();

        // Safety limit: 10MB
        const maxSize = 10 * 1024 * 1024;
        if (metadata.size > maxSize) {
            throw new Error(`File size (${(metadata.size / 1024 / 1024).toFixed(2)} MB) exceeds 10MB limit`);
        }

        // Download file content
        const content = await this.graphClient
            .api(`/users/${this.userId}/drive/items/${fileId}/content`)
            .get();

        return {
            id: metadata.id,
            name: metadata.name,
            size: metadata.size,
            mimeType: metadata.file?.mimeType,
            content: content.toString('base64'),
            downloadUrl: metadata['@microsoft.graph.downloadUrl']
        };
    }

    async getFileMetadata(fileId) {
        await this.initialize();

        const file = await this.graphClient
            .api(`/users/${this.userId}/drive/items/${fileId}`)
            .select('id,name,size,createdDateTime,lastModifiedDateTime,file,folder,webUrl,parentReference,createdBy,lastModifiedBy')
            .get();

        return {
            id: file.id,
            name: file.name,
            size: file.size,
            sizeFormatted: file.size ? `${(file.size / 1024).toFixed(2)} KB` : 'N/A',
            created: file.createdDateTime,
            modified: file.lastModifiedDateTime,
            createdBy: file.createdBy?.user?.displayName,
            modifiedBy: file.lastModifiedBy?.user?.displayName,
            path: file.parentReference?.path,
            isFolder: !!file.folder,
            mimeType: file.file?.mimeType,
            webUrl: file.webUrl
        };
    }

    async uploadFile(path, fileName, contentBytes) {
        await this.initialize();

        const buffer = Buffer.from(contentBytes, 'base64');

        // For files under 4MB, use simple upload
        if (buffer.length < 4 * 1024 * 1024) {
            const result = await this.graphClient
                .api(`/users/${this.userId}/drive/root:/${path}/${fileName}:/content`)
                .put(buffer);

            return {
                success: true,
                message: 'File uploaded successfully',
                fileId: result.id,
                name: result.name,
                size: result.size,
                webUrl: result.webUrl
            };
        } else {
            throw new Error('Files over 4MB require upload session (not yet implemented)');
        }
    }

    async createFolder(path, folderName) {
        await this.initialize();

        const folder = {
            name: folderName,
            folder: {},
            '@microsoft.graph.conflictBehavior': 'fail'
        };

        const endpoint = path
            ? `/users/${this.userId}/drive/root:/${path}:/children`
            : `/users/${this.userId}/drive/root/children`;

        const result = await this.graphClient
            .api(endpoint)
            .post(folder);

        return {
            success: true,
            message: 'Folder created successfully',
            folderId: result.id,
            name: result.name,
            webUrl: result.webUrl
        };
    }

    async moveFile(itemId, destinationPath) {
        await this.initialize();

        // Get destination folder ID
        const destination = await this.graphClient
            .api(`/users/${this.userId}/drive/root:/${destinationPath}`)
            .select('id')
            .get();

        const result = await this.graphClient
            .api(`/users/${this.userId}/drive/items/${itemId}`)
            .patch({
                parentReference: {
                    id: destination.id
                }
            });

        return {
            success: true,
            message: 'File moved successfully',
            itemId: result.id,
            name: result.name,
            newPath: result.parentReference?.path
        };
    }

    async shareFile(itemId, type = 'view', scope = 'anonymous') {
        await this.initialize();

        const permission = {
            type: type, // view or edit
            scope: scope // anonymous, organization
        };

        const result = await this.graphClient
            .api(`/users/${this.userId}/drive/items/${itemId}/createLink`)
            .post(permission);

        return {
            success: true,
            message: 'Sharing link created successfully',
            link: result.link?.webUrl,
            type: result.link?.type,
            scope: result.link?.scope,
            expiresAt: result.expirationDateTime
        };
    }

    // PHASE 4: CONTACTS MANAGEMENT TOOLS

    async listContacts(maxResults = 100) {
        await this.initialize();

        const contacts = await this.graphClient
            .api(`/users/${this.userId}/contacts`)
            .top(Math.min(maxResults, 1000))
            .select('id,displayName,emailAddresses,mobilePhone,businessPhones,companyName,jobTitle')
            .get();

        return contacts.value.map(contact => ({
            id: contact.id,
            name: contact.displayName,
            emails: contact.emailAddresses?.map(e => e.address),
            mobilePhone: contact.mobilePhone,
            businessPhones: contact.businessPhones,
            company: contact.companyName,
            jobTitle: contact.jobTitle
        }));
    }

    async searchContacts(query) {
        await this.initialize();

        const contacts = await this.graphClient
            .api(`/users/${this.userId}/contacts`)
            .search(`"${query.replace(/"/g, '\\"')}"`)
            .select('id,displayName,emailAddresses,mobilePhone,businessPhones,companyName,jobTitle')
            .get();

        return contacts.value.map(contact => ({
            id: contact.id,
            name: contact.displayName,
            emails: contact.emailAddresses?.map(e => e.address),
            mobilePhone: contact.mobilePhone,
            businessPhones: contact.businessPhones,
            company: contact.companyName,
            jobTitle: contact.jobTitle
        }));
    }

    async createContact(displayName, emailAddress, mobilePhone = '', companyName = '', jobTitle = '') {
        await this.initialize();

        const contact = {
            displayName: displayName,
            emailAddresses: emailAddress ? [{ address: emailAddress, name: displayName }] : [],
            mobilePhone: mobilePhone,
            companyName: companyName,
            jobTitle: jobTitle
        };

        const result = await this.graphClient
            .api(`/users/${this.userId}/contacts`)
            .post(contact);

        return {
            success: true,
            message: 'Contact created successfully',
            contactId: result.id,
            name: result.displayName
        };
    }

    async updateContact(contactId, updates) {
        await this.initialize();

        const contact = {};

        if (updates.displayName) contact.displayName = updates.displayName;
        if (updates.emailAddress) contact.emailAddresses = [{ address: updates.emailAddress }];
        if (updates.mobilePhone) contact.mobilePhone = updates.mobilePhone;
        if (updates.companyName) contact.companyName = updates.companyName;
        if (updates.jobTitle) contact.jobTitle = updates.jobTitle;

        const result = await this.graphClient
            .api(`/users/${this.userId}/contacts/${contactId}`)
            .patch(contact);

        return {
            success: true,
            message: 'Contact updated successfully',
            contactId: result.id,
            name: result.displayName
        };
    }

    // PHASE 5: TEAMS INTEGRATION TOOLS

    async listTeams() {
        await this.initialize();

        const teams = await this.graphClient
            .api(`/users/${this.userId}/joinedTeams`)
            .select('id,displayName,description')
            .get();

        return teams.value.map(team => ({
            id: team.id,
            name: team.displayName,
            description: team.description
        }));
    }

    async listTeamChannels(teamId) {
        await this.initialize();

        const channels = await this.graphClient
            .api(`/teams/${teamId}/channels`)
            .select('id,displayName,description,membershipType')
            .get();

        return channels.value.map(channel => ({
            id: channel.id,
            name: channel.displayName,
            description: channel.description,
            type: channel.membershipType
        }));
    }

    async sendChannelMessage(teamId, channelId, message) {
        await this.initialize();

        const chatMessage = {
            body: {
                content: message
            }
        };

        const result = await this.graphClient
            .api(`/teams/${teamId}/channels/${channelId}/messages`)
            .post(chatMessage);

        return {
            success: true,
            message: 'Message sent to channel successfully',
            messageId: result.id,
            createdAt: result.createdDateTime
        };
    }

    async getChannelMessages(teamId, channelId, maxResults = 50) {
        await this.initialize();

        const messages = await this.graphClient
            .api(`/teams/${teamId}/channels/${channelId}/messages`)
            .top(Math.min(maxResults, 50))
            .select('id,createdDateTime,from,body')
            .get();

        return messages.value.map(msg => ({
            id: msg.id,
            from: msg.from?.user?.displayName,
            content: msg.body?.content,
            created: msg.createdDateTime
        }));
    }

    async sendChatMessage(chatId, message) {
        await this.initialize();

        const chatMessage = {
            body: {
                content: message
            }
        };

        const result = await this.graphClient
            .api(`/chats/${chatId}/messages`)
            .post(chatMessage);

        return {
            success: true,
            message: 'Chat message sent successfully',
            messageId: result.id,
            createdAt: result.createdDateTime
        };
    }

    // PHASE 6: TASKS & TO-DO TOOLS

    async listTodoLists() {
        await this.initialize();

        const lists = await this.graphClient
            .api(`/users/${this.userId}/todo/lists`)
            .select('id,displayName,isOwner,isShared')
            .get();

        return lists.value.map(list => ({
            id: list.id,
            name: list.displayName,
            isOwner: list.isOwner,
            isShared: list.isShared
        }));
    }

    async listTasks(listId, maxResults = 100) {
        await this.initialize();

        const tasks = await this.graphClient
            .api(`/users/${this.userId}/todo/lists/${listId}/tasks`)
            .top(Math.min(maxResults, 1000))
            .select('id,title,status,importance,createdDateTime,completedDateTime,dueDateTime')
            .get();

        return tasks.value.map(task => ({
            id: task.id,
            title: task.title,
            status: task.status,
            importance: task.importance,
            created: task.createdDateTime,
            completed: task.completedDateTime,
            due: task.dueDateTime?.dateTime
        }));
    }

    async createTask(listId, title, dueDateTime = null, importance = 'normal') {
        await this.initialize();

        const task = {
            title: title,
            importance: importance,
            status: 'notStarted'
        };

        if (dueDateTime) {
            task.dueDateTime = {
                dateTime: dueDateTime,
                timeZone: 'UTC'
            };
        }

        const result = await this.graphClient
            .api(`/users/${this.userId}/todo/lists/${listId}/tasks`)
            .post(task);

        return {
            success: true,
            message: 'Task created successfully',
            taskId: result.id,
            title: result.title
        };
    }

    async updateTask(listId, taskId, updates) {
        await this.initialize();

        const task = {};

        if (updates.title) task.title = updates.title;
        if (updates.status) task.status = updates.status;
        if (updates.importance) task.importance = updates.importance;
        if (updates.dueDateTime) {
            task.dueDateTime = {
                dateTime: updates.dueDateTime,
                timeZone: 'UTC'
            };
        }

        const result = await this.graphClient
            .api(`/users/${this.userId}/todo/lists/${listId}/tasks/${taskId}`)
            .patch(task);

        return {
            success: true,
            message: 'Task updated successfully',
            taskId: result.id,
            title: result.title,
            status: result.status
        };
    }
}

// Initialize Office 365 client
const office365 = new Office365Client();

// Create MCP server
const server = new McpServer({
    name: 'office365',
    version: '1.0.0'
});

// Register tools
server.tool(
    'get_recent_emails',
    'Get recent emails from Office 365',
    {
        count: z.number().optional().describe('Number of emails to retrieve (default: 10)')
    },
    async ({ count }) => {
        try {
            const emails = await office365.getRecentEmails(count || 10);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(emails, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'search_emails',
    'Search emails with optional text query',
    {
        query: z.string().optional().describe('Text to search for in emails'),
        maxResults: z.number().optional().describe('Maximum number of results (default: 50)')
    },
    async ({ query, maxResults }) => {
        try {
            const results = await office365.searchEmails(query || '', maxResults || 50);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(results, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'get_calendar_events',
    'Get upcoming calendar events',
    {
        days: z.number().optional().describe('Number of days ahead to look (default: 7)')
    },
    async ({ days }) => {
        try {
            const events = await office365.getCalendarEvents(days || 7);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(events, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'send_email',
    'Send an email via Office 365',
    {
        to: z.string().describe('Recipient email address'),
        subject: z.string().describe('Email subject'),
        body: z.string().describe('Email body content')
    },
    async ({ to, subject, body }) => {
        try {
            const result = await office365.sendEmail(to, subject, body);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

// PHASE 1: EMAIL MANAGEMENT TOOLS

server.tool(
    'get_email_details',
    'Get complete email details including full body, recipients, and metadata',
    {
        emailId: z.string().describe('Email message ID')
    },
    async ({ emailId }) => {
        try {
            const details = await office365.getEmailDetails(emailId);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(details, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'get_email_attachments',
    'List all attachments for a specific email',
    {
        emailId: z.string().describe('Email message ID')
    },
    async ({ emailId }) => {
        try {
            const attachments = await office365.getEmailAttachments(emailId);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(attachments, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'download_attachment',
    'Download a specific email attachment (max 10MB)',
    {
        emailId: z.string().describe('Email message ID'),
        attachmentId: z.string().describe('Attachment ID')
    },
    async ({ emailId, attachmentId }) => {
        try {
            const attachment = await office365.downloadAttachment(emailId, attachmentId);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(attachment, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'send_email_with_attachments',
    'Send email with file attachments',
    {
        to: z.string().describe('Recipient email address'),
        subject: z.string().describe('Email subject'),
        body: z.string().describe('Email body content (HTML supported)'),
        attachments: z.array(z.object({
            name: z.string(),
            contentType: z.string().optional(),
            contentBytes: z.string().describe('Base64 encoded file content')
        })).optional().describe('Array of attachment objects')
    },
    async ({ to, subject, body, attachments }) => {
        try {
            const result = await office365.sendEmailWithAttachments(to, subject, body, attachments || []);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'list_mail_folders',
    'Get all mail folders (Inbox, Sent Items, Archive, etc.)',
    {},
    async () => {
        try {
            const folders = await office365.listMailFolders();
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(folders, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'get_folder_emails',
    'Get emails from a specific folder (e.g., Sent Items, Archive)',
    {
        folderId: z.string().describe('Mail folder ID'),
        maxResults: z.number().optional().describe('Maximum number of results (default: 50)')
    },
    async ({ folderId, maxResults }) => {
        try {
            const emails = await office365.getFolderEmails(folderId, maxResults || 50);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(emails, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'search_in_folder',
    'Search emails within a specific folder',
    {
        folderId: z.string().describe('Mail folder ID'),
        query: z.string().optional().describe('Search query'),
        maxResults: z.number().optional().describe('Maximum number of results (default: 50)')
    },
    async ({ folderId, query, maxResults }) => {
        try {
            const results = await office365.searchInFolder(folderId, query || '', maxResults || 50);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(results, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'move_email',
    'Move an email to a different folder',
    {
        emailId: z.string().describe('Email message ID'),
        destinationFolderId: z.string().describe('Destination folder ID')
    },
    async ({ emailId, destinationFolderId }) => {
        try {
            const result = await office365.moveEmail(emailId, destinationFolderId);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'delete_email',
    'Delete an email',
    {
        emailId: z.string().describe('Email message ID')
    },
    async ({ emailId }) => {
        try {
            const result = await office365.deleteEmail(emailId);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'mark_as_read',
    'Mark email as read or unread',
    {
        emailId: z.string().describe('Email message ID'),
        isRead: z.boolean().optional().describe('Mark as read (true) or unread (false). Default: true')
    },
    async ({ emailId, isRead }) => {
        try {
            const result = await office365.markAsRead(emailId, isRead !== false);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'create_draft',
    'Create an email draft',
    {
        to: z.string().describe('Recipient email address'),
        subject: z.string().describe('Email subject'),
        body: z.string().describe('Email body content (HTML supported)'),
        attachments: z.array(z.object({
            name: z.string(),
            contentType: z.string().optional(),
            contentBytes: z.string().describe('Base64 encoded file content')
        })).optional().describe('Array of attachment objects')
    },
    async ({ to, subject, body, attachments }) => {
        try {
            const result = await office365.createDraft(to, subject, body, attachments || []);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'create_inbox_rule',
    'Create an automated inbox rule for email organization',
    {
        ruleName: z.string().describe('Name of the rule'),
        conditions: z.object({}).passthrough().describe('Rule conditions (e.g., {fromAddresses: [{emailAddress: {address: "test@example.com"}}]})'),
        actions: z.object({}).passthrough().describe('Rule actions (e.g., {moveToFolder: "folderId"})')
    },
    async ({ ruleName, conditions, actions }) => {
        try {
            const result = await office365.createInboxRule(ruleName, conditions, actions);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

// PHASE 2: CALENDAR MANAGEMENT TOOLS

server.tool(
    'create_calendar_event',
    'Create a new calendar event',
    {
        subject: z.string().describe('Event subject/title'),
        start: z.string().describe('Start date/time (ISO 8601 format, e.g., "2025-10-30T14:00:00")'),
        end: z.string().describe('End date/time (ISO 8601 format)'),
        attendees: z.array(z.string()).optional().describe('Array of attendee email addresses'),
        location: z.string().optional().describe('Event location'),
        body: z.string().optional().describe('Event description/body')
    },
    async ({ subject, start, end, attendees, location, body }) => {
        try {
            const result = await office365.createCalendarEvent(subject, start, end, attendees || [], location || '', body || '');
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'update_calendar_event',
    'Update an existing calendar event',
    {
        eventId: z.string().describe('Calendar event ID'),
        updates: z.object({
            subject: z.string().optional(),
            start: z.string().optional().describe('ISO 8601 format'),
            end: z.string().optional().describe('ISO 8601 format'),
            location: z.string().optional(),
            body: z.string().optional(),
            attendees: z.array(z.string()).optional()
        }).describe('Fields to update')
    },
    async ({ eventId, updates }) => {
        try {
            const result = await office365.updateCalendarEvent(eventId, updates);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'delete_calendar_event',
    'Delete a calendar event',
    {
        eventId: z.string().describe('Calendar event ID')
    },
    async ({ eventId }) => {
        try {
            const result = await office365.deleteCalendarEvent(eventId);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'get_event_details',
    'Get complete details for a specific calendar event',
    {
        eventId: z.string().describe('Calendar event ID')
    },
    async ({ eventId }) => {
        try {
            const details = await office365.getEventDetails(eventId);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(details, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'find_meeting_times',
    'Find optimal meeting times based on attendee availability',
    {
        attendees: z.array(z.string()).describe('Array of attendee email addresses'),
        duration: z.number().optional().describe('Meeting duration in minutes (default: 60)'),
        startTime: z.string().describe('Search window start (ISO 8601)'),
        endTime: z.string().describe('Search window end (ISO 8601)')
    },
    async ({ attendees, duration, startTime, endTime }) => {
        try {
            const result = await office365.findMeetingTimes(attendees, duration || 60, startTime, endTime);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'get_free_busy_schedule',
    'Get free/busy schedule for attendees',
    {
        attendees: z.array(z.string()).describe('Array of attendee email addresses'),
        startTime: z.string().describe('Schedule start time (ISO 8601)'),
        endTime: z.string().describe('Schedule end time (ISO 8601)')
    },
    async ({ attendees, startTime, endTime }) => {
        try {
            const result = await office365.getFreeBusySchedule(attendees, startTime, endTime);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'get_calendar_view',
    'Get calendar events in a specific date range',
    {
        startDateTime: z.string().describe('Start date/time (ISO 8601)'),
        endDateTime: z.string().describe('End date/time (ISO 8601)')
    },
    async ({ startDateTime, endDateTime }) => {
        try {
            const events = await office365.getCalendarView(startDateTime, endDateTime);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(events, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'list_calendars',
    'Get all calendars for the user',
    {},
    async () => {
        try {
            const calendars = await office365.listCalendars();
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(calendars, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

// PHASE 3: FILE OPERATIONS TOOLS

server.tool(
    'list_drive_items',
    'List files and folders in OneDrive',
    {
        path: z.string().optional().describe('Folder path (empty for root)'),
        orderBy: z.string().optional().describe('Sort order: name, size, lastModifiedDateTime (default: name)'),
        maxResults: z.number().optional().describe('Maximum results (default: 100)')
    },
    async ({ path, orderBy, maxResults }) => {
        try {
            const items = await office365.listDriveItems(path || '', orderBy || 'name', maxResults || 100);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(items, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'search_files',
    'Search for files and folders in OneDrive',
    {
        query: z.string().describe('Search query')
    },
    async ({ query }) => {
        try {
            const results = await office365.searchFiles(query);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(results, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'get_file_content',
    'Download file content from OneDrive (max 10MB)',
    {
        fileId: z.string().describe('File ID')
    },
    async ({ fileId }) => {
        try {
            const content = await office365.getFileContent(fileId);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(content, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'get_file_metadata',
    'Get file metadata without downloading content',
    {
        fileId: z.string().describe('File ID')
    },
    async ({ fileId }) => {
        try {
            const metadata = await office365.getFileMetadata(fileId);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(metadata, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'upload_file',
    'Upload a file to OneDrive (max 4MB)',
    {
        path: z.string().describe('Destination path (folder)'),
        fileName: z.string().describe('File name'),
        contentBytes: z.string().describe('File content in base64 encoding')
    },
    async ({ path, fileName, contentBytes }) => {
        try {
            const result = await office365.uploadFile(path, fileName, contentBytes);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'create_folder',
    'Create a new folder in OneDrive',
    {
        path: z.string().optional().describe('Parent folder path (empty for root)'),
        folderName: z.string().describe('New folder name')
    },
    async ({ path, folderName }) => {
        try {
            const result = await office365.createFolder(path || '', folderName);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'move_file',
    'Move a file or folder to a different location',
    {
        itemId: z.string().describe('File or folder ID'),
        destinationPath: z.string().describe('Destination folder path')
    },
    async ({ itemId, destinationPath }) => {
        try {
            const result = await office365.moveFile(itemId, destinationPath);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'share_file',
    'Create a sharing link for a file or folder',
    {
        itemId: z.string().describe('File or folder ID'),
        type: z.enum(['view', 'edit']).optional().describe('Permission type (default: view)'),
        scope: z.enum(['anonymous', 'organization']).optional().describe('Sharing scope (default: anonymous)')
    },
    async ({ itemId, type, scope }) => {
        try {
            const result = await office365.shareFile(itemId, type || 'view', scope || 'anonymous');
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

// PHASE 4: CONTACTS MANAGEMENT TOOLS

server.tool(
    'list_contacts',
    'Get all contacts',
    {
        maxResults: z.number().optional().describe('Maximum results (default: 100)')
    },
    async ({ maxResults }) => {
        try {
            const contacts = await office365.listContacts(maxResults || 100);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(contacts, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'search_contacts',
    'Search contacts by name, email, or company',
    {
        query: z.string().describe('Search query')
    },
    async ({ query }) => {
        try {
            const contacts = await office365.searchContacts(query);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(contacts, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'create_contact',
    'Create a new contact',
    {
        displayName: z.string().describe('Contact display name'),
        emailAddress: z.string().describe('Email address'),
        mobilePhone: z.string().optional().describe('Mobile phone number'),
        companyName: z.string().optional().describe('Company name'),
        jobTitle: z.string().optional().describe('Job title')
    },
    async ({ displayName, emailAddress, mobilePhone, companyName, jobTitle }) => {
        try {
            const result = await office365.createContact(displayName, emailAddress, mobilePhone || '', companyName || '', jobTitle || '');
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'update_contact',
    'Update an existing contact',
    {
        contactId: z.string().describe('Contact ID'),
        updates: z.object({
            displayName: z.string().optional(),
            emailAddress: z.string().optional(),
            mobilePhone: z.string().optional(),
            companyName: z.string().optional(),
            jobTitle: z.string().optional()
        }).describe('Fields to update')
    },
    async ({ contactId, updates }) => {
        try {
            const result = await office365.updateContact(contactId, updates);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

// PHASE 5: TEAMS INTEGRATION TOOLS

server.tool(
    'list_teams',
    'Get all teams the user is a member of',
    {},
    async () => {
        try {
            const teams = await office365.listTeams();
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(teams, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'list_team_channels',
    'Get all channels in a specific team',
    {
        teamId: z.string().describe('Team ID')
    },
    async ({ teamId }) => {
        try {
            const channels = await office365.listTeamChannels(teamId);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(channels, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'send_channel_message',
    'Send a message to a Teams channel',
    {
        teamId: z.string().describe('Team ID'),
        channelId: z.string().describe('Channel ID'),
        message: z.string().describe('Message content')
    },
    async ({ teamId, channelId, message }) => {
        try {
            const result = await office365.sendChannelMessage(teamId, channelId, message);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'get_channel_messages',
    'Get recent messages from a Teams channel',
    {
        teamId: z.string().describe('Team ID'),
        channelId: z.string().describe('Channel ID'),
        maxResults: z.number().optional().describe('Maximum results (default: 50, max: 50)')
    },
    async ({ teamId, channelId, maxResults }) => {
        try {
            const messages = await office365.getChannelMessages(teamId, channelId, maxResults || 50);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(messages, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'send_chat_message',
    'Send a direct chat message',
    {
        chatId: z.string().describe('Chat ID'),
        message: z.string().describe('Message content')
    },
    async ({ chatId, message }) => {
        try {
            const result = await office365.sendChatMessage(chatId, message);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

// PHASE 6: TASKS & TO-DO TOOLS

server.tool(
    'list_todo_lists',
    'Get all To-Do task lists',
    {},
    async () => {
        try {
            const lists = await office365.listTodoLists();
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(lists, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'list_tasks',
    'Get tasks from a specific To-Do list',
    {
        listId: z.string().describe('Task list ID'),
        maxResults: z.number().optional().describe('Maximum results (default: 100)')
    },
    async ({ listId, maxResults }) => {
        try {
            const tasks = await office365.listTasks(listId, maxResults || 100);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(tasks, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'create_task',
    'Create a new task in a To-Do list',
    {
        listId: z.string().describe('Task list ID'),
        title: z.string().describe('Task title'),
        dueDateTime: z.string().optional().describe('Due date/time (ISO 8601 format)'),
        importance: z.enum(['low', 'normal', 'high']).optional().describe('Task importance (default: normal)')
    },
    async ({ listId, title, dueDateTime, importance }) => {
        try {
            const result = await office365.createTask(listId, title, dueDateTime || null, importance || 'normal');
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

server.tool(
    'update_task',
    'Update an existing task',
    {
        listId: z.string().describe('Task list ID'),
        taskId: z.string().describe('Task ID'),
        updates: z.object({
            title: z.string().optional(),
            status: z.enum(['notStarted', 'inProgress', 'completed', 'waitingOnOthers', 'deferred']).optional(),
            importance: z.enum(['low', 'normal', 'high']).optional(),
            dueDateTime: z.string().optional().describe('ISO 8601 format')
        }).describe('Fields to update')
    },
    async ({ listId, taskId, updates }) => {
        try {
            const result = await office365.updateTask(listId, taskId, updates);
            return {
                content: [{
                    type: 'text',
                    text: JSON.stringify(result, null, 2)
                }]
            };
        } catch (error) {
            return {
                content: [{
                    type: 'text',
                    text: `Error: ${error.message}`
                }],
                isError: true
            };
        }
    }
);

// Start server
async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
}

main().catch(console.error);
