#!/usr/bin/env node

const { ConfidentialClientApplication } = require('@azure/msal-node');
const { Client } = require('@microsoft/microsoft-graph-client');

// Load environment variables
require('dotenv').config();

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

class SimpleOffice365MCP {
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
        const clientCredentialRequest = {
            scopes: ['https://graph.microsoft.com/.default'],
        };

        const response = await this.cca.acquireTokenByClientCredential(clientCredentialRequest);
        
        const authProvider = {
            getAccessToken: async () => response.accessToken
        };
        
        this.graphClient = Client.initWithMiddleware({ authProvider });
        return true;
    }

    async getRecentEmails(count = 10) {
        if (!this.graphClient) await this.initialize();
        
        const result = await this.graphClient
            .api(`/users/${this.userId}/messages`)
            .top(count)
            .select('subject,from,receivedDateTime,bodyPreview,isRead')
            .orderby('receivedDateTime desc')
            .get();
            
        return result.value.map(msg => ({
            subject: msg.subject,
            from: msg.from?.emailAddress?.address,
            preview: msg.bodyPreview,
            received: msg.receivedDateTime,
            isRead: msg.isRead
        }));
    }
}

const server = new SimpleOffice365MCP();

// Handle MCP protocol
process.stdin.setEncoding('utf8');
process.stdin.on('readable', async () => {
    const chunk = process.stdin.read();
    if (chunk !== null) {
        try {
            const request = JSON.parse(chunk);
            let response = {};

            if (request.method === 'initialize') {
                response = {
                    jsonrpc: "2.0",
                    id: request.id,
                    result: {
                        protocolVersion: "2024-11-05",
                        capabilities: {
                            tools: {}
                        },
                        serverInfo: {
                            name: "office365",
                            version: "1.0.0"
                        }
                    }
                };
            } else if (request.method === 'tools/list') {
                response = {
                    jsonrpc: "2.0",
                    id: request.id,
                    result: {
                        tools: [
                            {
                                name: "get_recent_emails",
                                description: "Get recent emails from Office 365",
                                inputSchema: {
                                    type: "object",
                                    properties: {
                                        count: { type: "integer", description: "Number of emails (default: 10)" }
                                    }
                                }
                            }
                        ]
                    }
                };
            } else if (request.method === 'tools/call') {
                const toolName = request.params.name;
                if (toolName === 'get_recent_emails') {
                    try {
                        const count = request.params.arguments?.count || 10;
                        const emails = await server.getRecentEmails(count);
                        response = {
                            jsonrpc: "2.0",
                            id: request.id,
                            result: {
                                content: [{
                                    type: "text",
                                    text: JSON.stringify(emails, null, 2)
                                }]
                            }
                        };
                    } catch (error) {
                        response = {
                            jsonrpc: "2.0",
                            id: request.id,
                            error: {
                                code: -32603,
                                message: error.message
                            }
                        };
                    }
                } else {
                    response = {
                        jsonrpc: "2.0",
                        id: request.id,
                        error: {
                            code: -32601,
                            message: `Unknown tool: ${toolName}`
                        }
                    };
                }
            } else {
                response = {
                    jsonrpc: "2.0",
                    id: request.id,
                    error: {
                        code: -32601,
                        message: `Unknown method: ${request.method}`
                    }
                };
            }

            process.stdout.write(JSON.stringify(response) + '\n');
        } catch (error) {
            const errorResponse = {
                jsonrpc: "2.0",
                id: null,
                error: {
                    code: -32700,
                    message: "Parse error"
                }
            };
            process.stdout.write(JSON.stringify(errorResponse) + '\n');
        }
    }
});

console.error('Simple Office 365 MCP Server started');