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

async function testBasicAccess() {
    console.log('🔍 Testing basic Microsoft Graph access...');
    
    try {
        // Initialize MSAL
        const cca = new ConfidentialClientApplication(clientConfig);
        
        // Get access token
        const clientCredentialRequest = {
            scopes: ['https://graph.microsoft.com/.default'],
        };
        
        const response = await cca.acquireTokenByClientCredential(clientCredentialRequest);
        console.log('✅ Authentication successful!');
        console.log('Token type:', response.tokenType);
        console.log('Expires in:', Math.floor((response.expiresOn.getTime() - Date.now()) / 1000), 'seconds');
        
        // Initialize Graph client
        const authProvider = {
            getAccessToken: async () => {
                return response.accessToken;
            }
        };
        
        const graphClient = Client.initWithMiddleware({ authProvider });
        
        // Test basic API call
        console.log('\n🔍 Testing API access...');
        
        // Try to get organization info (should work with basic permissions)
        try {
            const org = await graphClient.api('/organization').get();
            console.log('✅ Organization access successful!');
            console.log('Organization:', org.value[0]?.displayName);
        } catch (error) {
            console.log('❌ Organization access failed:', error.message);
        }
        
        // Try to get users (requires User.Read.All permission)
        try {
            const users = await graphClient.api('/users').top(1).get();
            console.log('✅ Users access successful!');
            console.log('First user:', users.value[0]?.displayName || users.value[0]?.userPrincipalName);
            
            // If we can get users, try to get their emails
            if (users.value.length > 0) {
                const userId = users.value[0].id;
                
                try {
                    const messages = await graphClient.api(`/users/${userId}/messages`).top(3).get();
                    console.log('✅ Email access successful!');
                    console.log('Recent emails:');
                    messages.value.forEach((msg, i) => {
                        console.log(`  ${i+1}. ${msg.subject} (from: ${msg.from?.emailAddress?.address})`);
                    });
                } catch (error) {
                    console.log('❌ Email access failed:', error.message);
                }
                
                try {
                    const events = await graphClient.api(`/users/${userId}/events`).top(3).get();
                    console.log('✅ Calendar access successful!');
                    console.log('Recent events:');
                    events.value.forEach((event, i) => {
                        console.log(`  ${i+1}. ${event.subject} (${event.start?.dateTime})`);
                    });
                } catch (error) {
                    console.log('❌ Calendar access failed:', error.message);
                }
                
                try {
                    const files = await graphClient.api(`/users/${userId}/drive/root/children`).top(3).get();
                    console.log('✅ Files access successful!');
                    console.log('Recent files:');
                    files.value.forEach((file, i) => {
                        console.log(`  ${i+1}. ${file.name} (${file.size} bytes)`);
                    });
                } catch (error) {
                    console.log('❌ Files access failed:', error.message);
                }
            }
            
        } catch (error) {
            console.log('❌ Users access failed:', error.message);
            console.log('💡 You may need to add User.Read.All permission in Azure Portal');
        }
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
}

testBasicAccess();