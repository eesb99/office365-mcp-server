#!/usr/bin/env node

// Find and analyze Allen Tan's attachment related to SimplySip TikTok conversion testing

const { Office365MCPServer } = require('./enhanced-office365-mcp-server');

async function getAllenTanAttachment() {
    console.log('📎 Finding Allen Tan Attachment - SimplySip TikTok Conversion Testing');
    console.log('=' .repeat(70));
    
    const server = new Office365MCPServer();
    
    try {
        // Step 1: Get all emails from Allen Tan
        console.log('\n👤 Step 1: Searching emails from Allen Tan...');
        
        const allenEmails = await server.searchEmailsBySender('allen.t@insightzclub.com', 20);
        
        console.log(`✅ Found ${allenEmails.returned} emails from Allen Tan`);
        
        if (allenEmails.results.length === 0) {
            console.log('❌ No emails found from Allen Tan');
            return;
        }
        
        // Display all Allen's emails
        console.log('\n📋 Allen Tan\'s emails:');
        allenEmails.results.forEach((email, index) => {
            console.log(`   ${index + 1}. "${email.subject}"`);
            console.log(`      Date: ${new Date(email.received).toLocaleDateString()}`);
            console.log(`      Has Attachments: ${email.hasAttachments ? '✅' : '❌'}`);
            console.log(`      Email ID: ${email.id}`);
            console.log('');
        });
        
        // Step 2: Find emails with attachments
        console.log('\n📎 Step 2: Checking for emails with attachments...');
        
        const emailsWithAttachments = allenEmails.results.filter(email => email.hasAttachments);
        
        if (emailsWithAttachments.length === 0) {
            console.log('❌ No emails with attachments found from Allen Tan');
            
            // Check if Amit Shiyekar has the attachment instead
            console.log('\n🔍 Checking Amit Shiyekar for TikTok-related attachments...');
            
            const amitEmails = await server.searchEmailsBySender('amit.s@insightzclub.com', 20);
            const amitAttachments = amitEmails.results.filter(email => email.hasAttachments);
            
            if (amitAttachments.length > 0) {
                console.log(`✅ Found ${amitAttachments.length} emails with attachments from Amit Shiyekar`);
                emailsWithAttachments.push(...amitAttachments);
            }
        }
        
        if (emailsWithAttachments.length === 0) {
            console.log('❌ No attachments found from InsightClub team members');
            return;
        }
        
        console.log(`✅ Found ${emailsWithAttachments.length} emails with attachments`);
        
        // Step 3: Get detailed email content with attachments
        console.log('\n📧 Step 3: Analyzing emails with attachments...');
        
        for (const email of emailsWithAttachments) {
            console.log(`\n📧 Analyzing: "${email.subject}"`);
            console.log(`   From: ${email.fromName || email.from}`);
            console.log(`   Date: ${new Date(email.received).toLocaleDateString()}`);
            
            try {
                // Get full email with attachment details
                const fullEmail = await server.getEmailWithAttachments(email.id, {
                    includeAttachments: true,
                    autoDownload: false // Don't auto-download, let's check sizes first
                });
                
                console.log(`\n📧 Email Content:`);
                console.log(`   Subject: ${fullEmail.email.subject}`);
                console.log(`   From: ${fullEmail.email.from}`);
                console.log(`   Body Preview: ${fullEmail.email.bodyPreview?.substring(0, 200)}...`);
                
                if (fullEmail.attachments && fullEmail.attachments.length > 0) {
                    console.log(`\n📎 Attachments (${fullEmail.attachments.length}):`);
                    
                    fullEmail.attachments.forEach((attachment, index) => {
                        const metadata = attachment.metadata;
                        const result = attachment.result;
                        
                        console.log(`   ${index + 1}. ${metadata.name}`);
                        console.log(`      Size: ${metadata.sizeFormatted}`);
                        console.log(`      Type: ${metadata.contentType}`);
                        console.log(`      Can auto-process: ${metadata.canAutoProcess ? '✅' : '❌'}`);
                        console.log(`      Recommendation: ${metadata.recommendation}`);
                        
                        if (result.error) {
                            console.log(`      Status: ❌ ${result.error}`);
                        } else if (result.status) {
                            console.log(`      Status: ${result.status}`);
                            if (result.reason) {
                                console.log(`      Reason: ${result.reason}`);
                            }
                        }
                        
                        // Check if this looks like a TikTok conversion testing document
                        const fileName = metadata.name.toLowerCase();
                        const isTikTokRelated = fileName.includes('tiktok') || 
                                              fileName.includes('conversion') || 
                                              fileName.includes('test') ||
                                              fileName.includes('campaign') ||
                                              fileName.includes('simplysip');
                        
                        if (isTikTokRelated) {
                            console.log(`      🎯 RELEVANT: Appears to be TikTok conversion testing related!`);
                            
                            // Check if we can/should download
                            if (metadata.canAutoProcess) {
                                console.log(`      📥 File is safe to download (${metadata.sizeFormatted})`);
                                console.log(`      💡 Use: download_attachment({ emailId: "${email.id}", attachmentId: "${metadata.id}" })`);
                            } else {
                                console.log(`      ⚠️  File too large for auto-download (${metadata.sizeFormatted})`);
                                console.log(`      💡 Use explicit download with size limit if needed`);
                            }
                        }
                        
                        console.log('');
                    });
                } else {
                    console.log(`   ❌ No attachments found in this email`);
                }
                
            } catch (error) {
                console.log(`   ❌ Error analyzing email: ${error.message}`);
            }
            
            console.log('\n' + '─'.repeat(50));
        }
        
        // Step 4: Search for TikTok conversion testing content
        console.log('\n🔍 Step 4: Searching for TikTok conversion testing content...');
        
        const tiktokSearch = await server.searchEmails('TikTok conversion test', {
            maxResults: 10,
            includeAttachments: true
        });
        
        console.log(`✅ Found ${tiktokSearch.returned} emails about TikTok conversion testing`);
        
        if (tiktokSearch.results.length > 0) {
            console.log('\n📋 TikTok conversion testing emails:');
            tiktokSearch.results.forEach((email, index) => {
                console.log(`   ${index + 1}. "${email.subject}"`);
                console.log(`      From: ${email.fromName || email.from}`);
                console.log(`      Date: ${new Date(email.received).toLocaleDateString()}`);
                console.log(`      Attachments: ${email.hasAttachments ? '✅' : '❌'}`);
                console.log(`      Preview: ${email.preview?.substring(0, 100)}...`);
                console.log('');
            });
        }
        
        // Step 5: Action recommendations
        console.log('\n🎯 ACTION RECOMMENDATIONS:');
        console.log('==========================');
        
        if (emailsWithAttachments.length > 0) {
            console.log('📎 ATTACHMENTS FOUND:');
            emailsWithAttachments.forEach((email, index) => {
                console.log(`   ${index + 1}. "${email.subject}" - Check for TikTok conversion testing documents`);
            });
            
            console.log('\n💡 NEXT STEPS:');
            console.log('1. Review attachment content using Claude Code');
            console.log('2. Look for conversion testing methodology');
            console.log('3. Check for performance metrics and KPIs');
            console.log('4. Identify action items or recommendations');
            console.log('5. Follow up with InsightClub team if needed');
            
            console.log('\n🔧 COMMANDS TO USE:');
            console.log('• get_email_with_attachments({ emailId: "specific-id" })');
            console.log('• download_attachment({ emailId: "id", attachmentId: "att-id" })');
            console.log('• Read downloaded attachments with Claude Code');
        } else {
            console.log('❌ No attachments found from Allen Tan');
            console.log('💡 Suggestion: Check other InsightClub team members or search for recent TikTok-related emails');
        }
        
        console.log('\n✅ Allen Tan attachment analysis completed!');
        
    } catch (error) {
        console.error('❌ Allen Tan attachment analysis failed:', error.message);
        console.error('Stack:', error.stack);
    }
}

// Run the Allen Tan attachment analysis
getAllenTanAttachment();